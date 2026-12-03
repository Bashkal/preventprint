"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { MEDIA, SECTIONS, SETTINGS, type SectionType } from "@/lib/blueprints";
import { createServerSupabase } from "@/lib/supabase/server";
import { requireViewer } from "@/lib/team";
import { otherLang, translateTexts, type Lang } from "@/lib/translate";

export type FormState = { ok?: boolean; error?: string; message?: string; warning?: string; at?: number };

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const isSection = (s: string): s is SectionType => SECTIONS.some((x) => x.type === s);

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
  const viewer = await requireViewer();
  const blueprintId = str(fd, "blueprintId");
  const slug = str(fd, "slug");
  const sectionType = str(fd, "sectionType");
  if (!isSection(sectionType) || !blueprintId) return { error: "Something is missing. Reload the page and try again." };

  const supabase = await createServerSupabase();
  const { data: bp } = await supabase.from("blueprints").select("original_lang").eq("id", blueprintId).maybeSingle();
  const source: Lang = bp?.original_lang === "tr" ? "tr" : "en";
  const target = otherLang(source);
  const clean = (v: FormDataEntryValue | null) => String(v ?? "").replace(/\r\n/g, "\n").trim();
  const sourceText = clean(fd.get(source));
  const manualTarget = clean(fd.get(target));
  if (sourceText.length > 20000 || manualTarget.length > 20000) {
    return { error: "This section is too long (over 20,000 characters)." };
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
    error: /row-level security/i.test(message) ? "You can only edit the sections assigned to you." : `Could not save: ${message}`,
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
        warning = `Saved, but the ${target === "tr" ? "Turkish" : "English"} translation could not be made: ${(e as Error).message}`;
      }
    }
  }

  refreshPublic(slug);
  return {
    ok: true,
    message: translated ? `Saved · ${target === "tr" ? "Turkish" : "English"} machine translation updated` : "Saved",
    warning,
    at: Date.now(),
  };
}

/** Admin: blueprint details and status. */
export async function saveDetails(_: FormState, fd: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  if (!viewer.member?.is_admin) return { error: "Only admins can change blueprint details." };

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

  if (titleEn.length < 3) return { error: "The English title is required." };
  if (!MEDIA.some((m) => m.id === medium)) return { error: "Choose a medium." };
  if (settings.length === 0) return { error: "Choose at least one setting." };
  if (!["draft", "in_review", "published"].includes(status)) return { error: "Choose a status." };
  const cost = costText ? Number(costText) : null;
  if (cost !== null && (!Number.isFinite(cost) || cost < 0)) return { error: "Cost must be a number in TL." };
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return { error: "Use a valid target date." };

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
      warning = `Saved, but the Turkish translation could not be made: ${(e as Error).message}`;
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
      error: m ? `It cannot be published yet: only ${m[1]} of 6 sections are written.` : `Could not save: ${error.message}`,
    };
  }
  refreshPublic(slug);
  return { ok: true, message: jobs.length && !warning ? "Details saved · Turkish updated" : "Details saved", warning, at: Date.now() };
}

/** Admin: start a new, empty draft blueprint. */
export async function createBlueprint(_: FormState, fd: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  if (!viewer.member?.is_admin) return { error: "Only admins can create blueprints." };

  const title = str(fd, "title");
  const medium = str(fd, "medium");
  if (title.length < 3) return { error: "Give the blueprint a title." };
  if (!MEDIA.some((m) => m.id === medium)) return { error: "Choose a medium." };

  const slug = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/ı/g, "i")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  if (!slug) return { error: "Use letters or numbers in the title." };

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("blueprints").insert({
    slug,
    title: { en: title },
    summary: { en: "" },
    medium,
    setting: ["home"],
  });
  if (error) {
    return { error: /duplicate|unique/i.test(error.message) ? "A blueprint with this title already exists." : error.message };
  }
  updateTag("blueprints");
  redirect(`/team/blueprints/${slug}`);
}

/** Admin: approve someone or change their sections and role. */
export async function saveMember(_: FormState, fd: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  if (!viewer.member?.is_admin) return { error: "Only admins can manage the team." };

  const userId = str(fd, "userId");
  const displayName = str(fd, "displayName");
  const sections = fd.getAll("sections").map(String).filter(isSection);
  const isAdmin = fd.get("isAdmin") === "on";
  if (displayName.length < 2) return { error: "Enter a name." };
  if (userId === viewer.userId && !isAdmin) return { error: "You cannot remove your own admin rights." };

  const supabase = await createServerSupabase();
  const { error } = await supabase
    .from("team_members")
    .upsert({ user_id: userId, display_name: displayName, sections, is_admin: isAdmin }, { onConflict: "user_id" });
  if (error) return { error: `Could not save: ${error.message}` };
  return { ok: true, message: "Saved", at: Date.now() };
}

/** Admin: take someone off the team. Their account stays; they can no longer edit. */
export async function removeMember(fd: FormData) {
  const viewer = await requireViewer();
  if (!viewer.member?.is_admin) return;
  const userId = str(fd, "userId");
  if (userId === viewer.userId) return;
  const supabase = await createServerSupabase();
  await supabase.from("team_members").delete().eq("user_id", userId);
  redirect("/team/members");
}

/**
 * Admin: fills every missing translation in one go (sections, titles, summaries, overview points).
 * Only adds what is missing; never touches hand-written text or existing translations.
 */
export async function fillMissingTranslations(): Promise<FormState> {
  const viewer = await requireViewer();
  if (!viewer.member?.is_admin) return { error: "Only admins can do this." };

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
    return { ok: true, message: "Nothing to translate: every text already has both languages.", at: Date.now() };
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
    return { error: `Stopped after ${done} translations: ${(e as Error).message}` };
  }

  for (const slug of touched) refreshPublic(slug);
  return { ok: true, message: `${done} missing translations added.`, at: Date.now() };
}
