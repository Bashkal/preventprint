// Contribution form: shared limits, guidance and types. Safe to import in client components.

import type { SectionType } from "./blueprints";

export const LIMITS = {
  title: { min: 5, max: 120 },
  summary: { min: 20, max: 400 },
  section: 8000,
  contact: 200,
  cost: 1_000_000,
};

/** Sections a contributor must write before sending. The rest can be finished with the team. */
export const REQUIRED_SECTIONS: SectionType[] = ["health_risk", "limitations_safety"];

export const LANGUAGES = [
  { id: "en", name: "English" },
  { id: "tr", name: "Türkçe" },
  { id: "other", name: "Another language" },
] as const;

export type SubmissionValues = Record<string, string | string[]>;

export type SubmissionState = {
  status: "idle" | "error" | "sent";
  message?: string;
  errors?: Record<string, string>;
  /** What the person typed, so the form can be refilled after an error. */
  values?: SubmissionValues;
  attempt: number;
};

export const INITIAL_STATE: SubmissionState = { status: "idle", attempt: 0 };
