import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Download, FileText, Inbox } from "lucide-react";
import { SECTIONS, mediumName, settingName, formatCost, type Medium, type SectionType, type Setting } from "@/lib/blueprints";
import { SUBMISSION_BUCKET, type SubmissionFile } from "@/lib/submission";
import { formatBytes } from "@/lib/models/format";
import { createServerSupabase } from "@/lib/supabase/server";
import { requireViewer } from "@/lib/team";
import { formatDateTime, getDictionary, hasLocale, href } from "@/lib/i18n";
import { SubmissionActions } from "@/components/team/DangerButtons";

const TABS = ["new", "accepted", "rejected", "all"] as const;
type Tab = (typeof TABS)[number];

type Row = {
  id: string;
  title: string;
  medium: Medium | null;
  lang: string;
  status: "new" | "accepted" | "rejected";
  contact: string | null;
  created_at: string;
  files: SubmissionFile[];
  blueprint_id: string | null;
  content: {
    summary?: string;
    settings?: Setting[];
    cost_try?: number | null;
    sections?: Partial<Record<SectionType, string>>;
  };
};

export default function SubmissionsPage({ params, searchParams }: PageProps<"/[lang]/team/submissions">) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Suspense fallback={<p className="text-ink-soft">…</p>}>
        <Submissions params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Submissions({ params, searchParams }: PageProps<"/[lang]/team/submissions">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = getDictionary(lang);
  const t = dict.inbox;
  const viewer = await requireViewer(lang, "/team/submissions");

  if (!viewer.member) {
    return <p className="text-ink-soft">{dict.editor.waiting}</p>;
  }

  const sp = await searchParams;
  const tab: Tab = TABS.includes(sp.status as Tab) ? (sp.status as Tab) : "new";

  const supabase = await createServerSupabase();
  let query = supabase
    .from("submissions")
    .select("id, title, medium, lang, status, contact, created_at, files, blueprint_id, content")
    .order("created_at", { ascending: false })
    .limit(100);
  if (tab !== "all") query = query.eq("status", tab);
  const [{ data: rows, error }, { data: counts }] = await Promise.all([
    query.returns<Row[]>(),
    supabase.from("submissions").select("status").returns<{ status: string }[]>(),
  ]);

  // Slugs of blueprints made from submissions, for the "Open the blueprint" link
  const ids = (rows ?? []).map((r) => r.blueprint_id).filter((x): x is string => Boolean(x));
  const { data: made } = ids.length
    ? await supabase.from("blueprints").select("id, slug").in("id", ids).returns<{ id: string; slug: string }[]>()
    : { data: [] };
  const slugOf = new Map((made ?? []).map((b) => [b.id, b.slug]));

  // Private files: links that work for one hour and download the file
  const paths = (rows ?? []).flatMap((r) => (r.files ?? []).map((f) => f.path));
  const { data: signed } = paths.length
    ? await supabase.storage.from(SUBMISSION_BUCKET).createSignedUrls(paths, 3600, { download: true })
    : { data: [] };
  const urlOf = new Map((signed ?? []).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl]));

  const count = (s: Tab) => (s === "all" ? counts?.length ?? 0 : (counts ?? []).filter((c) => c.status === s).length);
  const isAdmin = viewer.member.is_admin;

  return (
    <>
      <h1 className="display flex items-center gap-3 text-3xl font-bold sm:text-4xl">
        <Inbox className="h-8 w-8 text-leaf" aria-hidden="true" />
        {t.title}
      </h1>
      <p className="mt-2 max-w-[65ch] text-ink-soft">{t.intro}</p>
      {!isAdmin && <p className="mt-2 text-sm text-ink-soft">{t.adminOnlyActions}</p>}

      <nav aria-label={t.title} className="mt-6 flex flex-wrap gap-2">
        {TABS.map((s) => (
          <Link
            key={s}
            href={`${href(lang, "/team/submissions")}${s === "new" ? "" : `?status=${s}`}`}
            aria-current={s === tab ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${s === tab ? "bg-forest text-white" : "text-forest ring-1 ring-rule hover:bg-mint"}`}
          >
            {t.tabs[s]} ({count(s)})
          </Link>
        ))}
      </nav>

      {error && <p className="mt-6 font-medium text-[#b4432f]">{error.message}</p>}
      {(rows ?? []).length === 0 && !error && <p className="mt-8 text-ink-soft">{t.empty}</p>}

      <ul className="mt-6 space-y-5">
        {(rows ?? []).map((r) => {
          const c = r.content ?? {};
          const written = SECTIONS.filter((s) => c.sections?.[s.type]?.trim());
          return (
            <li key={r.id} className="card p-6">
              <details>
                <summary className="flex cursor-pointer list-none flex-wrap items-start justify-between gap-3">
                  <span>
                    <span className="block text-lg font-semibold">{r.title}</span>
                    <span className="mt-1 block text-sm text-ink-soft">
                      {t.received(formatDateTime(r.created_at, lang))} · {r.medium ? mediumName(r.medium, lang) : "–"} ·{" "}
                      {t.sectionsWritten(written.length)}
                      {(r.files ?? []).length > 0 && ` · ${t.fileCount(r.files.length)}`}
                    </span>
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-sm font-semibold ${r.status === "new" ? "bg-safety-tint text-[#7a4a00]" : r.status === "accepted" ? "bg-mint text-forest" : "bg-bg text-ink-soft ring-1 ring-rule"}`}>
                    {t.status[r.status]}
                  </span>
                </summary>

                <dl className="mt-5 grid grid-cols-1 gap-x-6 gap-y-3 text-[15px] sm:grid-cols-2">
                  <Meta label={t.summary} wide>{c.summary || "–"}</Meta>
                  <Meta label={t.settings}>{(c.settings ?? []).map((s) => settingName(s, lang)).join(", ") || "–"}</Meta>
                  <Meta label={t.cost}>{c.cost_try != null ? formatCost(c.cost_try, lang) : "–"}</Meta>
                  <Meta label={t.language}>{dict.form.languages[r.lang as "en" | "tr" | "other"] ?? r.lang}</Meta>
                  <Meta label={t.contact}>{r.contact || t.noContact}</Meta>
                </dl>

                <div className="mt-6 space-y-4">
                  {SECTIONS.map((s) => {
                    const text = c.sections?.[s.type]?.trim();
                    return (
                      <section key={s.type}>
                        <h3 className="font-semibold">{dict.sections[s.type].title}</h3>
                        {text ? (
                          <p className="mt-1 whitespace-pre-wrap text-[15px] text-ink">{text}</p>
                        ) : (
                          <p className="mt-1 text-sm text-ink-soft">{t.notWritten}</p>
                        )}
                      </section>
                    );
                  })}
                </div>

                <div className="mt-6">
                  <h3 className="font-semibold">{t.files}</h3>
                  {(r.files ?? []).length === 0 ? (
                    <p className="mt-1 text-sm text-ink-soft">{t.noFiles}</p>
                  ) : (
                    <>
                      <p className="mt-1 text-sm text-ink-soft">{t.filesWarning}</p>
                      <ul className="mt-2 space-y-2">
                        {r.files.map((f) => {
                          const url = urlOf.get(f.path);
                          return (
                            <li key={f.path} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rule bg-bg px-4 py-2.5 text-[15px]">
                              <span className="inline-flex min-w-0 items-center gap-2">
                                <FileText className="h-4 w-4 shrink-0 text-leaf" aria-hidden="true" />
                                <span className="truncate">{f.name}</span>
                                <span className="text-sm text-ink-soft">{formatBytes(f.size)}</span>
                              </span>
                              {url ? (
                                <a href={url} className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline">
                                  <Download className="h-4 w-4" aria-hidden="true" />
                                  {t.download}
                                </a>
                              ) : (
                                <span className="text-sm text-ink-soft">{t.fileMissing}</span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </>
                  )}
                </div>
              </details>

              {isAdmin && (
                <SubmissionActions
                  lang={lang}
                  id={r.id}
                  status={r.status}
                  blueprintSlug={r.blueprint_id ? slugOf.get(r.blueprint_id) ?? null : null}
                />
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Meta({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <dt className="text-sm font-semibold text-ink-soft">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap">{children}</dd>
    </div>
  );
}
