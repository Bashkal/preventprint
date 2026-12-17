"use client";

import { startTransition, useActionState, useState } from "react";
import { CheckCircle2, Languages, Save } from "lucide-react";
import {
  fillMissingTranslations,
  createBlueprint,
  saveDetails,
  saveMember,
  saveReview,
  saveSection,
  saveSteps,
  type FormState,
} from "@/app/[lang]/team/actions";
import { MEDIA, SECTIONS, SETTINGS, type Medium, type SectionType, type Setting, type Status } from "@/lib/blueprints";
import { getDictionary, type Locale } from "@/lib/i18n";

function Feedback({ state, dirty, unsaved }: { state: FormState; dirty: boolean; unsaved: string }) {
  if (state.error) {
    return (
      <p role="alert" className="text-sm font-medium text-[#b4432f]">
        {state.error}
      </p>
    );
  }
  if (dirty) return <p className="text-sm text-ink-soft">{unsaved}</p>;
  if (state.ok && state.warning) {
    return (
      <p role="status" className="text-sm font-medium text-[#9a5b00]">
        {state.warning}
      </p>
    );
  }
  if (state.ok) {
    return (
      <p role="status" className="inline-flex items-center gap-1.5 text-sm font-medium text-leaf">
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        {state.message}
      </p>
    );
  }
  return null;
}

function SaveButton({ pending, label, pendingLabel }: { pending: boolean; label: string; pendingLabel: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 font-semibold text-white hover:bg-forest-2 disabled:opacity-60"
    >
      <Save className="h-4 w-4" aria-hidden="true" />
      {pending ? pendingLabel : label}
    </button>
  );
}

/** Submit without React's automatic form reset, so the text stays as typed */
function submitKeeping(action: (fd: FormData) => void, setDirty: (v: boolean) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setDirty(false);
    startTransition(() => action(fd));
  };
}

/** One section, English and Turkish, saved on its own. */
export function SectionEditor({
  lang,
  blueprintId,
  slug,
  sectionType,
  en,
  tr,
  trMachine,
}: {
  lang: Locale;
  blueprintId: string;
  slug: string;
  sectionType: SectionType;
  en: string;
  /** Hand-written Turkish, never overwritten by machine translation */
  tr: string;
  /** Current machine translation, shown as a preview when there is no hand-written Turkish */
  trMachine?: string | null;
}) {
  const dict = getDictionary(lang);
  const t = dict.editor;
  const [state, action, pending] = useActionState(saveSection, {});
  const [dirty, setDirty] = useState(false);
  const [trManual, setTrManual] = useState(Boolean(tr));
  const [trStart, setTrStart] = useState(tr);

  return (
    <form onSubmit={submitKeeping(action, setDirty)} onInput={() => setDirty(true)} className="mt-4 space-y-4">
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="blueprintId" value={blueprintId} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="sectionType" value={sectionType} />
      <p id={`${sectionType}-guide`} className="max-w-[65ch] text-sm text-ink-soft">
        {dict.form.guidance[sectionType]}
        {t.guideSuffix}
      </p>
      <div>
        <label htmlFor={`${sectionType}-en`} className="block text-sm font-semibold">
          {t.english}
        </label>
        <textarea
          id={`${sectionType}-en`}
          name="en"
          rows={8}
          defaultValue={en}
          aria-describedby={`${sectionType}-guide`}
          className="input mt-1.5"
        />
      </div>
      {trManual ? (
        <div>
          <label htmlFor={`${sectionType}-tr`} className="block text-sm font-semibold">
            {t.turkish} <span className="font-normal text-ink-soft">{t.byHand}</span>
          </label>
          <textarea
            key={trStart}
            id={`${sectionType}-tr`}
            name="tr"
            rows={6}
            defaultValue={trStart}
            aria-describedby={`${sectionType}-tr-help`}
            className="input mt-1.5"
          />
          <p id={`${sectionType}-tr-help`} className="mt-1 text-sm text-ink-soft">
            {t.byHandHelp}
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-rule bg-bg p-4">
          <input type="hidden" name="tr" value="" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">
              {t.turkish} <span className="font-normal text-ink-soft">{t.machine}</span>
            </p>
            <button
              type="button"
              onClick={() => {
                setTrStart(trMachine ?? "");
                setTrManual(true);
              }}
              className="text-sm font-semibold text-leaf hover:underline"
            >
              {trMachine ? t.editTr : t.writeTr}
            </button>
          </div>
          {trMachine ? (
            <p lang="tr" className="mt-2 max-h-48 overflow-y-auto whitespace-pre-line text-[15px] text-ink-soft">
              {trMachine}
            </p>
          ) : (
            <p className="mt-2 text-sm text-ink-soft">{t.autoTr}</p>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <SaveButton pending={pending} label={t.saveSection} pendingLabel={t.saving} />
        <Feedback state={state} dirty={dirty} unsaved={t.unsaved} />
      </div>
    </form>
  );
}

export type DetailsValues = {
  id: string;
  slug: string;
  titleEn: string;
  titleTr: string;
  /** Machine-translated title, shown as a hint when there is no hand-written one */
  titleTrMachine?: string;
  summaryEn: string;
  medium: Medium;
  settings: Setting[];
  cost: string;
  due: string;
  status: Status;
  highlights: string[];
  sectionsDone: number;
};

/** Admin only: title, summary, filters, cost, date, status. */
export function DetailsForm({ lang, v }: { lang: Locale; v: DetailsValues }) {
  const dict = getDictionary(lang);
  const t = dict.editor;
  const [state, action, pending] = useActionState(saveDetails, {});
  const [dirty, setDirty] = useState(false);
  return (
    <form onSubmit={submitKeeping(action, setDirty)} onInput={() => setDirty(true)} className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="blueprintId" value={v.id} />
      <input type="hidden" name="slug" value={v.slug} />
      <Text label={t.titleEn} name="title_en" defaultValue={v.titleEn} />
      <Text
        label={t.titleTr}
        name="title_tr"
        defaultValue={v.titleTr}
        placeholder={v.titleTrMachine ? t.titleTrMachine(v.titleTrMachine) : t.titleTrEmpty}
      />
      <div className="sm:col-span-2">
        <label htmlFor="summary_en" className="block text-sm font-semibold">
          {t.summaryField}
        </label>
        <textarea id="summary_en" name="summary_en" rows={2} defaultValue={v.summaryEn} className="input mt-1.5" />
      </div>
      <div>
        <label htmlFor="medium" className="block text-sm font-semibold">
          {t.medium}
        </label>
        <select id="medium" name="medium" defaultValue={v.medium} className="input mt-1.5">
          {MEDIA.map((m) => (
            <option key={m.id} value={m.id}>
              {dict.media[m.id].name}
            </option>
          ))}
        </select>
      </div>
      <fieldset>
        <legend className="text-sm font-semibold">{t.settings}</legend>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {SETTINGS.map((s) => (
            <label key={s.id} className="choice text-sm">
              <input type="checkbox" name="settings" value={s.id} defaultChecked={v.settings.includes(s.id)} className="sr-only" />
              {dict.settings[s.id]}
            </label>
          ))}
        </div>
      </fieldset>
      <Text label={t.cost} name="cost" defaultValue={v.cost} inputMode="decimal" />
      <Text label={t.due} name="due" type="date" defaultValue={v.due} />
      <div className="sm:col-span-2">
        <label htmlFor="highlights_en" className="block text-sm font-semibold">
          {t.highlights}
        </label>
        <p className="text-sm text-ink-soft">{t.highlightsHint}</p>
        <textarea
          id="highlights_en"
          name="highlights_en"
          rows={4}
          defaultValue={v.highlights.join("\n")}
          className="input mt-1.5"
        />
      </div>
      <div>
        <label htmlFor="status" className="block text-sm font-semibold">
          {t.status}
        </label>
        <select id="status" name="status" defaultValue={v.status} className="input mt-1.5">
          <option value="draft">{dict.team.status.draft}</option>
          <option value="in_review">{dict.team.status.in_review}</option>
          <option value="published" disabled={v.sectionsDone < 6}>
            {dict.team.status.published}
            {v.sectionsDone < 6 ? t.publishedNeeds(v.sectionsDone) : ""}
          </option>
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <SaveButton pending={pending} label={t.saveDetails} pendingLabel={t.saving} />
        <Feedback state={state} dirty={dirty} unsaved={t.unsaved} />
      </div>
    </form>
  );
}

/** Admin: numbered build steps shown at the top of the public page. */
export function StepsForm({
  lang,
  id,
  slug,
  en,
  tr,
  trMachine,
}: {
  lang: Locale;
  id: string;
  slug: string;
  /** Editor text (see parseSteps in lib/steps.ts) */
  en: string;
  /** Hand-written Turkish steps, never overwritten */
  tr: string;
  /** Current machine translation, shown as a preview */
  trMachine: string;
}) {
  const t = getDictionary(lang).editor;
  const [state, action, pending] = useActionState(saveSteps, {});
  const [dirty, setDirty] = useState(false);
  return (
    <form onSubmit={submitKeeping(action, setDirty)} onInput={() => setDirty(true)} className="mt-5 space-y-4">
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="blueprintId" value={id} />
      <input type="hidden" name="slug" value={slug} />
      <p id="steps-hint" className="max-w-[65ch] text-sm text-ink-soft">
        {t.stepsHint}
      </p>
      <div>
        <label htmlFor="steps_en" className="block text-sm font-semibold">
          {t.english}
        </label>
        <textarea
          id="steps_en"
          name="steps_en"
          rows={12}
          defaultValue={en}
          placeholder={t.stepsPlaceholder}
          aria-describedby="steps-hint"
          className="input mt-1.5 font-mono text-sm"
        />
      </div>
      <div>
        <label htmlFor="steps_tr" className="block text-sm font-semibold">
          {t.turkish} <span className="font-normal text-ink-soft">{t.stepsTrOptional}</span>
        </label>
        <textarea id="steps_tr" name="steps_tr" rows={6} defaultValue={tr} aria-describedby="steps-tr-help" className="input mt-1.5 font-mono text-sm" />
        <p id="steps-tr-help" className="mt-1 text-sm text-ink-soft">
          {t.stepsTrHelp}
        </p>
        {!tr && trMachine && (
          <details className="mt-2 rounded-xl border border-dashed border-rule bg-bg p-4">
            <summary className="cursor-pointer text-sm font-semibold">{t.stepsMachinePreview}</summary>
            <p lang="tr" className="mt-2 max-h-64 overflow-y-auto whitespace-pre-line font-mono text-sm text-ink-soft">
              {trMachine}
            </p>
          </details>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <SaveButton pending={pending} label={t.saveSteps} pendingLabel={t.saving} />
        <Feedback state={state} dirty={dirty} unsaved={t.unsaved} />
      </div>
    </form>
  );
}

/** Admin: faculty review shown as a badge on the public page (target T6). */
export function ReviewForm({
  lang,
  id,
  slug,
  reviewedBy,
  reviewedOn,
}: {
  lang: Locale;
  id: string;
  slug: string;
  reviewedBy: string;
  reviewedOn: string;
}) {
  const t = getDictionary(lang).editor;
  const [state, action, pending] = useActionState(saveReview, {});
  const [dirty, setDirty] = useState(false);
  return (
    <form action={action} onInput={() => setDirty(true)} onSubmit={() => setDirty(false)} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="blueprintId" value={id} />
      <input type="hidden" name="slug" value={slug} />
      <Text label={t.reviewedBy} name="reviewed_by" defaultValue={reviewedBy} maxLength={160} placeholder={t.reviewedByPlaceholder} />
      <Text label={t.reviewedOn} name="reviewed_on" type="date" defaultValue={reviewedOn} />
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <SaveButton pending={pending} label={t.save} pendingLabel={t.saving} />
        <Feedback state={state} dirty={dirty} unsaved={t.unsaved} />
      </div>
    </form>
  );
}

export function NewBlueprintForm({ lang }: { lang: Locale }) {
  const dict = getDictionary(lang);
  const t = dict.team;
  const [state, action, pending] = useActionState(createBlueprint, {});
  return (
    <form action={action} className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_12rem_auto] sm:items-end">
      <input type="hidden" name="lang" value={lang} />
      <Text label={t.newTitleLabel} name="title" placeholder={t.newTitlePlaceholder} />
      <div>
        <label htmlFor="new-medium" className="block text-sm font-semibold">
          {t.medium}
        </label>
        <select id="new-medium" name="medium" defaultValue="" className="input mt-1.5">
          <option value="" disabled>
            {t.choose}
          </option>
          {MEDIA.map((m) => (
            <option key={m.id} value={m.id}>
              {dict.media[m.id].name}
            </option>
          ))}
        </select>
      </div>
      <SaveButton pending={pending} label={t.createDraft} pendingLabel={dict.editor.saving} />
      {state.error && (
        <p role="alert" className="text-sm font-medium text-[#b4432f] sm:col-span-3">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function MemberForm({
  lang,
  userId,
  displayName,
  sections,
  isAdmin,
  approved,
}: {
  lang: Locale;
  userId: string;
  displayName: string;
  sections: SectionType[];
  isAdmin: boolean;
  approved: boolean;
}) {
  const dict = getDictionary(lang);
  const t = dict.members;
  const [state, action, pending] = useActionState(saveMember, {});
  const [dirty, setDirty] = useState(false);
  return (
    <form onSubmit={submitKeeping(action, setDirty)} onInput={() => setDirty(true)} className="space-y-4">
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="userId" value={userId} />
      <Text label={t.nameLabel} name="displayName" defaultValue={displayName} id={`name-${userId}`} />
      <fieldset>
        <legend className="text-sm font-semibold">{t.sectionsLabel}</legend>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {SECTIONS.map((s) => (
            <label key={s.type} className="choice text-sm">
              <input type="checkbox" name="sections" value={s.type} defaultChecked={sections.includes(s.type)} className="sr-only" />
              {dict.sections[s.type].title}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center gap-2.5 text-sm">
        <input type="checkbox" name="isAdmin" defaultChecked={isAdmin} className="h-4 w-4 accent-[var(--leaf)]" />
        {t.adminLabel}
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <SaveButton pending={pending} label={approved ? dict.editor.save : t.approve} pendingLabel={dict.editor.saving} />
        <Feedback state={state} dirty={dirty} unsaved={dict.editor.unsaved} />
      </div>
    </form>
  );
}

function Text({
  label,
  name,
  id,
  ...rest
}: { label: string; name: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const inputId = id ?? name;
  return (
    <div>
      <label htmlFor={inputId} className="block text-sm font-semibold">
        {label}
      </label>
      <input id={inputId} name={name} className="input mt-1.5" {...rest} />
    </div>
  );
}

/** Admin: translate everything that has no Turkish (or English) version yet. */
export function FillTranslationsButton({ lang }: { lang: Locale }) {
  const t = getDictionary(lang).team;
  const [state, action, pending] = useActionState<FormState>(() => fillMissingTranslations(lang), {});
  return (
    <form action={action} className="flex flex-wrap items-center gap-4">
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-semibold text-forest ring-1 ring-rule hover:bg-mint disabled:opacity-60"
      >
        <Languages className="h-4 w-4" aria-hidden="true" />
        {pending ? t.filling : t.fill}
      </button>
      <Feedback state={state} dirty={false} unsaved="" />
    </form>
  );
}
