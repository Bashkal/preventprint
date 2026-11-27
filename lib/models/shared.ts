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
};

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
