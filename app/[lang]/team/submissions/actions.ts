"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { SECTIONS, type SectionType } from "@/lib/blueprints";
import { SUBMISSION_BUCKET, type SubmissionFile } from "@/lib/submission";
import { createServerSupabase } from "@/lib/supabase/server";
import { requireViewer } from "@/lib/team";
import { getDictionary, hasLocale, href, type Locale } from "@/lib/i18n";
import { slugify } from "@/lib/slug";
import { translateTexts, translationConfigured } from "@/lib/translate";

export type InboxState = { error?: string; ok?: boolean; at?: number };

type Row = {
  id: string;
  title: string;
  medium: string | null;
  lang: string;
  status: string;
  files: SubmissionFile[];
  content: { summary?: string; settings?: string[]; cost_try?: number | null; sections?: Partial<Record<SectionType, string>> };
};

/**
 * Admin actions on one submission. The form sends `op`:
 * accept | reject | reopen | create (draft blueprint from it) | delete.
 */
export async function manageSubmission(_: InboxState, fd: FormData): Promise<InboxState> {
  const l = String(fd.get("lang") ?? "");
  const ui: Locale = hasLocale(l) ? l : "en";
  const a = getDictionary(ui).actions;
  const viewer = await requireViewer(ui, "/team/submissions");
  if (!viewer.member?.is_admin) return { error: a.adminOnly };

  const id = String(fd.get("id") ?? "");
  const op = String(fd.get("op") ?? "");
  const supabase = await createServerSupabase();
  const { data: row } = await supabase
    .from("submissions")
    .select("id, title, medium, lang, status, files, content")
    .eq("id", id)
    .maybeSingle<Row>();
  if (!row) return { error: a.submissionGone };

  if (op === "accept" || op === "reject" || op === "reopen") {
    const status = op === "accept" ? "accepted" : op === "reject" ? "rejected" : "new";
    const { error } = await supabase
      .from("submissions")
      .update({ status, reviewed_at: status === "new" ? null : new Date().toISOString() })
      .eq("id", id);
    if (error) return { error: a.couldNotSave(error.message) };
    return { ok: true, at: Date.now() };
  }

  if (op === "delete") {
    const paths = (row.files ?? []).map((f) => f.path);
    if (paths.length) {
      const { error } = await supabase.storage.from(SUBMISSION_BUCKET).remove(paths);
      if (error) return { error: a.couldNotDelete(error.message) };
    }
    const { error, count } = await supabase.from("submissions").delete({ count: "exact" }).eq("id", id);
    if (error || count === 0) return { error: a.couldNotDelete(error?.message ?? "0 rows") };
    return { ok: true, at: Date.now() };
  }

  if (op === "create") {
    // Text in "another language" is stored as English; the team translates or rewrites it
    const lang = row.lang === "tr" ? "tr" : "en";
    const base = slugify(row.title);
    if (!base) return { error: a.lettersNeeded };
    const c = row.content ?? {};
    const settings = (c.settings ?? []).length ? c.settings : ["home"];

    // The details form needs an English title: translate a Turkish one (or copy it if that fails)
    const title: Record<string, unknown> = { [lang]: row.title };
    const summary: Record<string, unknown> = { [lang]: c.summary ?? "" };
    if (lang === "tr") {
      title.en = row.title;
      summary.en = c.summary ?? "";
      if (translationConfigured()) {
        try {
          const texts = c.summary ? [row.title, c.summary] : [row.title];
          const [tTitle, tSummary] = await translateTexts(texts, "en", "tr");
          title.en = tTitle || row.title;
          title._mt = ["en"];
          if (c.summary) {
            summary.en = tSummary;
            summary._mt = ["en"];
          }
        } catch {
          // keep the copy; the team can fix it in the details form
        }
      }
    }

    // Find a free slug: title, title-2, title-3 ...
    let slug = base;
    let blueprintId = "";
    for (let n = 2; n <= 20 && !blueprintId; n++) {
      const { data, error } = await supabase
        .from("blueprints")
        .insert({
          slug,
          title,
          summary,
          medium: row.medium ?? "air",
          setting: settings,
          cost_try: c.cost_try ?? null,
          original_lang: lang,
        })
        .select("id")
        .single<{ id: string }>();
      if (data) blueprintId = data.id;
      else if (error && /duplicate|unique/i.test(error.message)) slug = `${base.slice(0, 56)}-${n}`;
      else return { error: a.couldNotSave(error?.message ?? "") };
    }
    if (!blueprintId) return { error: a.titleExists };

    const sections = SECTIONS.flatMap((s) => {
      const text = c.sections?.[s.type]?.trim();
      return text ? [{ blueprint_id: blueprintId, section_type: s.type, lang, content: text, is_manual: true, updated_by: viewer.userId }] : [];
    });
    if (sections.length) {
      const { error } = await supabase.from("blueprint_sections").insert(sections);
      if (error) return { error: a.couldNotSave(error.message) };
    }
    await supabase
      .from("submissions")
      .update({ status: "accepted", reviewed_at: new Date().toISOString(), blueprint_id: blueprintId })
      .eq("id", id);
    updateTag("blueprints");
    redirect(href(ui, `/team/blueprints/${slug}`));
  }

  return { error: a.missing };
}
