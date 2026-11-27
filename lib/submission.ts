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

export const SECTION_GUIDANCE: Record<SectionType, string> = {
  health_risk:
    "Which pollutant or hazard does this address? Who is exposed and what are the health effects? Add a source link for every number.",
  application_code:
    "Electronics, wiring and code, if any. Paste the code or link to it (GitHub, Wokwi). No electronics? Say so in one line.",
  mechanical_design:
    "Parts, materials, dimensions and how to put it together. Mention drawings or 3D files you can share.",
  spatial_placement:
    "Where to install or use it: which room or area, height, distance from windows or sources.",
  cost_adoption:
    "Parts with prices in TL and the date you checked them. Who could use this, and what would they need?",
  limitations_safety:
    "What it cannot do, how reliable it is, and how to use it safely. DIY readings are indicators, not measurements.",
};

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
