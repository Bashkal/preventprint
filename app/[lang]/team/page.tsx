import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CheckCircle2, CircleDashed, Clock, Inbox, MessageSquareText, PencilLine, UserCheck } from "lucide-react";
import { SECTIONS, mediumName, type Medium, type SectionType, type Status } from "@/lib/blueprints";
import { createServerSupabase } from "@/lib/supabase/server";
import { requireViewer } from "@/lib/team";
import { getDictionary, hasLocale, href, type Locale } from "@/lib/i18n";
import { FillTranslationsButton, NewBlueprintForm } from "@/components/team/TeamForms";

export default async function TeamHome({ params }: PageProps<"/[lang]/team">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <Suspense fallback={<p className="text-ink-soft">{getDictionary(lang).team.loading}</p>}>
        <Dashboard lang={lang} />
      </Suspense>
    </div>
  );
}

async function Dashboard({ lang }: { lang: Locale }) {
  const dict = getDictionary(lang);
  const t = dict.team;
  const viewer = await requireViewer(lang, "/team");

  if (!viewer.member) {
    return (
      <div className="card max-w-2xl p-8">
        <Clock className="h-9 w-9 text-safety" aria-hidden="true" />
        <h1 className="display mt-4 text-3xl font-bold">{t.waitingTitle}</h1>
        <p className="mt-3 text-ink-soft">{t.waitingText(viewer.email)}</p>
      </div>
    );
  }

  const supabase = await createServerSupabase();
  const [{ data: blueprints }, { data: sections }, pending, { count: newSubmissions }, { count: feedbackCount }] = await Promise.all([
    supabase
      .from("blueprints")
      .select("id, slug, title, medium, status, sections_done, original_lang, due")
      .order("due", { ascending: true, nullsFirst: false }),
    supabase.from("blueprint_sections").select("blueprint_id, section_type, lang"),
    viewer.member.is_admin
      ? supabase.from("profiles").select("user_id", { count: "exact", head: true })
      : Promise.resolve({ count: null }),
    supabase.from("submissions").select("id", { count: "exact", head: true }).eq("status", "new"),
    // Missing before the 17 Dec migration: count stays null and the link is still shown
    supabase.from("feedback").select("id", { count: "exact", head: true }),
  ]);
  const { count: memberCount } = viewer.member.is_admin
    ? await supabase.from("team_members").select("user_id", { count: "exact", head: true })
    : { count: null };
  const waiting = pending.count !== null && memberCount !== null ? pending.count - memberCount : 0;

  const written = new Set((sections ?? []).map((s) => `${s.blueprint_id}:${s.section_type}:${s.lang}`));
  const mine: SectionType[] = viewer.member.is_admin ? SECTIONS.map((s) => s.type) : viewer.member.sections;

  return (
    <>
      <h1 className="display text-3xl font-bold sm:text-4xl">{t.hello(viewer.name)}</h1>
      <p className="mt-2 max-w-[65ch] text-ink-soft">
        {viewer.member.is_admin
          ? t.adminIntro
          : mine.length > 0
            ? t.youWrite(
                SECTIONS.filter((s) => mine.includes(s.type))
                  .map((s) => dict.sections[s.type].title)
                  .join(", "),
              )
            : t.noneAssigned}
      </p>

      {viewer.member.is_admin && waiting > 0 && (
        <Link
          href={href(lang, "/team/members")}
          className="mt-6 flex max-w-2xl items-center gap-3 rounded-2xl border-l-4 border-safety bg-safety-tint p-4 font-medium hover:underline"
        >
          <UserCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
          {t.waitingCount(waiting)}
        </Link>
      )}

      {(newSubmissions ?? 0) > 0 && (
        <Link
          href={href(lang, "/team/submissions")}
          className="mt-4 flex max-w-2xl items-center gap-3 rounded-2xl border-l-4 border-leaf bg-mint p-4 font-medium hover:underline"
        >
          <Inbox className="h-5 w-5 shrink-0" aria-hidden="true" />
          {t.newSubmissions(newSubmissions ?? 0)}
        </Link>
      )}

      <Link
        href={href(lang, "/team/feedback")}
        className="mt-4 flex max-w-2xl items-center gap-3 rounded-2xl p-4 font-medium ring-1 ring-rule hover:bg-mint hover:underline"
      >
        <MessageSquareText className="h-5 w-5 shrink-0 text-leaf" aria-hidden="true" />
        {t.feedbackLink(feedbackCount ?? 0)}
      </Link>

      <ul className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {(blueprints ?? []).map((b) => {
          const titles = b.title as Record<string, string>;
          const title = titles?.[lang] || titles?.[b.original_lang] || b.slug;
          return (
            <li key={b.id} className="card flex flex-col p-6">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-ink-soft">{mediumName(b.medium as Medium, lang)}</span>
                <span className="rounded-full bg-mint px-2.5 py-0.5 font-semibold text-forest">
                  {t.status[b.status as Status]} · {b.sections_done}/6
                </span>
              </div>
              <h2 className="mt-3 text-lg font-semibold">{title}</h2>
              <ul className="mt-4 flex-1 space-y-1.5 text-[15px]">
                {SECTIONS.filter((s) => mine.includes(s.type)).map((s) => {
                  const done = written.has(`${b.id}:${s.type}:${b.original_lang}`);
                  return (
                    <li key={s.type} className="flex items-center gap-2">
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 text-leaf" aria-label={dict.blueprint.written} />
                      ) : (
                        <CircleDashed className="h-4 w-4 text-ink-soft/60" aria-label={dict.blueprint.notWritten} />
                      )}
                      <span className={done ? "" : "text-ink-soft"}>{dict.sections[s.type].title}</span>
                    </li>
                  );
                })}
              </ul>
              <Link
                href={href(lang, `/team/blueprints/${b.slug}`)}
                className="mt-5 inline-flex items-center gap-2 self-start rounded-full bg-forest px-4 py-2 text-sm font-semibold text-white hover:bg-forest-2"
              >
                <PencilLine className="h-4 w-4" aria-hidden="true" />
                {viewer.member!.is_admin ? t.edit : t.editMine}
              </Link>
            </li>
          );
        })}
      </ul>

      {viewer.member.is_admin && (
        <section className="card mt-10 p-6 sm:p-8">
          <h2 className="text-xl font-bold">{t.translationsTitle}</h2>
          <p className="mt-1 max-w-[65ch] text-ink-soft">{t.translationsText}</p>
          <div className="mt-5">
            <FillTranslationsButton lang={lang} />
          </div>
        </section>
      )}

      {viewer.member.is_admin && (
        <section className="card mt-6 p-6 sm:p-8">
          <h2 className="text-xl font-bold">{t.newTitle}</h2>
          <p className="mt-1 text-ink-soft">{t.newText}</p>
          <div className="mt-5">
            <NewBlueprintForm lang={lang} />
          </div>
        </section>
      )}
    </>
  );
}
