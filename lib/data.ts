// Server-only data access for blueprints. Do not import this file in client components.

import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "./supabase/public";
import { SAMPLE_BLUEPRINTS } from "./sample-blueprints";
import type { Blueprint, Medium, SectionType, Setting, Status } from "./blueprints";
import { APP_LIMITS, isModelRow, sortAppFiles, toAppFile, toSectionModel, type AppFile, type SectionModelRow } from "./models/shared";
import { highlightLines } from "./highlight";
import type { CostItem } from "./cost";
import { formatDate, getDictionary, type Locale } from "./i18n";
import { cleanSteps, type BuildStep } from "./steps";

type Localized<T> = Record<string, T | undefined> & { _mt?: string[] };

type BlueprintRow = {
  slug: string;
  title: Localized<string>;
  summary: Localized<string>;
  medium: Medium;
  setting: Setting[];
  cost_try: number | string | null;
  status: Status;
  original_lang: string;
  due: string | null;
  highlights: Localized<string[]>;
  /** Added 17 Dec; undefined before that migration runs */
  build_steps?: Localized<BuildStep[]>;
  sections_done: number;
  /** Added 11 Dec; undefined before that migration runs */
  reviewed_by?: string | null;
  reviewed_on?: string | null;
};

type SectionRow = { section_type: SectionType; content: string; lang: string; is_manual: boolean };

// "*" so the pages keep working when a newer column (e.g. reviewed_by) is not in the database yet
const BLUEPRINT_COLUMNS = "*";

/** The value in the requested language, or the original language when there is no translation yet. */
function pick<T>(value: Localized<T> | null | undefined, lang: Locale, original: string) {
  const own = value?.[lang];
  if (own !== undefined && (!Array.isArray(own) || own.length > 0) && own !== "") {
    return { value: own as T, fallback: false, machine: Boolean(value?._mt?.includes(lang)) };
  }
  return { value: value?.[original] as T | undefined, fallback: lang !== original, machine: false };
}

function toBlueprint(row: BlueprintRow, lang: Locale, sections: SectionRow[] = []): Blueprint {
  const original = row.original_lang || "en";
  const bySection: Blueprint["sections"] = {};
  const sectionLang: NonNullable<Blueprint["sectionLang"]> = {};
  for (const s of sections) {
    const paragraphs = s.content
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (paragraphs.length > 0) {
      bySection[s.section_type] = paragraphs;
      sectionLang[s.section_type] = { machine: s.lang === lang && !s.is_manual, fallback: s.lang !== lang };
    }
  }
  const title = pick(row.title, lang, original);
  const steps = pick(row.build_steps, lang, original);
  return {
    slug: row.slug,
    title: title.value ?? row.slug,
    summary: pick(row.summary, lang, original).value ?? "",
    medium: row.medium,
    setting: row.setting ?? [],
    costTry: row.cost_try === null ? null : Number(row.cost_try),
    status: row.status,
    due: row.due ? formatDate(row.due, lang) : getDictionary(lang).common.dueUnset,
    highlights: pick(row.highlights, lang, original).value ?? [],
    steps: cleanSteps(steps.value),
    stepsLang: { machine: steps.machine, fallback: steps.fallback },
    sections: bySection,
    sectionLang,
    sectionsDone: row.sections_done,
    review: row.reviewed_by
      ? { by: row.reviewed_by, on: row.reviewed_on ? formatDate(row.reviewed_on, lang) : null }
      : undefined,
  };
}

/** All blueprints for cards and filters (without section text). */
export async function getBlueprints(lang: Locale): Promise<Blueprint[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("blueprints");

  try {
    const { data, error } = await createPublicClient()
      .from("blueprints")
      .select(BLUEPRINT_COLUMNS)
      .order("due", { ascending: true, nullsFirst: false })
      .returns<BlueprintRow[]>();
    if (error) throw error;
    return (data ?? []).map((row) => toBlueprint(row, lang));
  } catch (err) {
    console.error("Supabase unavailable, using sample blueprints:", err);
    return SAMPLE_BLUEPRINTS.map((b) => ({ ...b, sections: {} }));
  }
}

/** One blueprint with the text of its sections, in the requested language where available. */
export async function getBlueprint(slug: string, lang: Locale): Promise<Blueprint | undefined> {
  "use cache";
  cacheLife("minutes");
  cacheTag("blueprints", `blueprint:${slug}`);

  try {
    const supabase = createPublicClient();
    const { data: row, error } = await supabase
      .from("blueprints")
      .select(BLUEPRINT_COLUMNS)
      .eq("slug", slug)
      .maybeSingle<BlueprintRow & { id: string }>();
    if (error) throw error;
    if (!row) return undefined;

    const original = row.original_lang || "en";
    const { data: sections, error: sectionsError } = await supabase
      .from("blueprint_sections")
      .select("section_type, content, lang, is_manual")
      .eq("blueprint_id", row.id)
      .in("lang", [lang, original])
      .returns<SectionRow[]>();
    if (sectionsError) throw sectionsError;

    // Prefer the requested language, fall back to the original language per section
    const chosen = new Map<SectionType, SectionRow>();
    for (const s of sections ?? []) {
      if (!s.content.trim()) continue;
      if (s.lang === lang || !chosen.has(s.section_type)) chosen.set(s.section_type, s);
    }

    // 3D models are optional: if the table is missing or the query fails, the page still renders
    // ("*" so this still works before the 3 Dec migration adds kind/lang/url)
    const { data: modelRows, error: modelsError } = await supabase
      .from("section_assets")
      .select("*")
      .eq("blueprint_id", row.id)
      .order("sort_order")
      .order("created_at")
      .returns<SectionModelRow[]>();
    if (modelsError) console.error(`3D models unavailable for "${slug}":`, modelsError.message);

    const rows = modelRows ?? [];
    const [files, costItems] = await Promise.all([loadAppFiles(rows, lang), loadCostItems(row.id)]);
    return {
      ...toBlueprint(row, lang, [...chosen.values()]),
      models: rows.filter(isModelRow).map(toSectionModel),
      files,
      costItems,
    };
  } catch (err) {
    console.error(`Supabase unavailable for "${slug}", using sample data:`, err);
    return SAMPLE_BLUEPRINTS.find((b) => b.slug === slug);
  }
}

/** Application and code files for one language page; code files come with their text, coloured per line. */
async function loadAppFiles(rows: SectionModelRow[], lang: Locale): Promise<AppFile[]> {
  const files = sortAppFiles(
    rows.map(toAppFile).filter((f): f is AppFile => f !== null && (f.lang === null || f.lang === lang)),
  );
  return Promise.all(
    files.map(async (f) => {
      if (f.kind !== "code") return f;
      try {
        const res = await fetch(f.url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = (await res.text()).slice(0, APP_LIMITS.codeBytes);
        return { ...f, code: text, lines: highlightLines(text, f.language) };
      } catch (err) {
        console.error(`Code file unavailable (${f.title}):`, err);
        return f;
      }
    }),
  );
}

/** Parts table of the Cost and adoption section; optional (empty if the table is missing). */
async function loadCostItems(blueprintId: string): Promise<CostItem[]> {
  const { data, error } = await createPublicClient()
    .from("cost_items")
    .select("qty, name, unit_price")
    .eq("blueprint_id", blueprintId)
    .order("position")
    .returns<{ qty: number | string; name: string; unit_price: number | string }[]>();
  if (error) {
    console.error("Cost table unavailable:", error.message);
    return [];
  }
  return (data ?? []).map((r) => ({ qty: Number(r.qty), name: r.name, unitPrice: Number(r.unit_price) }));
}
