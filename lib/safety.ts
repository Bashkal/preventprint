// Safety page sections and which of them apply to a blueprint. Safe for client components.

import type { Blueprint } from "./blueprints";

export const SAFETY_TYPES = ["electronics", "chemicals", "soil", "printing"] as const;
export type SafetyType = (typeof SAFETY_TYPES)[number];

/** The safety page sections a reader of this blueprint should see (anchors on /safety). */
export function safetyTypesFor(b: Pick<Blueprint, "medium" | "files" | "models">): SafetyType[] {
  const types = new Set<SafetyType>();
  if (b.medium === "chemicals") types.add("chemicals");
  if (b.medium === "soil") types.add("soil");
  if (b.medium === "air" || (b.files ?? []).some((f) => f.kind === "code" || f.kind === "wokwi")) types.add("electronics");
  if ((b.models ?? []).some((m) => m.sectionType === "mechanical_design")) types.add("printing");
  return SAFETY_TYPES.filter((t) => types.has(t));
}
