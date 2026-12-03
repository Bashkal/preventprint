"use server";

import { MEDIA, SECTIONS, SETTINGS, type Medium, type Setting } from "@/lib/blueprints";
import {
  LANGUAGES,
  LIMITS,
  REQUIRED_SECTIONS,
  parseSubmissionFiles,
  type SubmissionState,
  type SubmissionValues,
} from "@/lib/submission";
import { createPublicClient } from "@/lib/supabase/public";
import { formatNumber, getDictionary, hasLocale } from "@/lib/i18n";

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

/**
 * Saves a public blueprint submission. It lands in `submissions` with status "new"
 * and is never shown on the site until the team turns it into a blueprint.
 * Row Level Security lets anyone insert, but only team members can read.
 */
export async function submitBlueprint(prev: SubmissionState, fd: FormData): Promise<SubmissionState> {
  const attempt = prev.attempt + 1;
  const uiLang = String(fd.get("uiLang") ?? "");
  const ui = hasLocale(uiLang) ? uiLang : "en";
  const e = getDictionary(ui).form.errors;

  // Bots fill every field; people never see this one
  if (text(fd, "website")) return { status: "sent", attempt };

  const values: SubmissionValues = {
    title: text(fd, "title"),
    summary: text(fd, "summary"),
    medium: text(fd, "medium"),
    settings: fd.getAll("settings").map(String),
    lang: text(fd, "lang"),
    cost: text(fd, "cost"),
    contact: text(fd, "contact"),
  };
  for (const s of SECTIONS) values[s.type] = text(fd, s.type);

  const errors: Record<string, string> = {};
  const title = values.title as string;
  const summary = values.summary as string;
  const medium = values.medium as Medium;
  const settings = (values.settings as string[]).filter((s): s is Setting => SETTINGS.some((x) => x.id === s));
  const lang = values.lang as string;
  const costText = (values.cost as string).replace(/[.\s]/g, "").replace(",", ".");
  const contact = values.contact as string;

  if (title.length < LIMITS.title.min || title.length > LIMITS.title.max)
    errors.title = e.title(LIMITS.title.min, LIMITS.title.max);
  if (summary.length < LIMITS.summary.min || summary.length > LIMITS.summary.max)
    errors.summary = e.summary(LIMITS.summary.min, LIMITS.summary.max);
  if (!MEDIA.some((m) => m.id === medium)) errors.medium = e.medium;
  if (settings.length === 0) errors.settings = e.settings;
  if (!LANGUAGES.some((l) => l.id === lang)) errors.lang = e.lang;

  let cost: number | null = null;
  if (costText) {
    cost = Number(costText);
    if (!Number.isFinite(cost) || cost < 0 || cost > LIMITS.cost) errors.cost = e.cost;
  }
  if (contact.length > LIMITS.contact) errors.contact = e.contact(LIMITS.contact);
  if (fd.get("consent") !== "on") errors.consent = e.consent;
  // Files were uploaded by the browser already; only their list comes here
  const files = parseSubmissionFiles(String(fd.get("files") ?? ""));
  if (files === null) errors.files = e.filesInvalid;

  const sections: Record<string, string> = {};
  for (const s of SECTIONS) {
    const body = values[s.type] as string;
    if (body.length > LIMITS.section) errors[s.type] = e.sectionLong(formatNumber(LIMITS.section, ui));
    else if (body) sections[s.type] = body;
  }
  for (const req of REQUIRED_SECTIONS) {
    if (!sections[req] && !errors[req]) errors[req] = e.sectionRequired;
  }

  if (Object.keys(errors).length > 0) {
    return { status: "error", message: e.summaryMsg, errors, values, attempt };
  }

  try {
    const { error } = await createPublicClient()
      .from("submissions")
      .insert({
        title,
        medium,
        setting: settings[0],
        lang,
        contact: contact || null,
        status: "new",
        content: { summary, settings, cost_try: cost, sections },
        files: files ?? [],
      });
    if (error) throw error;
  } catch (err) {
    console.error("Submission insert failed:", err);
    return {
      status: "error",
      message: e.failed,
      values,
      attempt,
    };
  }

  return { status: "sent", attempt };
}
