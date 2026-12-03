"use client";

import { startTransition, useActionState, useState } from "react";
import { CheckCircle2, Languages, Save } from "lucide-react";
import {
  fillMissingTranslations,
  createBlueprint,
  saveDetails,
  saveMember,
  saveSection,
  type FormState,
} from "@/app/team/actions";
import { MEDIA, SECTIONS, SETTINGS, type Medium, type SectionType, type Setting, type Status } from "@/lib/blueprints";
import { SECTION_GUIDANCE } from "@/lib/submission";

function Feedback({ state, dirty }: { state: FormState; dirty: boolean }) {
  if (state.error) {
    return (
      <p role="alert" className="text-sm font-medium text-[#b4432f]">
        {state.error}
      </p>
    );
  }
  if (dirty) return <p className="text-sm text-ink-soft">Unsaved changes</p>;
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

function SaveButton({ pending, label = "Save" }: { pending: boolean; label?: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 font-semibold text-white hover:bg-forest-2 disabled:opacity-60"
    >
      <Save className="h-4 w-4" aria-hidden="true" />
      {pending ? "Saving…" : label}
    </button>
  );
}

/** One section, English and Turkish, saved on its own. */
export function SectionEditor({
  blueprintId,
  slug,
  sectionType,
  en,
  tr,
  trMachine,
}: {
  blueprintId: string;
  slug: string;
  sectionType: SectionType;
  en: string;
  /** Hand-written Turkish, never overwritten by machine translation */
  tr: string;
  /** Current machine translation, shown as a preview when there is no hand-written Turkish */
  trMachine?: string | null;
}) {
  const [state, action, pending] = useActionState(saveSection, {});
  const [dirty, setDirty] = useState(false);
  const [trManual, setTrManual] = useState(Boolean(tr));
  const [trStart, setTrStart] = useState(tr);

  return (
    <form
      onSubmit={(e) => {
        // Submit without React's automatic form reset, so the text stays as typed
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setDirty(false);
        startTransition(() => action(fd));
      }}
      onInput={() => setDirty(true)}
      className="mt-4 space-y-4"
    >
      <input type="hidden" name="blueprintId" value={blueprintId} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="sectionType" value={sectionType} />
      <p id={`${sectionType}-guide`} className="max-w-[65ch] text-sm text-ink-soft">
        {SECTION_GUIDANCE[sectionType]} Leave a blank line between paragraphs.
      </p>
      <div>
        <label htmlFor={`${sectionType}-en`} className="block text-sm font-semibold">
          English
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
            Türkçe <span className="font-normal text-ink-soft">(written by hand)</span>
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
            Machine translation will never overwrite this text. Empty the box and save to go back to machine translation.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-rule bg-bg p-4">
          <input type="hidden" name="tr" value="" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">
              Türkçe <span className="font-normal text-ink-soft">(machine translation)</span>
            </p>
            <button
              type="button"
              onClick={() => {
                setTrStart(trMachine ?? "");
                setTrManual(true);
              }}
              className="text-sm font-semibold text-leaf hover:underline"
            >
              {trMachine ? "Edit Turkish" : "Write Turkish yourself"}
            </button>
          </div>
          {trMachine ? (
            <p className="mt-2 max-h-48 overflow-y-auto whitespace-pre-line text-[15px] text-ink-soft">{trMachine}</p>
          ) : (
            <p className="mt-2 text-sm text-ink-soft">Translated automatically from the English when you save.</p>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <SaveButton pending={pending} label="Save section" />
        <Feedback state={state} dirty={dirty} />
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
export function DetailsForm({ v }: { v: DetailsValues }) {
  const [state, action, pending] = useActionState(saveDetails, {});
  const [dirty, setDirty] = useState(false);
  return (
    <form
      onSubmit={(e) => {
        // Submit without React's automatic form reset, so the text stays as typed
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setDirty(false);
        startTransition(() => action(fd));
      }}
      onInput={() => setDirty(true)}
      className="mt-5 grid gap-5 sm:grid-cols-2"
    >
      <input type="hidden" name="blueprintId" value={v.id} />
      <input type="hidden" name="slug" value={v.slug} />
      <Text label="Title (English)" name="title_en" defaultValue={v.titleEn} />
      <Text
        label="Title (Türkçe, optional)"
        name="title_tr"
        defaultValue={v.titleTr}
        placeholder={v.titleTrMachine ? `Machine: ${v.titleTrMachine}` : "Leave empty to translate automatically"}
      />
      <div className="sm:col-span-2">
        <label htmlFor="summary_en" className="block text-sm font-semibold">
          Summary
        </label>
        <textarea id="summary_en" name="summary_en" rows={2} defaultValue={v.summaryEn} className="input mt-1.5" />
      </div>
      <div>
        <label htmlFor="medium" className="block text-sm font-semibold">
          Medium
        </label>
        <select id="medium" name="medium" defaultValue={v.medium} className="input mt-1.5">
          {MEDIA.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </div>
      <fieldset>
        <legend className="text-sm font-semibold">Settings</legend>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {SETTINGS.map((s) => (
            <label key={s.id} className="choice text-sm">
              <input type="checkbox" name="settings" value={s.id} defaultChecked={v.settings.includes(s.id)} className="sr-only" />
              {s.name}
            </label>
          ))}
        </div>
      </fieldset>
      <Text label="Total cost in TL" name="cost" defaultValue={v.cost} inputMode="decimal" />
      <Text label="Target date" name="due" type="date" defaultValue={v.due} />
      <div className="sm:col-span-2">
        <label htmlFor="highlights_en" className="block text-sm font-semibold">
          Overview points
        </label>
        <p className="text-sm text-ink-soft">One per line. Shown in the Overview card; keep them factual.</p>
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
          Status
        </label>
        <select id="status" name="status" defaultValue={v.status} className="input mt-1.5">
          <option value="draft">Draft</option>
          <option value="in_review">In review</option>
          <option value="published" disabled={v.sectionsDone < 6}>
            Published{v.sectionsDone < 6 ? ` (needs 6 of 6 sections, now ${v.sectionsDone})` : ""}
          </option>
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <SaveButton pending={pending} label="Save details" />
        <Feedback state={state} dirty={dirty} />
      </div>
    </form>
  );
}

export function NewBlueprintForm() {
  const [state, action, pending] = useActionState(createBlueprint, {});
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
      <Text label="Title" name="title" placeholder="e.g. CO warning for coal-stove homes" />
      <div>
        <label htmlFor="new-medium" className="block text-sm font-semibold">
          Medium
        </label>
        <select id="new-medium" name="medium" defaultValue="" className="input mt-1.5">
          <option value="" disabled>
            Choose
          </option>
          {MEDIA.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </div>
      <SaveButton pending={pending} label="Create draft" />
      {state.error && (
        <p role="alert" className="text-sm font-medium text-[#b4432f] sm:col-span-3">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function MemberForm({
  userId,
  displayName,
  sections,
  isAdmin,
  approved,
}: {
  userId: string;
  displayName: string;
  sections: SectionType[];
  isAdmin: boolean;
  approved: boolean;
}) {
  const [state, action, pending] = useActionState(saveMember, {});
  const [dirty, setDirty] = useState(false);
  return (
    <form
      onSubmit={(e) => {
        // Submit without React's automatic form reset, so the text stays as typed
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setDirty(false);
        startTransition(() => action(fd));
      }}
      onInput={() => setDirty(true)}
      className="space-y-4"
    >
      <input type="hidden" name="userId" value={userId} />
      <Text label="Name shown to the team" name="displayName" defaultValue={displayName} id={`name-${userId}`} />
      <fieldset>
        <legend className="text-sm font-semibold">Sections they write</legend>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {SECTIONS.map((s) => (
            <label key={s.type} className="choice text-sm">
              <input type="checkbox" name="sections" value={s.type} defaultChecked={sections.includes(s.type)} className="sr-only" />
              {s.title}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center gap-2.5 text-sm">
        <input type="checkbox" name="isAdmin" defaultChecked={isAdmin} className="h-4 w-4 accent-[var(--leaf)]" />
        Admin: can edit every section, blueprint details and the team
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <SaveButton pending={pending} label={approved ? "Save" : "Approve"} />
        <Feedback state={state} dirty={dirty} />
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
export function FillTranslationsButton() {
  const [state, action, pending] = useActionState<FormState>(() => fillMissingTranslations(), {});
  return (
    <form action={action} className="flex flex-wrap items-center gap-4">
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-semibold text-forest ring-1 ring-rule hover:bg-mint disabled:opacity-60"
      >
        <Languages className="h-4 w-4" aria-hidden="true" />
        {pending ? "Translating…" : "Fill missing translations"}
      </button>
      <Feedback state={state} dirty={false} />
    </form>
  );
}
