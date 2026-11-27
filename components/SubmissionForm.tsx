"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { CheckCircle2, CircleDashed, Send } from "lucide-react";
import { submitBlueprint } from "@/app/contribute/new/actions";
import { MEDIA, SECTIONS, SETTINGS, type SectionType } from "@/lib/blueprints";
import {
  INITIAL_STATE,
  LANGUAGES,
  LIMITS,
  REQUIRED_SECTIONS,
  SECTION_GUIDANCE,
  type SubmissionValues,
} from "@/lib/submission";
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

export function SubmissionForm() {
  const [state, formAction, pending] = useActionState(submitBlueprint, INITIAL_STATE);
  const [draft, setDraft] = useState<{ values: SubmissionValues; version: number } | null>(null);
  const [filled, setFilled] = useState<Set<SectionType>>(new Set());
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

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
        <h2 className="display mt-4 text-3xl font-bold">Sent for review</h2>
        <p className="mt-3 max-w-[60ch] text-ink-soft">
          Thank you. The team reads every blueprint, checks the health and safety sections, and may
          contact you with questions if you left a way to reach you. It appears on the site once all six
          sections are complete and reviewed.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/blueprints" className="rounded-full bg-forest px-5 py-2.5 font-semibold text-white hover:bg-forest-2">
            Browse blueprints
          </Link>
          <Link href="/contribute" className="rounded-full px-5 py-2.5 font-semibold text-forest ring-1 ring-rule hover:bg-mint">
            Back to the guide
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

  function onInput() {
    if (!formRef.current) return;
    const current = collect(formRef.current);
    writeDraft(current);
    setFilled(new Set(SECTIONS.filter((s) => String(current[s.type]).trim()).map((s) => s.type)));
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <form
        key={`${state.attempt}-${draft?.version ?? 0}`}
        ref={formRef}
        action={formAction}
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
          <legend className="sr-only">About the blueprint</legend>
          <h2 className="text-2xl font-bold">About the blueprint</h2>

          <Field id="title" label="Name" error={errors.title}>
            <input
              id="title"
              name="title"
              defaultValue={v("title")}
              maxLength={LIMITS.title.max}
              placeholder="e.g. Wood-dust hood for a small workshop"
              className="input"
              aria-invalid={!!errors.title}
              aria-describedby={errors.title ? "title-error" : undefined}
            />
          </Field>

          <Field id="summary" label="One-sentence summary" hint="What it does and for whom." error={errors.summary}>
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

          <ChoiceGroup legend="What does it protect against?" error={errors.medium} id="medium">
            {MEDIA.map((m) => {
              const Icon = MEDIUM_ICONS[m.id];
              return (
                <label key={m.id} className="choice">
                  <input type="radio" name="medium" value={m.id} defaultChecked={v("medium") === m.id} className="sr-only" />
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {m.name}
                </label>
              );
            })}
          </ChoiceGroup>

          <ChoiceGroup legend="Where is it used?" hint="Choose all that apply." error={errors.settings} id="settings">
            {SETTINGS.map((s) => (
              <label key={s.id} className="choice">
                <input type="checkbox" name="settings" value={s.id} defaultChecked={settings.includes(s.id)} className="sr-only" />
                {s.name}
              </label>
            ))}
          </ChoiceGroup>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="cost" label="Total cost in TL" hint="Optional. Leave empty if you have not priced it yet." error={errors.cost}>
              <input
                id="cost"
                name="cost"
                inputMode="decimal"
                defaultValue={v("cost")}
                placeholder="e.g. 750"
                className="input"
                aria-invalid={!!errors.cost}
                aria-describedby={errors.cost ? "cost-error" : "cost-hint"}
              />
            </Field>
            <Field id="lang" label="Language you are writing in" error={errors.lang}>
              <select id="lang" name="lang" defaultValue={v("lang") || "en"} className="input">
                {LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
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
              <legend className="sr-only">{s.title}</legend>
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`grid h-10 w-10 place-items-center rounded-xl ${isSafety ? "bg-safety-tint text-safety" : "bg-mint text-leaf"}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="text-xl font-bold">
                  <span className="text-ink-soft">{i + 1}.</span> {s.title}
                </h2>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${required ? "bg-forest text-white" : "bg-mint text-forest"}`}>
                  {required ? "Required" : "Optional"}
                </span>
              </div>
              <p id={`${s.type}-hint`} className="mt-3 max-w-[65ch] text-ink-soft">
                {SECTION_GUIDANCE[s.type]}
              </p>
              <textarea
                id={s.type}
                name={s.type}
                rows={6}
                defaultValue={v(s.type)}
                maxLength={LIMITS.section}
                aria-label={s.title}
                aria-invalid={!!errors[s.type]}
                aria-describedby={errors[s.type] ? `${s.type}-error ${s.type}-hint` : `${s.type}-hint`}
                className="input mt-4"
              />
              {errors[s.type] && <FieldError id={`${s.type}-error`}>{errors[s.type]}</FieldError>}
            </fieldset>
          );
        })}

        {/* Contact and consent */}
        <fieldset className="card space-y-5 p-6 sm:p-8">
          <legend className="sr-only">Contact and consent</legend>
          <h2 className="text-2xl font-bold">Before you send</h2>
          <Field
            id="contact"
            label="Your name or email"
            hint="Optional. Only the team sees it, to ask you questions about this blueprint. It is never published."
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
              <span>
                I agree that PreventPrint stores this text to review it and, once approved, publish it as an open
                blueprint. My name or email is not published.
              </span>
            </label>
            {errors.consent && <FieldError id="consent-error">{errors.consent}</FieldError>}
          </div>

          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 font-semibold text-white hover:bg-forest-2 disabled:opacity-60"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {pending ? "Sending…" : "Send for review"}
          </button>
        </fieldset>
      </form>

      {/* Progress sidebar */}
      <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
        <div className="card p-6">
          <h2 className="text-lg font-bold">Your sections</h2>
          <p className="mt-1 text-sm text-ink-soft">
            {filled.size} of {SECTIONS.length} written. Your text is saved in this browser as you type.
          </p>
          <ul className="mt-4 space-y-2">
            {SECTIONS.map((s) => {
              const done = filled.has(s.type);
              return (
                <li key={s.type}>
                  <a href={`#section-${s.type}`} className="flex items-center gap-2.5 text-[15px] hover:underline">
                    {done ? (
                      <CheckCircle2 className="h-5 w-5 text-leaf" aria-label="Written" />
                    ) : (
                      <CircleDashed className="h-5 w-5 text-ink-soft/60" aria-label="Not written yet" />
                    )}
                    <span className={done ? "" : "text-ink-soft"}>{s.title}</span>
                    {REQUIRED_SECTIONS.includes(s.type) && <span className="text-xs text-ink-soft">required</span>}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="card p-6">
          <h2 className="text-lg font-bold">What happens next</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px] text-ink-soft">
            <li>The team reads your blueprint.</li>
            <li>We may ask for changes or help complete missing sections.</li>
            <li>It is published once all six sections are written and reviewed.</li>
          </ol>
          <p className="mt-4 text-sm text-ink-soft">
            Drawings, photos or 3D files: mention them in a section and we will ask you for them.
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
