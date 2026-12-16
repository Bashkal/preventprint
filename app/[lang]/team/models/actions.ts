"use server";

import { updateTag } from "next/cache";
import type { SectionType } from "@/lib/blueprints";
import {
  APP_FILE_TYPES,
  APP_LIMITS,
  APP_SECTION,
  MODEL_SECTIONS,
  MODELS_BUCKET,
  extOf,
  keepsSourceStl,
  parseWokwi,
  toolUrl,
} from "@/lib/models/shared";
import { createServerSupabase } from "@/lib/supabase/server";
import { requireViewer } from "@/lib/team";
import { getDictionary, hasLocale, type Locale } from "@/lib/i18n";

export type ModelResult = { ok: true } | { ok: false; error: string };

const pathPattern = /^[0-9a-f-]{36}\/(mechanical_design|spatial_placement)\/[a-z0-9-]+\.(glb|stl)$/;

/** Records a model after the browser uploaded its files. RLS checks that the person owns the section. */
export async function registerModel(input: {
  blueprintId: string;
  slug: string;
  sectionType: SectionType;
  title: string;
  displayPath: string;
  displayBytes: number;
  sourcePath: string | null;
  sourceBytes: number | null;
  lang?: Locale;
}): Promise<ModelResult> {
  const ui = hasLocale(input.lang ?? "") ? input.lang! : "en";
  const a = getDictionary(ui).actions;
  await requireViewer(ui);
  const title = input.title.trim();
  if (!MODEL_SECTIONS.includes(input.sectionType)) return { ok: false, error: a.noModels };
  if (title.length < 1 || title.length > 120) return { ok: false, error: a.modelName };
  if (!pathPattern.test(input.displayPath) || !input.displayPath.endsWith(".glb")) return { ok: false, error: a.badPath };
  if (input.sourcePath && (!keepsSourceStl(input.sectionType) || !pathPattern.test(input.sourcePath))) {
    return { ok: false, error: a.badPath };
  }

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("section_assets").insert({
    blueprint_id: input.blueprintId,
    section_type: input.sectionType,
    title,
    display_path: input.displayPath,
    display_bytes: input.displayBytes,
    source_path: input.sourcePath,
    source_bytes: input.sourceBytes,
  });
  if (error) {
    // The files are already in storage; remove them so nothing is left orphaned
    await supabase.storage.from(MODELS_BUCKET).remove([input.displayPath, input.sourcePath].filter(Boolean) as string[]);
    return {
      ok: false,
      error: /row-level security/i.test(error.message) ? getDictionary(ui).uploader.errors.notYours : error.message,
    };
  }
  updateTag("blueprints");
  updateTag(`blueprint:${input.slug}`);
  return { ok: true };
}

/** Deletes a model and its files. */
export async function deleteModel(id: string, slug: string, lang: Locale = "en"): Promise<ModelResult> {
  const ui = hasLocale(lang) ? lang : "en";
  const a = getDictionary(ui).actions;
  await requireViewer(ui);
  const supabase = await createServerSupabase();
  const { data: row } = await supabase
    .from("section_assets")
    .select("display_path, source_path")
    .eq("id", id)
    .maybeSingle<{ display_path: string; source_path: string | null }>();
  if (!row) return { ok: false, error: a.modelGone };

  const { error, count } = await supabase.from("section_assets").delete({ count: "exact" }).eq("id", id);
  if (error || count === 0) return { ok: false, error: a.notYourModel };

  await supabase.storage.from(MODELS_BUCKET).remove([row.display_path, row.source_path].filter(Boolean) as string[]);
  updateTag("blueprints");
  updateTag(`blueprint:${slug}`);
  return { ok: true };
}

const appPath = /^[0-9a-f-]{36}\/application_code\/[a-z0-9-]+\.(png|jpg|jpeg|webp|ino|cpp|c|h|py|txt|json)$/;

/** Records an image or code file of the Application and code section after the browser uploaded it. */
export async function registerAppFile(input: {
  blueprintId: string;
  slug: string;
  title: string;
  path: string;
  bytes: number;
  fileLang: "en" | "tr" | null;
  lang?: Locale;
}): Promise<ModelResult> {
  const ui = hasLocale(input.lang ?? "") ? input.lang! : "en";
  const a = getDictionary(ui).actions;
  await requireViewer(ui);
  const title = input.title.trim();
  const type = APP_FILE_TYPES[extOf(input.path)];
  if (title.length < 1 || title.length > 120) return { ok: false, error: a.modelName };
  if (!appPath.test(input.path) || !type || !input.path.startsWith(`${input.blueprintId}/`)) return { ok: false, error: a.badPath };
  const limit = type.kind === "code" ? APP_LIMITS.codeBytes : APP_LIMITS.imageBytes;
  if (!(input.bytes > 0 && input.bytes <= limit)) return { ok: false, error: a.badPath };
  const fileLang = input.fileLang === "en" || input.fileLang === "tr" ? input.fileLang : null;

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("section_assets").insert({
    blueprint_id: input.blueprintId,
    section_type: APP_SECTION,
    kind: type.kind,
    lang: fileLang,
    title,
    display_path: input.path,
    display_bytes: input.bytes,
  });
  if (error) {
    await supabase.storage.from(MODELS_BUCKET).remove([input.path]);
    return { ok: false, error: /row-level security/i.test(error.message) ? getDictionary(ui).uploader.errors.notYours : error.message };
  }
  updateTag("blueprints");
  updateTag(`blueprint:${input.slug}`);
  return { ok: true };
}

/** Adds a Wokwi simulation (link or embed code) to the Application and code section. */
export async function addWokwi(input: { blueprintId: string; slug: string; title: string; text: string; lang?: Locale }): Promise<ModelResult> {
  const ui = hasLocale(input.lang ?? "") ? input.lang! : "en";
  const d = getDictionary(ui);
  await requireViewer(ui);
  const title = input.title.trim();
  if (title.length < 1 || title.length > 120) return { ok: false, error: d.actions.modelName };
  const parsed = parseWokwi(input.text);
  if (!parsed) return { ok: false, error: d.appFiles.wokwiBad };

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("section_assets").insert({
    blueprint_id: input.blueprintId,
    section_type: APP_SECTION,
    kind: "wokwi",
    title,
    url: parsed.url,
    embed: parsed.embed,
  });
  if (error) {
    return { ok: false, error: /row-level security/i.test(error.message) ? d.uploader.errors.notYours : error.message };
  }
  updateTag("blueprints");
  updateTag(`blueprint:${input.slug}`);
  return { ok: true };
}

/** Adds one of the site's own tools (public/tools/, see SITE_TOOLS) to the Application and code section. */
export async function addTool(input: { blueprintId: string; slug: string; title: string; file: string; lang?: Locale }): Promise<ModelResult> {
  const ui = hasLocale(input.lang ?? "") ? input.lang! : "en";
  const d = getDictionary(ui);
  await requireViewer(ui);
  const title = input.title.trim();
  if (title.length < 1 || title.length > 120) return { ok: false, error: d.actions.modelName };
  const url = toolUrl(input.file);
  if (!url) return { ok: false, error: d.appFiles.toolBad };

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("section_assets").insert({
    blueprint_id: input.blueprintId,
    section_type: APP_SECTION,
    kind: "tool",
    title,
    url,
    embed: true,
  });
  if (error) {
    return { ok: false, error: /row-level security/i.test(error.message) ? d.uploader.errors.notYours : error.message };
  }
  updateTag("blueprints");
  updateTag(`blueprint:${input.slug}`);
  return { ok: true };
}
