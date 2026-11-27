"use server";

import { MEDIA, SECTIONS, SETTINGS, type Medium, type Setting } from "@/lib/blueprints";
import { LANGUAGES, LIMITS, REQUIRED_SECTIONS, type SubmissionState, type SubmissionValues } from "@/lib/submission";
import { createPublicClient } from "@/lib/supabase/public";

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

/**
 * Saves a public blueprint submission. It lands in `submissions` with status "new"
 * and is never shown on the site until the team turns it into a blueprint.
 * Row Level Security lets anyone insert, but only team members can read.
 */
export async function submitBlueprint(prev: SubmissionState, fd: FormData): Promise<SubmissionState> {
  const attempt = prev.attempt + 1;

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
    errors.title = `Give the blueprint a name of ${LIMITS.title.min} to ${LIMITS.title.max} characters.`;
  if (summary.length < LIMITS.summary.min || summary.length > LIMITS.summary.max)
    errors.summary = `Describe it in ${LIMITS.summary.min} to ${LIMITS.summary.max} characters.`;
  if (!MEDIA.some((m) => m.id === medium)) errors.medium = "Choose what it protects against.";
  if (settings.length === 0) errors.settings = "Choose at least one place where it is used.";
  if (!LANGUAGES.some((l) => l.id === lang)) errors.lang = "Choose the language you wrote in.";

  let cost: number | null = null;
  if (costText) {
    cost = Number(costText);
    if (!Number.isFinite(cost) || cost < 0 || cost > LIMITS.cost) errors.cost = "Enter the total cost as a number in TL, or leave it empty.";
  }
  if (contact.length > LIMITS.contact) errors.contact = `Keep this under ${LIMITS.contact} characters.`;
  if (fd.get("consent") !== "on") errors.consent = "Tick the box so we can store and review your blueprint.";

  const sections: Record<string, string> = {};
  for (const s of SECTIONS) {
    const body = values[s.type] as string;
    if (body.length > LIMITS.section) errors[s.type] = `Shorten this section to ${LIMITS.section.toLocaleString("en-US")} characters.`;
    else if (body) sections[s.type] = body;
  }
  for (const req of REQUIRED_SECTIONS) {
    if (!sections[req] && !errors[req]) errors[req] = "This section is required. Health and safety come first in every blueprint.";
  }

  if (Object.keys(errors).length > 0) {
    return { status: "error", message: "Some fields need attention. They are marked below.", errors, values, attempt };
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
      });
    if (error) throw error;
  } catch (err) {
    console.error("Submission insert failed:", err);
    return {
      status: "error",
      message: "The blueprint could not be sent. Your text is kept on this page; try again in a few minutes.",
      values,
      attempt,
    };
  }

  return { status: "sent", attempt };
}
