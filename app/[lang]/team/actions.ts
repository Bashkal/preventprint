"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { MEDIA, SECTIONS, SETTINGS, type SectionType } from "@/lib/blueprints";
import { createServerSupabase } from "@/lib/supabase/server";
import { requireViewer } from "@/lib/team";
import { slugify } from "@/lib/slug";
import { COST_LIMITS } from "@/lib/cost";
import { MODELS_BUCKET } from "@/lib/models/shared";
import { otherLang, translateTexts, type Lang } from "@/lib/translate";
import { getDictionary, hasLocale, href, type Locale } from "@/lib/i18n";
import { parseSteps, type BuildStep } from "@/lib/steps";

export type FormState = { ok?: boolean; error?: string; message?: string; warning?: string; at?: number };

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const isSection = (s: string): s is SectionType => SECTIONS.some((x) => x.type === s);
/** The interface language of the form that sent the request */
const uiOf = (fd: FormData): Locale => {
  const l = str(fd, "lang");
  return hasLocale(l) ? l : "en";
};

function refreshPublic(slug: string) {
  updateTag("blueprints");
  updateTag(`blueprint:${slug}`);
}

/**
 * Saves one section. The blueprint's original language is written by the author; the other language is
 * either written by hand (kept, never overwritten) or, when its box is left empty, machine-translated.
 * Machine translation runs only when the source text changed or no translation exists yet.
 * RLS allows only the section's owners (and admins) to write.
 */
export async function saveSection(_: FormState, fd: FormData): Promise<FormState> {
  const ui = uiOf(fd);
  const a = getDictionary(ui).actions;
  const viewer = await requireViewer(ui);
  const blueprintId = str(fd, "blueprintId");
  const slug = str(fd, "slug");
  const sectionType = str(fd, "sectionType");
  if (!isSection(sectionType) || !blueprintId) return { error: a.missing };

  const supabase = await createServerSupabase();
  const { data: bp } = await supabase.from("blueprints").select("original_lang").eq("id", blueprintId).maybeSingle();
  const source: Lang = bp?.original_lang === "tr" ? "tr" : "en";
  const target = otherLang(source);
  const clean = (v: FormDataEntryValue | null) => String(v ?? "").replace(/\r\n/g, "\n").trim();
  const sourceText = clean(fd.get(source));
  const manualTarget = clean(fd.get(target));
  if (sourceText.length > 20000 || manualTarget.length > 20000) {
    return { error: a.tooLong };
  }

  const { data: existing } = await supabase
    .from("blueprint_sections")
    .select("lang, content, is_manual")
    .match({ blueprint_id: blueprintId, section_type: sectionType })
    .returns<{ lang: string; content: string; is_manual: boolean }[]>();
  const prevSource = existing?.find((r) => r.lang === source);
  const prevTarget = existing?.find((r) => r.lang === target);

  const key = { blueprint_id: blueprintId, section_type: sectionType };
  const write = (lang: Lang, content: string, isManual: boolean) =>
    supabase
      .from("blueprint_sections")
      .upsert(
        { ...key, lang, content, is_manual: isManual, updated_by: viewer.userId },
        { onConflict: "blueprint_id,section_type,lang" },
      );
  const remove = (lang: Lang) => supabase.from("blueprint_sections").delete().match({ ...key, lang });
  const failed = (message: string) => ({
    error: /row-level security/i.test(message) ? a.notYourSection : a.couldNotSave(message),
  });

  // 1. The author's text
  const r1 = sourceText ? await write(source, sourceText, true) : await remove(source);
  if (r1.error) return failed(r1.error.message);

  // 2. The other language
  let warning: string | undefined;
  let translated = false;
  if (manualTarget) {
    const r2 = await write(target, manualTarget, true);
    if (r2.error) return failed(r2.error.message);
  } else if (!sourceText) {
    const r2 = await remove(target);
    if (r2.error) return failed(r2.error.message);
  } else {
    const needed = !prevTarget || prevTarget.is_manual || prevSource?.content !== sourceText;
    if (needed) {
      try {
        const [text] = await translateTexts([sourceText], target, source);
        const r2 = await write(target, text, false);
        if (r2.error) return failed(r2.error.message);
        translated = true;
      } catch (e) {
        // The author's text is saved; a hand-written translation they cleared is removed so it is not shown stale
        if (prevTarget?.is_manual) await remove(target);
        warning = a.translationFailed(a.langName[target], (e as Error).message);
      }
    }
  }

  refreshPublic(slug);
  return {
    ok: true,
    message: translated ? a.savedTranslated(a.langName[target]) : a.saved,
    warning,
    at: Date.now(),
  };
}

/** Admin: blueprint details and status. */
export async function saveDetails(_: FormState, fd: FormData): Promise<FormState> {
  const ui = uiOf(fd);
  const a = getDictionary(ui).actions;
  const viewer = await requireViewer(ui);
  if (!viewer.member?.is_admin) return { error: a.adminOnly };

  const id = str(fd, "blueprintId");
  const slug = str(fd, "slug");
  const titleEn = str(fd, "title_en");
  const titleTr = str(fd, "title_tr");
  const summaryEn = str(fd, "summary_en");
  const medium = str(fd, "medium");
  const settings = fd.getAll("settings").map(String).filter((s) => SETTINGS.some((x) => x.id === s));
  const costText = str(fd, "cost").replace(/[.\s]/g, "").replace(",", ".");
  const due = str(fd, "due");
  const status = str(fd, "status");
  const highlights = str(fd, "highlights_en")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  if (titleEn.length < 3) return { error: a.titleRequired };
  if (!MEDIA.some((m) => m.id === medium)) return { error: a.chooseMedium };
  if (settings.length === 0) return { error: a.chooseSetting };
  if (!["draft", "in_review", "published"].includes(status)) return { error: a.chooseStatus };
  const cost = costText ? Number(costText) : null;
  if (cost !== null && (!Number.isFinite(cost) || cost < 0)) return { error: a.costNumber };
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return { error: a.dateInvalid };

  const supabase = await createServerSupabase();

  // Turkish versions: a hand-written title is kept; everything else is machine-translated,
  // but only when the English changed or no Turkish exists yet. "_mt" lists machine-translated languages.
  type Loc<T> = { en?: T; tr?: T; _mt?: string[] };
  const { data: prev } = await supabase
    .from("blueprints")
    .select("title, summary, highlights")
    .eq("id", id)
    .maybeSingle<{ title: Loc<string>; summary: Loc<string>; highlights: Loc<string[]> }>();
  const stale = <T,>(p: Loc<T> | undefined, en: T) =>
    !p?.tr || !p._mt?.includes("tr") || JSON.stringify(p.en) !== JSON.stringify(en);

  const jobs: { field: "title" | "summary" | "highlights"; texts: string[] }[] = [];
  if (!titleTr && stale(prev?.title, titleEn)) jobs.push({ field: "title", texts: [titleEn] });
  if (summaryEn && stale(prev?.summary, summaryEn)) jobs.push({ field: "summary", texts: [summaryEn] });
  if (highlights.length && stale(prev?.highlights, highlights)) jobs.push({ field: "highlights", texts: highlights });

  const machine: Partial<Record<"title" | "summary" | "highlights", string[]>> = {};
  let warning: string | undefined;
  if (jobs.length) {
    try {
      const out = await translateTexts(jobs.flatMap((j) => j.texts), "tr", "en");
      let i = 0;
      for (const j of jobs) {
        machine[j.field] = out.slice(i, i + j.texts.length);
        i += j.texts.length;
      }
    } catch (e) {
      warning = a.translationFailed(a.langName.tr, (e as Error).message);
    }
  }
  const keepMachine = <T,>(p: Loc<T> | undefined, en: T) => (!stale(p, en) ? p!.tr : undefined);

  const titleMt = titleTr ? undefined : (machine.title?.[0] ?? keepMachine(prev?.title, titleEn));
  const summaryMt = summaryEn ? (machine.summary?.[0] ?? keepMachine(prev?.summary, summaryEn)) : undefined;
  const highlightsMt = highlights.length ? (machine.highlights ?? keepMachine(prev?.highlights, highlights)) : undefined;

  const { error } = await supabase
    .from("blueprints")
    .update({
      title: titleTr
        ? { en: titleEn, tr: titleTr }
        : titleMt
          ? { en: titleEn, tr: titleMt, _mt: ["tr"] }
          : { en: titleEn },
      summary: summaryMt ? { en: summaryEn, tr: summaryMt, _mt: ["tr"] } : { en: summaryEn },
      medium,
      setting: settings,
      cost_try: cost,
      due: due || null,
      status,
      highlights: highlightsMt ? { en: highlights, tr: highlightsMt, _mt: ["tr"] } : { en: highlights },
    })
    .eq("id", id);
  if (error) {
    const m = error.message.match(/only (\d) of 6 sections/);
    return {
      error: m ? a.cannotPublish(m[1]) : a.couldNotSave(error.message),
    };
  }
  refreshPublic(slug);
  return { ok: true, message: jobs.length && !warning ? a.detailsSavedTr : a.detailsSaved, warning, at: Date.now() };
}

/**
 * Admin: build steps ("How to build it"). English is written by hand; Turkish is either written by hand
 * (kept as is) or, when its box is empty, machine-translated, only when the English changed or no Turkish exists.
 */
export async function saveSteps(_: FormState, fd: FormData): Promise<FormState> {
  const ui = uiOf(fd);
  const a = getDictionary(ui).actions;
  const viewer = await requireViewer(ui);
  if (!viewer.member?.is_admin) return { error: a.adminOnly };

  const id = str(fd, "blueprintId");
  const slug = str(fd, "slug");
  const en = parseSteps(String(fd.get("steps_en") ?? ""));
  const tr = parseSteps(String(fd.get("steps_tr") ?? ""));
  for (const p of [en, tr]) {
    if (p.badSection) return { error: a.stepsBadSection(p.badSection) };
    if (p.error) return { error: a.stepsInvalid[p.error] };
  }

  const supabase = await createServerSupabase();
  type Steps = { en?: BuildStep[]; tr?: BuildStep[]; _mt?: string[] };
  const { data: prev, error: readError } = await supabase
    .from("blueprints")
    .select("build_steps")
    .eq("id", id)
    .maybeSingle<{ build_steps: Steps }>();
  if (readError) return { error: readError.message.includes("build_steps") ? a.stepsNoColumn : a.couldNotSave(readError.message) };
  const old = prev?.build_steps ?? {};

  let value: Steps = { en: en.steps };
  let translated = false;
  let warning: string | undefined;
  if (tr.steps.length) {
    value = { en: en.steps, tr: tr.steps };
  } else if (en.steps.length) {
    const unchanged = old.tr?.length && old._mt?.includes("tr") && JSON.stringify(old.en) === JSON.stringify(en.steps);
    if (unchanged) {
      value = { en: en.steps, tr: old.tr, _mt: ["tr"] };
    } else {
      try {
        // Titles and non-empty texts in one batch, in order
        const out = await translateTexts(en.steps.flatMap((st) => (st.text ? [st.title, st.text] : [st.title])), "tr", "en");
        let i = 0;
        const trSteps = en.steps.map((st) => ({ ...st, title: out[i++], text: st.text ? out[i++] : "" }));
        value = { en: en.steps, tr: trSteps, _mt: ["tr"] };
        translated = true;
      } catch (e) {
        warning = a.translationFailed(a.langName.tr, (e as Error).message);
      }
    }
  }

  const { error } = await supabase.from("blueprints").update({ build_steps: value }).eq("id", id);
  if (error) return { error: error.message.includes("build_steps") ? a.stepsNoColumn : a.couldNotSave(error.message) };
  refreshPublic(slug);
  return { ok: true, message: translated ? a.stepsSavedTr : a.stepsSaved, warning, at: Date.now() };
}

/** Admin: start a new, empty draft blueprint. */
export async function createBlueprint(_: FormState, fd: FormData): Promise<FormState> {
  const ui = uiOf(fd);
  const a = getDictionary(ui).actions;
  const viewer = await requireViewer(ui);
  if (!viewer.member?.is_admin) return { error: a.adminOnly };

  const title = str(fd, "title");
  const medium = str(fd, "medium");
  if (title.length < 3) return { error: a.giveTitle };
  if (!MEDIA.some((m) => m.id === medium)) return { error: a.chooseMedium };

  const slug = slugify(title);
  if (!slug) return { error: a.lettersNeeded };

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("blueprints").insert({
    slug,
    title: { en: title },
    summary: { en: "" },
    medium,
    setting: ["home"],
  });
  if (error) {
    return { error: /duplicate|unique/i.test(error.message) ? a.titleExists : error.message };
  }
  updateTag("blueprints");
  redirect(href(ui, `/team/blueprints/${slug}`));
}

/** Admin: approve someone or change their sections and role. */
export async function saveMember(_: FormState, fd: FormData): Promise<FormState> {
  const ui = uiOf(fd);
  const a = getDictionary(ui).actions;
  const viewer = await requireViewer(ui);
  if (!viewer.member?.is_admin) return { error: a.adminOnly };

  const userId = str(fd, "userId");
  const displayName = str(fd, "displayName");
  const sections = fd.getAll("sections").map(String).filter(isSection);
  const isAdmin = fd.get("isAdmin") === "on";
  if (displayName.length < 2) return { error: a.enterName };
  if (userId === viewer.userId && !isAdmin) return { error: a.ownAdmin };

  const supabase = await createServerSupabase();
  const { error } = await supabase
    .from("team_members")
    .upsert({ user_id: userId, display_name: displayName, sections, is_admin: isAdmin }, { onConflict: "user_id" });
  if (error) return { error: a.couldNotSave(error.message) };
  return { ok: true, message: a.saved, at: Date.now() };
}

/** Admin: take someone off the team. Their account stays; they can no longer edit. */
export async function removeMember(fd: FormData) {
  const ui = uiOf(fd);
  const viewer = await requireViewer(ui);
  if (!viewer.member?.is_admin) return;
  const userId = str(fd, "userId");
  if (userId === viewer.userId) return;
  const supabase = await createServerSupabase();
  await supabase.from("team_members").delete().eq("user_id", userId);
  redirect(href(ui, "/team/members"));
}

/**
 * Admin: fills every missing translation in one go (sections, titles, summaries, overview points).
 * Only adds what is missing; never touches hand-written text or existing translations.
 */
export async function fillMissingTranslations(lang: Locale = "en"): Promise<FormState> {
  const ui = hasLocale(lang) ? lang : "en";
  const a = getDictionary(ui).actions;
  const viewer = await requireViewer(ui);
  if (!viewer.member?.is_admin) return { error: a.adminOnly };

  type Loc<T> = { en?: T; tr?: T; _mt?: string[] };
  const supabase = await createServerSupabase();
  const [{ data: blueprints }, { data: sections }] = await Promise.all([
    supabase
      .from("blueprints")
      .select("id, slug, original_lang, title, summary, highlights")
      .returns<{ id: string; slug: string; original_lang: string; title: Loc<string>; summary: Loc<string>; highlights: Loc<string[]> }[]>(),
    supabase
      .from("blueprint_sections")
      .select("blueprint_id, section_type, lang, content")
      .returns<{ blueprint_id: string; section_type: string; lang: string; content: string }[]>(),
  ]);

  const have = new Set((sections ?? []).map((s) => `${s.blueprint_id}:${s.section_type}:${s.lang}`));
  const sectionJobs = (sections ?? []).filter((s) => {
    const bp = blueprints?.find((b) => b.id === s.blueprint_id);
    const source = bp?.original_lang === "tr" ? "tr" : "en";
    return s.lang === source && s.content.trim() && !have.has(`${s.blueprint_id}:${s.section_type}:${otherLang(source)}`);
  });

  // Details are English-first: add Turkish where it is missing
  const detailJobs: { id: string; slug: string; field: "title" | "summary" | "highlights"; texts: string[] }[] = [];
  for (const b of blueprints ?? []) {
    if (b.title?.en && !b.title.tr) detailJobs.push({ id: b.id, slug: b.slug, field: "title", texts: [b.title.en] });
    if (b.summary?.en && !b.summary.tr) detailJobs.push({ id: b.id, slug: b.slug, field: "summary", texts: [b.summary.en] });
    if (b.highlights?.en?.length && !b.highlights.tr?.length)
      detailJobs.push({ id: b.id, slug: b.slug, field: "highlights", texts: b.highlights.en });
  }

  if (sectionJobs.length === 0 && detailJobs.length === 0) {
    return { ok: true, message: a.nothingToTranslate, at: Date.now() };
  }

  let done = 0;
  const touched = new Set<string>();
  try {
    // Sections, grouped by direction
    for (const to of ["tr", "en"] as const) {
      const jobs = sectionJobs.filter((s) => otherLang(s.lang) === to);
      if (!jobs.length) continue;
      const out = await translateTexts(jobs.map((j) => j.content), to, otherLang(to));
      for (const [i, j] of jobs.entries()) {
        const { error } = await supabase.from("blueprint_sections").insert({
          blueprint_id: j.blueprint_id,
          section_type: j.section_type,
          lang: to,
          content: out[i],
          is_manual: false,
          updated_by: viewer.userId,
        });
        if (!error) {
          done++;
          const bp = blueprints?.find((b) => b.id === j.blueprint_id);
          if (bp) touched.add(bp.slug);
        }
      }
    }
    // Details
    if (detailJobs.length) {
      const out = await translateTexts(detailJobs.flatMap((j) => j.texts), "tr", "en");
      let i = 0;
      const updates = new Map<string, Record<string, unknown>>();
      for (const j of detailJobs) {
        const tr = out.slice(i, i + j.texts.length);
        i += j.texts.length;
        const b = blueprints!.find((x) => x.id === j.id)!;
        const u = updates.get(j.id) ?? {};
        u[j.field] = { ...b[j.field], tr: j.field === "highlights" ? tr : tr[0], _mt: ["tr"] };
        updates.set(j.id, u);
        touched.add(j.slug);
      }
      for (const [id, u] of updates) {
        const { error } = await supabase.from("blueprints").update(u).eq("id", id);
        if (!error) done += Object.keys(u).length;
      }
    }
  } catch (e) {
    for (const slug of touched) refreshPublic(slug);
    return { error: a.stoppedAfter(done, (e as Error).message) };
  }

  for (const slug of touched) refreshPublic(slug);
  return { ok: true, message: a.translatedCount(done), at: Date.now() };
}

/** Admin: deletes a blueprint with its sections (both languages) and its 3D model files. */
export async function deleteBlueprint(_: FormState, fd: FormData): Promise<FormState> {
  const ui = uiOf(fd);
  const a = getDictionary(ui).actions;
  const viewer = await requireViewer(ui);
  if (!viewer.member?.is_admin) return { error: a.adminOnly };

  const id = str(fd, "id");
  const supabase = await createServerSupabase();
  const { data: bp } = await supabase.from("blueprints").select("slug").eq("id", id).maybeSingle<{ slug: string }>();
  if (!bp) return { error: a.blueprintGone };

  const { data: assets } = await supabase
    .from("section_assets")
    .select("display_path, source_path")
    .eq("blueprint_id", id)
    .returns<{ display_path: string; source_path: string | null }[]>();
  const paths = (assets ?? []).flatMap((m) => [m.display_path, m.source_path]).filter((p): p is string => Boolean(p));
  if (paths.length) {
    const { error } = await supabase.storage.from(MODELS_BUCKET).remove(paths);
    if (error) return { error: a.couldNotDelete(error.message) };
  }
  // Sections and model rows go with it (on delete cascade)
  const { error, count } = await supabase.from("blueprints").delete({ count: "exact" }).eq("id", id);
  if (error || count === 0) return { error: a.couldNotDelete(error?.message ?? "0 rows") };

  updateTag("blueprints");
  updateTag(`blueprint:${bp.slug}`);
  redirect(href(ui, "/team"));
}

/** Admin: turns down someone who registered but is not on the team (removes their profile). */
export async function declineAccount(fd: FormData) {
  const ui = uiOf(fd);
  const viewer = await requireViewer(ui);
  if (!viewer.member?.is_admin) return;
  const userId = str(fd, "userId");
  if (!userId || userId === viewer.userId) return;
  const supabase = await createServerSupabase();
  const { data: member } = await supabase.from("team_members").select("user_id").eq("user_id", userId).maybeSingle();
  if (member) return; // members are removed with "Remove from team" first
  await supabase.from("profiles").delete().eq("user_id", userId);
  redirect(href(ui, "/team/members"));
}

/** Saves the parts table of the Cost and adoption section (replaces all rows). The total goes to cost_try by trigger. */
export async function saveCostItems(input: {
  lang: Locale;
  blueprintId: string;
  slug: string;
  items: { qty: number; name: string; unitPrice: number }[];
}): Promise<FormState> {
  const ui = hasLocale(input.lang) ? input.lang : "en";
  const a = getDictionary(ui).actions;
  await requireViewer(ui);
  const items = Array.isArray(input.items) ? input.items : [];
  if (items.length > COST_LIMITS.rows) return { error: a.costTooMany(COST_LIMITS.rows) };
  for (const [i, it] of items.entries()) {
    const name = String(it?.name ?? "").trim();
    if (!name || name.length > COST_LIMITS.name) return { error: a.costRow(i + 1, a.costName) };
    if (!(Number.isFinite(it.qty) && it.qty > 0 && it.qty <= COST_LIMITS.qty)) return { error: a.costRow(i + 1, a.costQty) };
    if (!(Number.isFinite(it.unitPrice) && it.unitPrice >= 0 && it.unitPrice <= COST_LIMITS.price))
      return { error: a.costRow(i + 1, a.costPrice) };
  }

  const supabase = await createServerSupabase();
  const del = await supabase.from("cost_items").delete().eq("blueprint_id", input.blueprintId);
  if (del.error) {
    return { error: /row-level security/i.test(del.error.message) ? a.notYourSection : a.couldNotSave(del.error.message) };
  }
  if (items.length) {
    const { error } = await supabase.from("cost_items").insert(
      items.map((it, position) => ({
        blueprint_id: input.blueprintId,
        position,
        qty: Math.round(it.qty * 100) / 100,
        name: String(it.name).trim(),
        unit_price: Math.round(it.unitPrice * 100) / 100,
      })),
    );
    if (error) return { error: /row-level security/i.test(error.message) ? a.notYourSection : a.couldNotSave(error.message) };
  }
  refreshPublic(input.slug);
  return { ok: true, message: a.saved, at: Date.now() };
}

/** Admin: who from the faculty reviewed this blueprint and when (shown as a badge on the public page). Empty name clears it. */
export async function saveReview(_: FormState, fd: FormData): Promise<FormState> {
  const ui = uiOf(fd);
  const a = getDictionary(ui).actions;
  const viewer = await requireViewer(ui);
  if (!viewer.member?.is_admin) return { error: a.adminOnly };

  const id = str(fd, "blueprintId");
  const slug = str(fd, "slug");
  const by = str(fd, "reviewed_by");
  const on = str(fd, "reviewed_on");
  if (by.length > 160) return { error: a.reviewerTooLong };
  if (on && !/^\d{4}-\d{2}-\d{2}$/.test(on)) return { error: a.dateInvalid };

  const supabase = await createServerSupabase();
  const { error } = await supabase
    .from("blueprints")
    .update({ reviewed_by: by || null, reviewed_on: by && on ? on : null })
    .eq("id", id);
  if (error) return { error: a.couldNotSave(error.message) };
  refreshPublic(slug);
  return { ok: true, message: a.saved, at: Date.now() };
}
