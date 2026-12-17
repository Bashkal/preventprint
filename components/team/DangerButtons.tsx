"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Check, FilePlus2, RotateCcw, Trash2, X } from "lucide-react";
import { deleteBlueprint } from "@/app/[lang]/team/actions";
import { manageSubmission, type InboxState } from "@/app/[lang]/team/submissions/actions";
import { deleteFeedback, type FeedbackInboxState } from "@/app/[lang]/team/feedback/actions";
import { getDictionary, href, type Locale } from "@/lib/i18n";

const red = "rounded-full bg-[#b4432f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#9c3826] disabled:opacity-60";
const quiet = "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold ring-1 ring-rule hover:bg-mint disabled:opacity-60";

function ErrorLine({ error }: { error?: string }) {
  return error ? (
    <p role="alert" className="mt-2 text-sm font-medium text-[#b4432f]">
      {error}
    </p>
  ) : null;
}

/** Delete in two steps: the first click only asks. */
function ConfirmDelete({
  label,
  confirm,
  cancel,
  pending,
  pendingLabel,
}: {
  label: string;
  confirm: string;
  cancel: string;
  pending: boolean;
  pendingLabel: string;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className={`${quiet} text-[#b4432f]`}>
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        {label}
      </button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="submit" name="op" value="delete" disabled={pending} className={red}>
        {pending ? pendingLabel : confirm}
      </button>
      <button type="button" onClick={() => setAsking(false)} className="rounded-full px-3 py-2 text-sm text-ink-soft hover:bg-mint">
        {cancel}
      </button>
    </span>
  );
}

/** Accept / reject / reopen, make a draft blueprint, delete. Admins only. */
export function SubmissionActions({
  lang,
  id,
  status,
  blueprintSlug,
}: {
  lang: Locale;
  id: string;
  status: string;
  blueprintSlug: string | null;
}) {
  const t = getDictionary(lang).inbox;
  const [state, action, pending] = useActionState<InboxState, FormData>(manageSubmission, {});
  return (
    <form action={action} className="mt-5 border-t border-rule pt-5">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="lang" value={lang} />
      <div className="flex flex-wrap items-center gap-2">
        {blueprintSlug ? (
          <Link href={href(lang, `/team/blueprints/${blueprintSlug}`)} className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-sm font-semibold text-white hover:bg-forest-2">
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            {t.openBlueprint}
          </Link>
        ) : (
          <button type="submit" name="op" value="create" disabled={pending} className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-sm font-semibold text-white hover:bg-forest-2 disabled:opacity-60">
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            {t.createBlueprint}
          </button>
        )}
        {status !== "accepted" && (
          <button type="submit" name="op" value="accept" disabled={pending} className={`${quiet} text-forest`}>
            <Check className="h-4 w-4" aria-hidden="true" />
            {t.accept}
          </button>
        )}
        {status !== "rejected" && (
          <button type="submit" name="op" value="reject" disabled={pending} className={`${quiet} text-ink-soft`}>
            <X className="h-4 w-4" aria-hidden="true" />
            {t.reject}
          </button>
        )}
        {status !== "new" && (
          <button type="submit" name="op" value="reopen" disabled={pending} className={`${quiet} text-ink-soft`}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {t.reopen}
          </button>
        )}
        <span className="ml-auto">
          <ConfirmDelete label={t.delete} confirm={t.deleteConfirm} cancel={t.keep} pending={pending} pendingLabel={t.deleting} />
        </span>
      </div>
      {!blueprintSlug && <p className="mt-2 text-sm text-ink-soft">{t.createHelp}</p>}
      <ErrorLine error={state.error} />
    </form>
  );
}

/** Danger zone on the blueprint editor. Admins only. */
export function DeleteBlueprint({ lang, id }: { lang: Locale; id: string }) {
  const t = getDictionary(lang).editor;
  const [state, action, pending] = useActionState(deleteBlueprint, {});
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="lang" value={lang} />
      <ConfirmDelete label={t.deleteBlueprint} confirm={t.deleteConfirm} cancel={t.cancel} pending={pending} pendingLabel={t.deleting} />
      <ErrorLine error={state.error} />
    </form>
  );
}

/** Feedback inbox: delete one entry (spam, personal data). Admins only. */
export function DeleteFeedback({ lang, id }: { lang: Locale; id: string }) {
  const t = getDictionary(lang).feedbackInbox;
  const [state, action, pending] = useActionState<FeedbackInboxState, FormData>(deleteFeedback, {});
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="lang" value={lang} />
      <ConfirmDelete label={t.delete} confirm={t.deleteConfirm} cancel={t.keep} pending={pending} pendingLabel={t.deleting} />
      <ErrorLine error={state.error} />
    </form>
  );
}
