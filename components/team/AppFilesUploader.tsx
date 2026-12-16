"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Code2, Cpu, ExternalLink, Image as ImageIcon, Trash2, Upload, Wrench } from "lucide-react";
import {
  APP_FILE_ACCEPT,
  APP_FILE_TYPES,
  APP_LIMITS,
  APP_SECTION,
  MODELS_BUCKET,
  SITE_TOOLS,
  extOf,
  storageName,
  wokwiProjectUrl,
  type AppFile,
} from "@/lib/models/shared";
import { formatBytes } from "@/lib/models/format";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { addTool, addWokwi, deleteModel, registerAppFile } from "@/app/[lang]/team/models/actions";
import { getDictionary, type Locale } from "@/lib/i18n";

const ICONS = { image: ImageIcon, code: Code2, wokwi: Cpu, tool: Wrench };

type Props = { lang: Locale; blueprintId: string; slug: string; files: AppFile[]; canEdit: boolean };

/** Editor for the Application and code section: wiring images, code files, Wokwi simulation, site tools. */
export function AppFilesUploader({ lang, blueprintId, slug, files, canEdit }: Props) {
  const t = getDictionary(lang).appFiles;
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [fileLang, setFileLang] = useState<"" | "en" | "tr">("");
  const [wokwiTitle, setWokwiTitle] = useState("");
  const [wokwiText, setWokwiText] = useState("");
  const [toolFile, setToolFile] = useState("");
  const [toolTitle, setToolTitle] = useState("");
  const [busy, setBusy] = useState<"" | "file" | "wokwi" | "tool">("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const type = file ? APP_FILE_TYPES[extOf(file.name)] : undefined;

  function pick(f: File | null) {
    setError("");
    setNotice("");
    if (!f) return setFile(null);
    const ty = APP_FILE_TYPES[extOf(f.name)];
    if (!ty) {
      setFile(null);
      return setError(t.badType);
    }
    const limit = ty.kind === "code" ? APP_LIMITS.codeBytes : APP_LIMITS.imageBytes;
    if (f.size === 0 || f.size > limit) {
      setFile(null);
      return setError(t.tooBig(formatBytes(limit)));
    }
    setFile(f);
    // Code files keep their name (e.g. mq135-classroom.ino); images get a readable title
    if (!title) setTitle(ty.kind === "code" ? f.name : f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
  }

  function resetFile() {
    setFile(null);
    setTitle("");
    setFileLang("");
    if (inputRef.current) inputRef.current.value = "";
  }

  async function uploadFile() {
    if (!file || !type) return;
    if (!title.trim()) return setError(t.nameNeeded);
    setBusy("file");
    setError("");
    const supabase = createBrowserSupabase();
    const ext = extOf(file.name);
    const path = `${blueprintId}/${APP_SECTION}/${storageName(title.replace(/\.[a-z0-9]+$/i, ""))}.${ext}`;
    try {
      const up = await supabase.storage.from(MODELS_BUCKET).upload(path, file, { contentType: type.type, upsert: false });
      if (up.error) throw up.error;
      const r = await registerAppFile({
        blueprintId,
        slug,
        title: title.trim(),
        path,
        bytes: file.size,
        fileLang: type.kind === "image" && fileLang ? fileLang : null,
        lang,
      });
      if (!r.ok) throw new Error(r.error);
      resetFile();
      setNotice(t.added);
      router.refresh();
    } catch (e) {
      const msg = (e as Error).message ?? "";
      setError(/row-level security|unauthorized|403/i.test(msg) ? getDictionary(lang).uploader.errors.notYours : t.failed(msg));
    } finally {
      setBusy("");
    }
  }

  async function saveWokwi() {
    if (!wokwiTitle.trim()) return setError(t.nameNeeded);
    setBusy("wokwi");
    setError("");
    const r = await addWokwi({ blueprintId, slug, title: wokwiTitle, text: wokwiText, lang });
    setBusy("");
    if (!r.ok) return setError(r.error);
    setWokwiTitle("");
    setWokwiText("");
    setNotice(t.added);
    router.refresh();
  }

  function pickTool(file: string) {
    setToolFile(file);
    const tool = SITE_TOOLS.find((x) => x.file === file);
    if (tool && !toolTitle) setToolTitle(tool.title[lang]);
  }

  async function saveTool() {
    if (!toolTitle.trim()) return setError(t.nameNeeded);
    setBusy("tool");
    setError("");
    const r = await addTool({ blueprintId, slug, title: toolTitle, file: toolFile, lang });
    setBusy("");
    if (!r.ok) return setError(r.error);
    setToolFile("");
    setToolTitle("");
    setNotice(t.added);
    router.refresh();
  }

  return (
    <div className="mt-6 border-t border-rule pt-6">
      <h3 className="flex items-center gap-2 font-semibold">
        <Code2 className="h-5 w-5 text-leaf" aria-hidden="true" />
        {t.title}
      </h3>
      <p className="mt-1 max-w-[65ch] text-sm text-ink-soft">{t.note}</p>

      {files.length > 0 ? (
        <ul className="mt-4 space-y-3">
          {files.map((f) => (
            <FileRow key={f.id} lang={lang} file={f} slug={slug} canEdit={canEdit} onRemoved={() => router.refresh()} />
          ))}
        </ul>
      ) : (
        !canEdit && <p className="mt-3 text-sm text-ink-soft">{t.none}</p>
      )}

      {canEdit && (
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Image or code file */}
          <div className="rounded-xl border border-dashed border-rule bg-bg p-5">
            <p className="font-semibold">{t.addFile}</p>
            <p className="mt-1 text-sm text-ink-soft">{t.fileHelp}</p>
            <input
              ref={inputRef}
              type="file"
              accept={APP_FILE_ACCEPT}
              aria-label={t.addFile}
              onChange={(e) => pick(e.target.files?.[0] ?? null)}
              className="mt-3 block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-forest file:px-4 file:py-2 file:font-semibold file:text-white hover:file:bg-forest-2"
            />
            {file && type && (
              <div className="mt-4 space-y-3 text-sm">
                <p className="text-ink-soft">
                  {t.kinds[type.kind]} · {formatBytes(file.size)}
                </p>
                <label className="block">
                  <span className="font-semibold">{t.name}</span>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={120}
                    placeholder={type.kind === "code" ? "mq135-classroom.ino" : t.namePlaceholder}
                    className="input mt-1.5"
                  />
                </label>
                {type.kind === "image" && (
                  <label className="block">
                    <span className="font-semibold">{t.showOn}</span>
                    <select value={fileLang} onChange={(e) => setFileLang(e.target.value as "" | "en" | "tr")} className="input mt-1.5">
                      <option value="">{t.langAll}</option>
                      <option value="en">{t.langEn}</option>
                      <option value="tr">{t.langTr}</option>
                    </select>
                  </label>
                )}
                {type.kind === "code" && <p className="text-ink-soft">{t.codeNote}</p>}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={uploadFile}
                    disabled={busy !== ""}
                    className="inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 font-semibold text-white hover:bg-forest-2 disabled:opacity-60"
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    {busy === "file" ? t.uploading : t.upload}
                  </button>
                  <button type="button" onClick={resetFile} className="rounded-full px-4 py-2.5 font-semibold text-ink-soft hover:bg-mint">
                    {t.cancel}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Wokwi */}
          <div className="rounded-xl border border-dashed border-rule bg-bg p-5">
            <p className="font-semibold">{t.wokwiTitle}</p>
            <p className="mt-1 text-sm text-ink-soft">{t.wokwiHelp}</p>
            <label className="mt-3 block text-sm">
              <span className="font-semibold">{t.name}</span>
              <input
                value={wokwiTitle}
                onChange={(e) => setWokwiTitle(e.target.value)}
                maxLength={120}
                placeholder={t.wokwiPlaceholder}
                className="input mt-1.5"
              />
            </label>
            <label className="mt-3 block text-sm">
              <span className="font-semibold">{t.wokwiField}</span>
              <textarea
                value={wokwiText}
                onChange={(e) => setWokwiText(e.target.value)}
                rows={3}
                placeholder="https://wokwi.com/projects/…"
                className="input mt-1.5 font-mono text-[13px]"
              />
            </label>
            <button
              type="button"
              onClick={saveWokwi}
              disabled={busy !== "" || !wokwiText.trim()}
              className="mt-3 inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 font-semibold text-white hover:bg-forest-2 disabled:opacity-60"
            >
              <Cpu className="h-4 w-4" aria-hidden="true" />
              {busy === "wokwi" ? t.uploading : t.wokwiAdd}
            </button>
          </div>

          {/* Site tool (public/tools/) */}
          <div className="rounded-xl border border-dashed border-rule bg-bg p-5">
            <p className="font-semibold">{t.toolTitle}</p>
            <p className="mt-1 text-sm text-ink-soft">{t.toolHelp}</p>
            {SITE_TOOLS.length === 0 ? (
              <p className="mt-3 text-sm text-ink-soft">{t.toolNone}</p>
            ) : (
              <>
                <label className="mt-3 block text-sm">
                  <span className="font-semibold">{t.toolField}</span>
                  <select value={toolFile} onChange={(e) => pickTool(e.target.value)} className="input mt-1.5">
                    <option value="">…</option>
                    {SITE_TOOLS.map((x) => (
                      <option key={x.file} value={x.file}>
                        {x.title[lang]} ({x.file})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="mt-3 block text-sm">
                  <span className="font-semibold">{t.name}</span>
                  <input
                    value={toolTitle}
                    onChange={(e) => setToolTitle(e.target.value)}
                    maxLength={120}
                    placeholder={t.toolPlaceholder}
                    className="input mt-1.5"
                  />
                </label>
                <button
                  type="button"
                  onClick={saveTool}
                  disabled={busy !== "" || !toolFile}
                  className="mt-3 inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 font-semibold text-white hover:bg-forest-2 disabled:opacity-60"
                >
                  <Wrench className="h-4 w-4" aria-hidden="true" />
                  {busy === "tool" ? t.uploading : t.toolAdd}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 text-sm font-medium text-[#b4432f]">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-4 text-sm font-medium text-leaf">
          {notice}
        </p>
      )}
    </div>
  );
}

function FileRow({
  lang,
  file,
  slug,
  canEdit,
  onRemoved,
}: {
  lang: Locale;
  file: AppFile;
  slug: string;
  canEdit: boolean;
  onRemoved: () => void;
}) {
  const t = getDictionary(lang).appFiles;
  const u = getDictionary(lang).uploader;
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState("");
  const Icon = ICONS[file.kind];
  const link = file.kind === "wokwi" ? wokwiProjectUrl(file.url) : file.url;

  async function remove() {
    setRemoving(true);
    const r = await deleteModel(file.id, slug, lang);
    setRemoving(false);
    if (r.ok) onRemoved();
    else setError(r.error);
  }

  return (
    <li className="rounded-xl border border-rule bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Icon className="h-5 w-5 shrink-0 text-leaf" aria-hidden="true" />
          <div className="min-w-0">
            <p className="truncate font-semibold">{file.title}</p>
            <p className="text-sm text-ink-soft">
              {t.kinds[file.kind]}
              {file.bytes ? ` · ${formatBytes(file.bytes)}` : ""}
              {file.lang ? ` · ${file.lang === "en" ? t.langEn : t.langTr}` : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <a href={link} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-forest hover:bg-mint">
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            {u.view}
          </a>
          {canEdit &&
            (confirming ? (
              <>
                <button type="button" onClick={remove} disabled={removing} className="rounded-full bg-[#b4432f] px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60">
                  {removing ? u.removing : u.removeForGood}
                </button>
                <button type="button" onClick={() => setConfirming(false)} className="rounded-full px-3 py-1.5 text-sm text-ink-soft hover:bg-mint">
                  {u.keep}
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirming(true)} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-ink-soft hover:bg-mint hover:text-[#b4432f]">
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {u.remove}
              </button>
            ))}
        </div>
      </div>
      {error && <p className="mt-2 text-sm font-medium text-[#b4432f]">{error}</p>}
    </li>
  );
}
