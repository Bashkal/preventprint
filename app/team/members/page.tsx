import { Suspense } from "react";
import { UserMinus } from "lucide-react";
import { removeMember } from "@/app/team/actions";
import { MemberForm } from "@/components/team/TeamForms";
import { createServerSupabase } from "@/lib/supabase/server";
import { requireViewer, type TeamMember } from "@/lib/team";

export default function MembersPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="display text-3xl font-bold sm:text-4xl">Admin panel: members</h1>
      <Suspense fallback={<p className="mt-6 text-ink-soft">Loading…</p>}>
        <Members />
      </Suspense>
    </div>
  );
}

type Profile = { user_id: string; display_name: string; email: string; created_at: string };

async function Members() {
  const viewer = await requireViewer("/team/members");
  if (!viewer.member?.is_admin) {
    return <p className="mt-4 text-ink-soft">Only admins can manage the team. Ask an admin if your sections need to change.</p>;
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
        Approve people who registered and choose the sections they write. The database enforces this: members can
        only save the sections ticked here.
      </p>

      <h2 className="mt-10 text-xl font-bold">Waiting for approval ({waiting.length})</h2>
      {waiting.length === 0 ? (
        <p className="mt-3 text-ink-soft">No one is waiting. New sign-ups from /register appear here.</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {waiting.map((p) => (
            <li key={p.user_id} className="card border-l-4 border-l-safety p-6">
              <p className="font-semibold">{p.email}</p>
              <p className="text-sm text-ink-soft">
                Registered {new Date(p.created_at).toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "Europe/Istanbul" })}
              </p>
              <div className="mt-4">
                <MemberForm userId={p.user_id} displayName={p.display_name} sections={[]} isAdmin={false} approved={false} />
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10 text-xl font-bold">Team ({members.length})</h2>
      <ul className="mt-4 space-y-4">
        {members.map((p) => {
          const m = byId.get(p.user_id)!;
          const self = p.user_id === viewer.userId;
          return (
            <li key={p.user_id} className="card p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {m.display_name} {self && <span className="text-sm font-normal text-ink-soft">(you)</span>}
                  </p>
                  <p className="text-sm text-ink-soft">{p.email}</p>
                </div>
                {!self && (
                  <form action={removeMember}>
                    <input type="hidden" name="userId" value={p.user_id} />
                    <button type="submit" className="inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-[#b4432f]">
                      <UserMinus className="h-4 w-4" aria-hidden="true" />
                      Remove from team
                    </button>
                  </form>
                )}
              </div>
              <div className="mt-4">
                <MemberForm userId={p.user_id} displayName={m.display_name} sections={m.sections} isAdmin={m.is_admin} approved />
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
