"use client";

import { startTransition, useActionState } from "react";
import { CheckCircle2, Send, ThumbsDown, ThumbsUp } from "lucide-react";
import { sendFeedback } from "@/app/[lang]/blueprints/[slug]/actions";
import { FEEDBACK_LIMITS } from "@/lib/feedback";
import { getDictionary, type Locale } from "@/lib/i18n";

/** End of a blueprint page: "Was this useful?" Yes / No and an optional comment, sent anonymously. */
export function FeedbackBox({ lang, slug }: { lang: Locale; slug: string }) {
  const t = getDictionary(lang).feedback;
  const [state, action, pending] = useActionState(sendFeedback, { status: "idle" });

  return (
    <section aria-labelledby="feedback-title" className="mt-14 rounded-[1.25rem] bg-bg p-6 sm:p-8">
      <h2 id="feedback-title" className="display text-2xl font-bold">
        {t.title}
      </h2>
      {state.status === "sent" ? (
        <p role="status" className="mt-4 flex items-center gap-2 font-medium text-leaf">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          {t.thanks}
        </p>
      ) : (
        <form
          // Not action={action}: React would reset the form after an error and lose the answer and comment
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(() => action(fd));
          }}
          className="mt-4"
        >
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="slug" value={slug} />
          <div className="hidden" aria-hidden="true">
            <label>
              Website <input type="text" name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <fieldset>
            <legend className="sr-only">{t.title}</legend>
            <div className="flex flex-wrap gap-3">
              <label className="choice min-h-11 px-5">
                <input type="radio" name="useful" value="yes" required className="sr-only" />
                <ThumbsUp className="h-4 w-4" aria-hidden="true" />
                {t.yes}
              </label>
              <label className="choice min-h-11 px-5">
                <input type="radio" name="useful" value="no" className="sr-only" />
                <ThumbsDown className="h-4 w-4" aria-hidden="true" />
                {t.no}
              </label>
            </div>
          </fieldset>
          <label htmlFor="feedback-comment" className="mt-5 block text-sm font-semibold">
            {t.commentLabel}
          </label>
          <textarea
            id="feedback-comment"
            name="comment"
            rows={3}
            maxLength={FEEDBACK_LIMITS.comment}
            placeholder={t.commentPlaceholder}
            className="input mt-1.5 bg-white"
          />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-soft">{t.privacy}</p>
            <button
              type="submit"
              disabled={pending}
              className="inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 font-semibold text-white hover:bg-forest-2 disabled:opacity-60"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {pending ? t.sending : t.send}
            </button>
          </div>
          {state.status === "error" && (
            <p role="alert" className="mt-3 text-sm font-medium text-[#b4432f]">
              {state.message}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
