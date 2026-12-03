import { notFound } from "next/navigation";
import { Suspense } from "react";
import { UserMinus, UserX } from "lucide-react";
import { declineAccount, removeMember } from "@/app/[lang]/team/actions";
import { MemberForm } from "@/components/team/TeamForms";
import { createServerSupabase } from "@/lib/supabase/server";
import { requireViewer, type TeamMember } from "@/lib/team";
import { formatDate, getDictionary, hasLocale, type Locale } from "@/lib/i18n";

export default async function MembersPage({ params }: PageProps<"/[lang]/team/members">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="display text-3xl font-bold sm:text-4xl">{t.members.title}</h1>
      <Suspense fallback={<p className="mt-6 text-ink-soft">{t.team.loading}</p>}>
        <Members lang={lang} />
      </Suspense>
    </div>
  );
}

type Profile = { user_id: string; display_name: string; email: string; created_at: string };

async function Members({ lang }: { lang: Locale }) {
  const t = getDictionary(lang).members;
  const viewer = await requireViewer(lang, "/team/members");
  if (!viewer.member?.is_admin) {
    return <p className="mt-4 text-ink-soft">{t.adminsOnly}</p>;
  }

  const supabase = await createServerSupabase();
  const [{ data: profiles }, { data: team }] = await Promise.all([
    supabase.from("profiles").select("user_id, display_name, email, created_at").order("created_at").returns<Profile[]>(),
    supabase.from("team_members").select("user_id, display_name, is_admin, sections").returns<TeamMember[]>(),
  ]);
  const byId = new Map((team ?? []).map((m) => [m.user_id, m]));
  const waiting = (profiles ?? []).filter((p) => !byId.has(p.user_id));
  const members = (profiles ?? []).filter((p) => byId.has(p.user_id));

  return (
    <>
      <p className="mt-2 max-w-[65ch] text-ink-soft">
        {t.intro}
      </p>

      <h2 className="mt-10 text-xl font-bold">{t.waiting(waiting.length)}</h2>
      {waiting.length === 0 ? (
        <p className="mt-3 text-ink-soft">{t.noneWaiting}</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {waiting.map((p) => (
            <li key={p.user_id} className="card border-l-4 border-l-safety p-6">
              <p className="font-semibold">{p.email}</p>
              <p className="text-sm text-ink-soft">
                {t.registered(formatDate(p.created_at, lang))}
              </p>
              <div className="mt-4">
                <MemberForm lang={lang} userId={p.user_id} displayName={p.display_name} sections={[]} isAdmin={false} approved={false} />
              </div>
              <details className="mt-4 text-sm">
                <summary className="inline-flex cursor-pointer items-center gap-1.5 text-ink-soft hover:text-[#b4432f]">
                  <UserX className="h-4 w-4" aria-hidden="true" />
                  {t.decline}
                </summary>
                <form action={declineAccount} className="mt-3 flex flex-wrap items-center gap-3">
                  <input type="hidden" name="userId" value={p.user_id} />
                  <input type="hidden" name="lang" value={lang} />
                  <span className="text-ink-soft">{t.declineHelp}</span>
                  <button type="submit" className="rounded-full bg-[#b4432f] px-4 py-2 font-semibold text-white hover:bg-[#9c3826]">
                    {t.declineConfirm}
                  </button>
                </form>
              </details>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10 text-xl font-bold">{t.team(members.length)}</h2>
      <ul className="mt-4 space-y-4">
        {members.map((p) => {
          const m = byId.get(p.user_id)!;
          const self = p.user_id === viewer.userId;
          return (
            <li key={p.user_id} className="card p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {m.display_name} {self && <span className="text-sm font-normal text-ink-soft">{t.you}</span>}
                  </p>
                  <p className="text-sm text-ink-soft">{p.email}</p>
                </div>
                {!self && (
                  <form action={removeMember}>
                    <input type="hidden" name="userId" value={p.user_id} />
                    <input type="hidden" name="lang" value={lang} />
                    <button type="submit" className="inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-[#b4432f]">
                      <UserMinus className="h-4 w-4" aria-hidden="true" />
                      {t.remove}
                    </button>
                  </form>
                )}
              </div>
              <div className="mt-4">
                <MemberForm lang={lang} userId={p.user_id} displayName={m.display_name} sections={m.sections} isAdmin={m.is_admin} approved />
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
