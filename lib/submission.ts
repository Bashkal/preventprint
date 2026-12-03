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

// ---------------------------------------------------------------------------
// Files sent with the form. Uploaded from the browser to the private Storage
// bucket "submissions" at <uploadId>/<safe name>; only the team can open them.

export const SUBMISSION_BUCKET = "submissions";

export const FILE_LIMITS = { count: 5, bytes: 10 * 1024 * 1024 };

/** Allowed extensions and the content type sent to Storage (the bucket only accepts these types). */
export const FILE_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  pdf: "application/pdf",
  stl: "model/stl",
  glb: "model/gltf-binary",
  txt: "text/plain",
  ino: "text/plain",
  csv: "text/csv",
  json: "application/json",
  zip: "application/zip",
};

export const FILE_ACCEPT = Object.keys(FILE_TYPES)
  .map((e) => `.${e}`)
  .join(",");

export type SubmissionFile = { path: string; name: string; size: number; type: string };

export const extensionOf = (name: string) => name.toLowerCase().split(".").pop() ?? "";

/** "Sensör Kutusu v2.STL" -> "sensor-kutusu-v2.stl" (matches the Storage policy pattern). */
export function storageFileName(name: string, index: number) {
  const ext = extensionOf(name);
  const base = name
    .slice(0, name.length - ext.length - 1)
    .toLowerCase()
    .replace(/ı/g, "i")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${index + 1}-${base || "file"}.${ext}`;
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
export const FILE_PATH = new RegExp(`^(${UUID})/[a-z0-9][a-z0-9._-]{0,99}$`);

/** Checks the file list the browser sends with the form. Returns null if it is not acceptable. */
export function parseSubmissionFiles(raw: string): SubmissionFile[] | null {
  if (!raw) return [];
  let list: unknown;
  try {
    list = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(list) || list.length > FILE_LIMITS.count) return null;
  const files: SubmissionFile[] = [];
  let folder = "";
  for (const f of list) {
    if (!f || typeof f !== "object") return null;
    const { path, name, size, type } = f as Record<string, unknown>;
    if (typeof path !== "string" || typeof name !== "string" || typeof size !== "number" || typeof type !== "string") return null;
    const m = FILE_PATH.exec(path);
    if (!m || (folder && m[1] !== folder)) return null;
    folder = m[1];
    if (FILE_TYPES[extensionOf(path)] !== type || size <= 0 || size > FILE_LIMITS.bytes) return null;
    files.push({ path, name: name.slice(0, 120), size, type });
  }
  return files;
}
