import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MessageSquareText, ThumbsDown, ThumbsUp } from "lucide-react";
import { createServerSupabase } from "@/lib/supabase/server";
import { requireViewer } from "@/lib/team";
import { formatDateTime, getDictionary, hasLocale, href } from "@/lib/i18n";
import { DeleteFeedback } from "@/components/team/DangerButtons";

type Row = { id: string; blueprint_id: string; useful: boolean; comment: string | null; lang: string; created_at: string };
type Bp = { id: string; slug: string; title: Record<string, string>; original_lang: string };

export default function FeedbackPage({ params, searchParams }: PageProps<"/[lang]/team/feedback">) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Suspense fallback={<p className="text-ink-soft">…</p>}>
        <FeedbackInbox params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function FeedbackInbox({ params, searchParams }: PageProps<"/[lang]/team/feedback">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = getDictionary(lang);
  const t = dict.feedbackInbox;
  const viewer = await requireViewer(lang, "/team/feedback");
  if (!viewer.member) return <p className="text-ink-soft">{dict.editor.waiting}</p>;

  const sp = await searchParams;
  const only = typeof sp.bp === "string" ? sp.bp : "";

  const supabase = await createServerSupabase();
  const [{ data: rows, error }, { data: bps }] = await Promise.all([
    supabase
      .from("feedback")
      .select("id, blueprint_id, useful, comment, lang, created_at")
      .order("created_at", { ascending: false })
      .limit(1000)
      .returns<Row[]>(),
    supabase.from("blueprints").select("id, slug, title, original_lang").order("due", { ascending: true, nullsFirst: false }).returns<Bp[]>(),
  ]);
  const titleOf = (b: Bp) => b.title?.[lang] || b.title?.[b.original_lang] || b.slug;
  const all = rows ?? [];
  const chosen = (bps ?? []).find((b) => b.slug === only);
  const shown = chosen ? all.filter((r) => r.blueprint_id === chosen.id) : all;
  const bpOf = new Map((bps ?? []).map((b) => [b.id, b]));

  return (
    <>
      <h1 className="display flex items-center gap-3 text-3xl font-bold sm:text-4xl">
        <MessageSquareText className="h-8 w-8 text-leaf" aria-hidden="true" />
        {t.title}
      </h1>
      <p className="mt-2 max-w-[65ch] text-ink-soft">{t.intro}</p>

      {error && (
        <p className="mt-6 font-medium text-[#b4432f]">
          {error.message.includes("feedback") ? t.noTable : error.message}
        </p>
      )}

      {/* Yes / No per blueprint; a row is also the filter link */}
      <div className="card mt-6 overflow-x-auto">
        <table className="w-full min-w-[28rem] text-left text-[15px]">
          <thead className="border-b border-rule font-mono text-xs uppercase tracking-wider text-ink-soft">
            <tr>
              <th scope="col" className="px-5 py-3 font-semibold">{t.blueprint}</th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">{t.yes}</th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">{t.no}</th>
              <th scope="col" className="px-5 py-3 text-right font-semibold">{t.comments}</th>
            </tr>
          </thead>
          <tbody>
            {(bps ?? []).map((b) => {
              const mine = all.filter((r) => r.blueprint_id === b.id);
              return (
                <tr key={b.id} className={`border-b border-rule last:border-0 ${chosen?.id === b.id ? "bg-mint" : ""}`}>
                  <td className="px-5 py-3">
                    <Link href={`${href(lang, "/team/feedback")}?bp=${b.slug}`} className="font-semibold text-leaf hover:underline">
                      {titleOf(b)}
                    </Link>
                  </td>
                  <td className="px-3 py-3 text-right font-mono">{mine.filter((r) => r.useful).length}</td>
                  <td className="px-3 py-3 text-right font-mono">{mine.filter((r) => !r.useful).length}</td>
                  <td className="px-5 py-3 text-right font-mono">{mine.filter((r) => r.comment).length}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-8 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-xl font-bold">{chosen ? titleOf(chosen) : t.allEntries}</h2>
        {chosen && (
          <Link href={href(lang, "/team/feedback")} className="text-sm font-semibold text-leaf hover:underline">
            {t.showAll}
          </Link>
        )}
      </div>
      {shown.length === 0 && !error && <p className="mt-4 text-ink-soft">{t.empty}</p>}
      <ul className="mt-4 space-y-3">
        {shown.map((r) => {
          const b = bpOf.get(r.blueprint_id);
          return (
            <li key={r.id} className="card flex flex-wrap items-start gap-4 p-5">
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${r.useful ? "bg-mint text-leaf" : "bg-safety-tint text-[#7a4a00]"}`}
                aria-label={r.useful ? t.yes : t.no}
                role="img"
              >
                {r.useful ? <ThumbsUp className="h-4 w-4" aria-hidden="true" /> : <ThumbsDown className="h-4 w-4" aria-hidden="true" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-ink-soft">
                  {b ? titleOf(b) : "–"} · {formatDateTime(r.created_at, lang)} · {r.lang.toUpperCase()}
                </p>
                {r.comment ? (
                  <p lang={r.lang} className="mt-1 whitespace-pre-line">
                    {r.comment}
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-ink-soft">{t.noComment}</p>
                )}
              </div>
              {viewer.member?.is_admin && <DeleteFeedback lang={lang} id={r.id} />}
            </li>
          );
        })}
      </ul>
    </>
  );
}
