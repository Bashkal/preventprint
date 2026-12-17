// Build steps ("How to build it") at the top of a blueprint page. Safe for client components.

import { SECTIONS, type SectionType } from "./blueprints";

export type BuildStep = {
  title: string;
  text: string;
  /** Optional: the section with the details for this step (shown as a link) */
  section?: SectionType;
};

export const STEP_LIMITS = { steps: 15, title: 120, text: 1200 };

export type StepsParse = { steps: BuildStep[]; error?: "tooMany" | "titleTooLong" | "textTooLong"; badSection?: string };

/**
 * Editor text format: one step per block, blocks separated by a blank line.
 * First line = title, following lines = text, an optional last line "#section_type" links the step to a section.
 */
export function parseSteps(input: string): StepsParse {
  const blocks = input
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((b) => b.split("\n").map((l) => l.trim()).filter(Boolean))
    .filter((lines) => lines.length > 0);

  const steps: BuildStep[] = [];
  for (const lines of blocks) {
    let section: SectionType | undefined;
    const last = lines[lines.length - 1];
    if (lines.length > 1 && last.startsWith("#")) {
      const tag = last.slice(1).trim();
      if (!SECTIONS.some((s) => s.type === tag)) return { steps, badSection: tag };
      section = tag as SectionType;
      lines.pop();
    }
    const [title, ...rest] = lines;
    const step: BuildStep = { title, text: rest.join(" ") };
    if (section) step.section = section;
    if (step.title.length > STEP_LIMITS.title) return { steps, error: "titleTooLong" };
    if (step.text.length > STEP_LIMITS.text) return { steps, error: "textTooLong" };
    steps.push(step);
  }
  if (steps.length > STEP_LIMITS.steps) return { steps, error: "tooMany" };
  return { steps };
}

/** The editor text for saved steps (inverse of parseSteps). */
export function stepsToText(steps: BuildStep[] | undefined): string {
  return (steps ?? [])
    .map((s) => [s.title, s.text, s.section ? `#${s.section}` : ""].filter(Boolean).join("\n"))
    .join("\n\n");
}

/** Keeps only well-formed steps from a database value. */
export function cleanSteps(value: unknown): BuildStep[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((s): s is BuildStep => typeof s?.title === "string" && s.title.trim() !== "")
    .map((s) => ({
      title: s.title,
      text: typeof s.text === "string" ? s.text : "",
      ...(SECTIONS.some((x) => x.type === s.section) ? { section: s.section } : {}),
    }));
}
