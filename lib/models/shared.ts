// 3D models: rules shared by the uploader, the server actions and the public page.

import type { SectionType } from "../blueprints";

export const MODELS_BUCKET = "models";

/** Sections that can hold 3D models. */
export const MODEL_SECTIONS: SectionType[] = ["mechanical_design", "spatial_placement"];

/** Mechanical parts are printed, so their original STL stays downloadable. Room models are view-only. */
export function keepsSourceStl(section: SectionType) {
  return section === "mechanical_design";
}

export type SectionModel = {
  id: string;
  sectionType: SectionType;
  title: string;
  glbUrl: string;
  stlUrl: string | null;
  stlBytes: number | null;
  glbBytes: number | null;
};

export type SectionModelRow = {
  id: string;
  section_type: SectionType;
  title: string;
  display_path: string;
  source_path: string | null;
  display_bytes: number | null;
  source_bytes: number | null;
  /** Added 3 Dec; missing (undefined) before that migration runs, which means "model". */
  kind?: AssetKind;
  lang?: "en" | "tr" | null;
  url?: string | null;
  embed?: boolean;
};

export type AssetKind = "model" | "image" | "code" | "wokwi" | "tool";

export const isModelRow = (r: SectionModelRow) => (r.kind ?? "model") === "model";

export function publicModelUrl(path: string, downloadName?: string) {
  const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${MODELS_BUCKET}/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
  return downloadName ? `${base}?download=${encodeURIComponent(downloadName)}` : base;
}

export function toSectionModel(row: SectionModelRow): SectionModel {
  const fileBase = row.title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "model";
  return {
    id: row.id,
    sectionType: row.section_type,
    title: row.title,
    glbUrl: publicModelUrl(row.display_path),
    stlUrl: row.source_path ? publicModelUrl(row.source_path, `${fileBase}.stl`) : null,
    stlBytes: row.source_bytes,
    glbBytes: row.display_bytes,
  };
}

/** File name part of a storage path: lowercase letters, digits and dashes only (the database checks this). */
export function storageName(title: string) {
  const slug = title
    .toLowerCase()
    .replace(/ı/g, "i")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const id = Math.random().toString(36).slice(2, 10);
  return `${slug || "model"}-${id}`;
}

// ---------------------------------------------------------------------------
// Application and code section: images, code files and a Wokwi simulation.

export const APP_SECTION: SectionType = "application_code";

/** Extension -> [kind, content type for Storage, highlight.js language] */
export const APP_FILE_TYPES: Record<string, { kind: "image" | "code"; type: string; language?: string }> = {
  png: { kind: "image", type: "image/png" },
  jpg: { kind: "image", type: "image/jpeg" },
  jpeg: { kind: "image", type: "image/jpeg" },
  webp: { kind: "image", type: "image/webp" },
  ino: { kind: "code", type: "text/plain; charset=utf-8", language: "cpp" },
  cpp: { kind: "code", type: "text/plain; charset=utf-8", language: "cpp" },
  c: { kind: "code", type: "text/plain; charset=utf-8", language: "cpp" },
  h: { kind: "code", type: "text/plain; charset=utf-8", language: "cpp" },
  py: { kind: "code", type: "text/plain; charset=utf-8", language: "python" },
  json: { kind: "code", type: "text/plain; charset=utf-8", language: "json" },
  txt: { kind: "code", type: "text/plain; charset=utf-8", language: "plaintext" },
};

export const APP_FILE_ACCEPT = Object.keys(APP_FILE_TYPES)
  .map((e) => `.${e}`)
  .join(",");

export const APP_LIMITS = { imageBytes: 10 * 1024 * 1024, codeBytes: 200 * 1024 };

export const extOf = (name: string) => name.toLowerCase().split(".").pop() ?? "";

/**
 * Accepts a Wokwi project link or the embed code Wokwi gives (an <iframe>).
 * Returns the address to store and whether it can be shown inside the page.
 */
export function parseWokwi(input: string): { url: string; embed: boolean } | null {
  const text = input.trim();
  const src = /<iframe[^>]*\ssrc=["']([^"']+)["']/i.exec(text)?.[1] ?? text;
  let u: URL;
  try {
    u = new URL(src.replace(/&amp;/g, "&"));
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.hostname !== "wokwi.com" || !/^\/projects\/\d+/.test(u.pathname)) return null;
  const url = `https://wokwi.com${u.pathname}${u.search}`;
  if (!/^https:\/\/wokwi\.com\/projects\/[0-9]+[^"'<>\s]*$/.test(url)) return null;
  return { url, embed: text.toLowerCase().includes("<iframe") || /embed/i.test(u.pathname + u.search) };
}

// Interactive tools: single-file HTML pages kept in the repo under public/tools/ and served by
// Vercel (Supabase Storage serves .html as plain text, so tools cannot live there).
// To add one: put the file in public/tools/, add it here, then pick it in the blueprint editor.
export const SITE_TOOLS: { file: string; title: { en: string; tr: string } }[] = [
  { file: "bp2-cabinet-sheet.html", title: { en: "Cupboard sheet and mixing check", tr: "Dolap sayfası ve karıştırma kontrolü" } },
];

/** Site address of a tool, or null if it is not one of SITE_TOOLS. */
export function toolUrl(file: string): string | null {
  return SITE_TOOLS.some((t) => t.file === file) ? `/tools/${file}` : null;
}

/** Tool address with the page language, so the tool opens in the same language. */
export const toolUrlFor = (url: string, lang: "en" | "tr") => `${url}?lang=${lang}`;

/** Wokwi project page for the "Open in Wokwi" button. */
export const wokwiProjectUrl = (url: string) => `https://wokwi.com/projects/${/\/projects\/(\d+)/.exec(url)?.[1] ?? ""}`;

export type AppFile = {
  id: string;
  kind: "image" | "code" | "wokwi" | "tool";
  title: string;
  lang: "en" | "tr" | null;
  /** Image or code address on Storage, the Wokwi address, or the tool address (/tools/…) */
  url: string;
  embed: boolean;
  downloadUrl: string | null;
  fileName: string | null;
  bytes: number | null;
  /** Code files only: the text, filled in on the server */
  code?: string;
  /** Coloured HTML, one entry per line (escaped by highlight.js) */
  lines?: string[];
  language?: string;
};

export function toAppFile(row: SectionModelRow): AppFile | null {
  const kind = row.kind;
  if (kind !== "image" && kind !== "code" && kind !== "wokwi" && kind !== "tool") return null;
  if (kind === "tool") {
    const url = row.url && toolUrl(row.url.replace(/^\/tools\//, ""));
    if (!url) return null;
    const fileName = url.split("/").pop()!;
    return { id: row.id, kind, title: row.title, lang: row.lang ?? null, url, embed: true, downloadUrl: url, fileName, bytes: null };
  }
  if (kind === "wokwi") {
    if (!row.url) return null;
    const embed = Boolean(row.embed);
    return { id: row.id, kind, title: row.title, lang: row.lang ?? null, url: row.url, embed, downloadUrl: null, fileName: null, bytes: null };
  }
  const ext = extOf(row.display_path);
  const base = row.title.replace(/[^\p{L}\p{N}._-]+/gu, "-").replace(/^-+|-+$/g, "") || "file";
  const fileName = base.toLowerCase().endsWith(`.${ext}`) ? base : `${base}.${ext}`;
  return {
    id: row.id,
    kind,
    title: row.title,
    lang: row.lang ?? null,
    url: publicModelUrl(row.display_path),
    embed: false,
    downloadUrl: kind === "code" ? publicModelUrl(row.display_path, fileName) : null,
    fileName,
    bytes: row.display_bytes,
    language: APP_FILE_TYPES[ext]?.language,
  };
}

const KIND_ORDER = { image: 0, code: 1, wokwi: 2, tool: 3 };
/** Wiring images first, then code, then the simulation, then tools; upload order within each kind. */
export const sortAppFiles = (files: AppFile[]) => [...files].sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);
