"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { CheckCircle2, CircleDashed, Paperclip, Send, X } from "lucide-react";
import { submitBlueprint } from "@/app/[lang]/contribute/new/actions";
import { MEDIA, SECTIONS, SETTINGS, type SectionType } from "@/lib/blueprints";
import {
  FILE_ACCEPT,
  FILE_LIMITS,
  FILE_TYPES,
  INITIAL_STATE,
  LANGUAGES,
  LIMITS,
  REQUIRED_SECTIONS,
  SUBMISSION_BUCKET,
  extensionOf,
  storageFileName,
  type SubmissionFile,
  type SubmissionValues,
} from "@/lib/submission";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { formatBytes } from "@/lib/models/format";
import { getDictionary, href, type Locale } from "@/lib/i18n";
import { MEDIUM_ICONS, SECTION_ICONS } from "./icons";

const DRAFT_KEY = "preventprint:submission-draft";

function readDraft(): SubmissionValues | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as SubmissionValues) : null;
  } catch {
    return null;
  }
}

function writeDraft(values: SubmissionValues | null) {
  try {
    if (values) window.localStorage.setItem(DRAFT_KEY, JSON.stringify(values));
    else window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Storage can be unavailable (private mode); the form still works without a draft.
  }
}

function collect(form: HTMLFormElement): SubmissionValues {
  const fd = new FormData(form);
  const values: SubmissionValues = {};
  for (const key of ["title", "summary", "medium", "lang", "cost", "contact", ...SECTIONS.map((s) => s.type)]) {
    values[key] = String(fd.get(key) ?? "");
  }
  values.settings = fd.getAll("settings").map(String);
  return values;
}

/** A file picked in the form; uploaded to Storage when the form is sent. */
type Attachment = { key: string; file: File; uploaded?: SubmissionFile };

export function SubmissionForm({ lang }: { lang: Locale }) {
  const dict = getDictionary(lang);
  const t = dict.form;
  const [state, formAction, pending] = useActionState(submitBlueprint, INITIAL_STATE);
  const [draft, setDraft] = useState<{ values: SubmissionValues; version: number } | null>(null);
  const [filled, setFilled] = useState<Set<SectionType>>(new Set());
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const [files, setFiles] = useState<Attachment[]>([]);
  const [fileError, setFileError] = useState("");
  const [uploading, setUploading] = useState(false);
  // One folder per form; a counter keeps names unique if files are removed and added again
  const uploadId = useRef("");
  const uploadCount = useRef(0);
  const pickCount = useRef(0);

  // Restore a saved draft once, after the page has loaded in the browser
  useEffect(() => {
    const saved = readDraft();
    if (saved) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage is only readable after mount
      setDraft({ values: saved, version: 1 });
      setFilled(new Set(SECTIONS.filter((s) => String(saved[s.type] ?? "").trim()).map((s) => s.type)));
    }
  }, []);

  useEffect(() => {
    if (state.status === "sent") writeDraft(null);
    if (state.status === "error") alertRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [state]);

  if (state.status === "sent") {
    return (
      <div className="card p-8 sm:p-10" role="status">
        <CheckCircle2 className="h-10 w-10 text-leaf" aria-hidden="true" />
        <h2 className="display mt-4 text-3xl font-bold">{t.sentTitle}</h2>
        <p className="mt-3 max-w-[60ch] text-ink-soft">{t.sentText}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={href(lang, "/blueprints")} className="rounded-full bg-forest px-5 py-2.5 font-semibold text-white hover:bg-forest-2">
            {t.browse}
          </Link>
          <Link href={href(lang, "/contribute")} className="rounded-full px-5 py-2.5 font-semibold text-forest ring-1 ring-rule hover:bg-mint">
            {t.backGuide}
          </Link>
        </div>
      </div>
    );
  }

  // After an error the server sends back what was typed; otherwise use the saved draft
  const values = state.values ?? draft?.values ?? {};
  const errors = state.errors ?? {};
  const v = (key: string) => (typeof values[key] === "string" ? (values[key] as string) : "");
  const settings = Array.isArray(values.settings) ? values.settings : [];

  function pickFiles(list: FileList | null) {
    if (!list) return;
    const next = [...files];
    const problems: string[] = [];
    for (const file of Array.from(list)) {
      if (next.length >= FILE_LIMITS.count) {
        problems.push(t.filesTooMany(FILE_LIMITS.count));
        break;
      }
      if (!FILE_TYPES[extensionOf(file.name)]) problems.push(t.filesBadType(file.name));
      else if (file.size > FILE_LIMITS.bytes) problems.push(t.filesTooBig(file.name, formatBytes(FILE_LIMITS.bytes)));
      else if (file.size === 0) problems.push(t.filesBadType(file.name));
      else next.push({ key: `${pickCount.current++}-${file.name}`, file });
    }
    setFiles(next);
    setFileError(problems.join(" "));
  }

  /** Uploads files that are not uploaded yet, then sends the form with their list. */
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    let list = files;
    if (files.some((f) => !f.uploaded)) {
      setUploading(true);
      setFileError("");
      const supabase = createBrowserSupabase();
      if (!uploadId.current) uploadId.current = crypto.randomUUID();
      list = [];
      for (const f of files) {
        if (f.uploaded) {
          list.push(f);
          continue;
        }
        const ext = extensionOf(f.file.name);
        const path = `${uploadId.current}/${storageFileName(f.file.name, uploadCount.current++)}`;
        const { error } = await supabase.storage
          .from(SUBMISSION_BUCKET)
          .upload(path, f.file, { contentType: FILE_TYPES[ext], upsert: false });
        if (error) {
          setFiles(list.concat(files.slice(list.length)));
          setFileError(t.filesFailed(f.file.name, error.message));
          setUploading(false);
          return;
        }
        list.push({ ...f, uploaded: { path, name: f.file.name, size: f.file.size, type: FILE_TYPES[ext] } });
      }
      setFiles(list);
      setUploading(false);
    }
    fd.set("files", JSON.stringify(list.map((f) => f.uploaded)));
    startTransition(() => formAction(fd));
  }

  function onInput() {
    if (!formRef.current) return;
    const current = collect(formRef.current);
    writeDraft(current);
    setFilled(new Set(SECTIONS.filter((s) => String(current[s.type]).trim()).map((s) => s.type)));
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <form
        key={`${state.attempt}-${draft?.version ?? 0}`}
        ref={formRef}
        action={formAction}
        onSubmit={onSubmit}
        onInput={onInput}
        noValidate
        className="space-y-6"
      >
        {state.status === "error" && (
          <div ref={alertRef} role="alert" className="rounded-2xl border-l-4 border-safety bg-safety-tint p-5 font-medium">
            {state.message}
          </div>
        )}

        {/* About */}
        <fieldset className="card space-y-5 p-6 sm:p-8">
          <legend className="sr-only">{t.about}</legend>
          <h2 className="text-2xl font-bold">{t.about}</h2>
          <input type="hidden" name="uiLang" value={lang} />

          <Field id="title" label={t.name} error={errors.title}>
            <input
              id="title"
              name="title"
              defaultValue={v("title")}
              maxLength={LIMITS.title.max}
              placeholder={t.namePlaceholder}
              className="input"
              aria-invalid={!!errors.title}
              aria-describedby={errors.title ? "title-error" : undefined}
            />
          </Field>

          <Field id="summary" label={t.summary} hint={t.summaryHint} error={errors.summary}>
            <textarea
              id="summary"
              name="summary"
              rows={2}
              defaultValue={v("summary")}
              maxLength={LIMITS.summary.max}
              className="input"
              aria-invalid={!!errors.summary}
              aria-describedby={errors.summary ? "summary-error" : "summary-hint"}
            />
          </Field>

          <ChoiceGroup legend={t.medium} error={errors.medium} id="medium">
            {MEDIA.map((m) => {
              const Icon = MEDIUM_ICONS[m.id];
              return (
                <label key={m.id} className="choice">
                  <input type="radio" name="medium" value={m.id} defaultChecked={v("medium") === m.id} className="sr-only" />
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {dict.media[m.id].name}
                </label>
              );
            })}
          </ChoiceGroup>

          <ChoiceGroup legend={t.settings} hint={t.settingsHint} error={errors.settings} id="settings">
            {SETTINGS.map((s) => (
              <label key={s.id} className="choice">
                <input type="checkbox" name="settings" value={s.id} defaultChecked={settings.includes(s.id)} className="sr-only" />
                {dict.settings[s.id]}
              </label>
            ))}
          </ChoiceGroup>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field id="cost" label={t.cost} hint={t.costHint} error={errors.cost}>
              <input
                id="cost"
                name="cost"
                inputMode="decimal"
                defaultValue={v("cost")}
                placeholder={t.costPlaceholder}
                className="input"
                aria-invalid={!!errors.cost}
                aria-describedby={errors.cost ? "cost-error" : "cost-hint"}
              />
            </Field>
            <Field id="lang" label={t.lang} error={errors.lang}>
              <select id="lang" name="lang" defaultValue={v("lang") || lang} className="input">
                {LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {t.languages[l.id]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </fieldset>

        {/* The six sections */}
        {SECTIONS.map((s, i) => {
          const Icon = SECTION_ICONS[s.type];
          const required = REQUIRED_SECTIONS.includes(s.type);
          const isSafety = s.type === "limitations_safety";
          return (
            <fieldset key={s.type} id={`section-${s.type}`} className="card scroll-mt-24 p-6 sm:p-8">
              <legend className="sr-only">{dict.sections[s.type].title}</legend>
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`grid h-10 w-10 place-items-center rounded-xl ${isSafety ? "bg-safety-tint text-safety" : "bg-mint text-leaf"}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="text-xl font-bold">
                  <span className="text-ink-soft">{i + 1}.</span> {dict.sections[s.type].title}
                </h2>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${required ? "bg-forest text-white" : "bg-mint text-forest"}`}>
                  {required ? t.required : t.optional}
                </span>
              </div>
              <p id={`${s.type}-hint`} className="mt-3 max-w-[65ch] text-ink-soft">
                {t.guidance[s.type]}
              </p>
              <textarea
                id={s.type}
                name={s.type}
                rows={6}
                defaultValue={v(s.type)}
                maxLength={LIMITS.section}
                aria-label={dict.sections[s.type].title}
                aria-invalid={!!errors[s.type]}
                aria-describedby={errors[s.type] ? `${s.type}-error ${s.type}-hint` : `${s.type}-hint`}
                className="input mt-4"
              />
              {errors[s.type] && <FieldError id={`${s.type}-error`}>{errors[s.type]}</FieldError>}
            </fieldset>
          );
        })}

        {/* Files */}
        <fieldset className="card p-6 sm:p-8" aria-describedby="files-hint">
          <legend className="sr-only">{t.filesTitle}</legend>
          <div className="flex flex-wrap items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-mint text-leaf">
              <Paperclip className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="text-xl font-bold">{t.filesTitle}</h2>
            <span className="rounded-full bg-mint px-2.5 py-0.5 text-xs font-semibold text-forest">{t.optional}</span>
          </div>
          <p id="files-hint" className="mt-3 max-w-[65ch] text-ink-soft">
            {t.filesHint(FILE_LIMITS.count, formatBytes(FILE_LIMITS.bytes))}
          </p>
          {files.length > 0 && (
            <ul className="mt-4 space-y-2">
              {files.map((f) => (
                <li key={f.key} className="flex items-center justify-between gap-3 rounded-xl border border-rule bg-bg px-4 py-2.5 text-[15px]">
                  <span className="min-w-0 truncate">
                    {f.file.name} <span className="text-sm text-ink-soft">· {formatBytes(f.file.size)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setFiles(files.filter((x) => x.key !== f.key))}
                    disabled={uploading}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-sm text-ink-soft hover:bg-mint hover:text-[#b4432f]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    {t.filesRemove}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {files.length < FILE_LIMITS.count && (
            <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2.5 font-semibold text-forest ring-1 ring-rule hover:bg-mint focus-within:outline focus-within:outline-2 focus-within:outline-leaf">
              <Paperclip className="h-4 w-4" aria-hidden="true" />
              {t.filesChoose}
              <input
                type="file"
                multiple
                accept={FILE_ACCEPT}
                className="sr-only"
                onChange={(e) => {
                  pickFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          )}
          {(fileError || errors.files) && <FieldError id="files-error">{fileError || errors.files}</FieldError>}
        </fieldset>

        {/* Contact and consent */}
        <fieldset className="card space-y-5 p-6 sm:p-8">
          <legend className="sr-only">{t.beforeSend}</legend>
          <h2 className="text-2xl font-bold">{t.beforeSend}</h2>
          <Field
            id="contact"
            label={t.contact}
            hint={t.contactHint}
            error={errors.contact}
          >
            <input
              id="contact"
              name="contact"
              defaultValue={v("contact")}
              maxLength={LIMITS.contact}
              autoComplete="email"
              className="input"
              aria-describedby={errors.contact ? "contact-error" : "contact-hint"}
            />
          </Field>

          {/* Honeypot for bots: hidden from people and screen readers */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label>
              Website
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>

          <div>
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                name="consent"
                className="mt-1 h-5 w-5 shrink-0 accent-[var(--leaf)]"
                aria-invalid={!!errors.consent}
                aria-describedby={errors.consent ? "consent-error" : undefined}
              />
              <span>{t.consent}</span>
            </label>
            {errors.consent && <FieldError id="consent-error">{errors.consent}</FieldError>}
          </div>

          <button
            type="submit"
            disabled={pending || uploading}
            className="inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 font-semibold text-white hover:bg-forest-2 disabled:opacity-60"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {uploading ? t.filesUploading : pending ? t.sending : t.send}
          </button>
        </fieldset>
      </form>

      {/* Progress sidebar */}
      <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
        <div className="card p-6">
          <h2 className="text-lg font-bold">{t.yourSections}</h2>
          <p className="mt-1 text-sm text-ink-soft">
            {t.writtenOf(filled.size, SECTIONS.length)}
          </p>
          <ul className="mt-4 space-y-2">
            {SECTIONS.map((s) => {
              const done = filled.has(s.type);
              return (
                <li key={s.type}>
                  <a href={`#section-${s.type}`} className="flex items-center gap-2.5 text-[15px] hover:underline">
                    {done ? (
                      <CheckCircle2 className="h-5 w-5 text-leaf" aria-label={dict.blueprint.written} />
                    ) : (
                      <CircleDashed className="h-5 w-5 text-ink-soft/60" aria-label={dict.blueprint.notWritten} />
                    )}
                    <span className={done ? "" : "text-ink-soft"}>{dict.sections[s.type].title}</span>
                    {REQUIRED_SECTIONS.includes(s.type) && <span className="text-xs text-ink-soft">{t.requiredTag}</span>}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="card p-6">
          <h2 className="text-lg font-bold">{t.nextTitle}</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px] text-ink-soft">
            {t.next.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-ink-soft">
            {t.files}
          </p>
        </div>
      </aside>
    </div>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="mt-0.5 text-sm text-ink-soft">
          {hint}
        </p>
      )}
      <div className="mt-2">{children}</div>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}

function ChoiceGroup({
  id,
  legend,
  hint,
  error,
  children,
}: {
  id: string;
  legend: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}>
      <legend className="font-semibold">{legend}</legend>
      {hint && (
        <p id={`${id}-hint`} className="mt-0.5 text-sm text-ink-soft">
          {hint}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </fieldset>
  );
}

function FieldError({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <p id={id} className="mt-2 text-sm font-medium text-[#b4432f]">
      {children}
    </p>
  );
}
