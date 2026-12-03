import Link from "next/link";
import { Suspense } from "react";
import { CheckCircle2, CircleDashed, Clock, PencilLine, UserCheck } from "lucide-react";
import { SECTIONS, mediumName, type Medium, type SectionType, type Status } from "@/lib/blueprints";
import { createServerSupabase } from "@/lib/supabase/server";
import { requireViewer } from "@/lib/team";
import { FillTranslationsButton, NewBlueprintForm } from "@/components/team/TeamForms";

const STATUS_LABEL: Record<Status, string> = { draft: "Draft", in_review: "In review", published: "Published" };

export default function TeamHome() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <Suspense fallback={<p className="text-ink-soft">Loading…</p>}>
        <Dashboard />
      </Suspense>
    </div>
  );
}

async function Dashboard() {
  const viewer = await requireViewer("/team");

  if (!viewer.member) {
    return (
      <div className="card max-w-2xl p-8">
        <Clock className="h-9 w-9 text-safety" aria-hidden="true" />
        <h1 className="display mt-4 text-3xl font-bold">Waiting for approval</h1>
        <p className="mt-3 text-ink-soft">
          You are signed in as <strong className="text-ink">{viewer.email}</strong>. The team admin needs to approve
          your account and assign the sections you write. Ask them to check the Members page; this page updates
          once you are approved.
        </p>
      </div>
    );
  }

  const supabase = await createServerSupabase();
  const [{ data: blueprints }, { data: sections }, pending] = await Promise.all([
    supabase
      .from("blueprints")
      .select("id, slug, title, medium, status, sections_done, original_lang, due")
      .order("due", { ascending: true, nullsFirst: false }),
    supabase.from("blueprint_sections").select("blueprint_id, section_type, lang"),
    viewer.member.is_admin
      ? supabase.from("profiles").select("user_id", { count: "exact", head: true })
      : Promise.resolve({ count: null }),
  ]);
  const { count: memberCount } = viewer.member.is_admin
    ? await supabase.from("team_members").select("user_id", { count: "exact", head: true })
    : { count: null };
  const waiting = pending.count !== null && memberCount !== null ? pending.count - memberCount : 0;

  const written = new Set((sections ?? []).map((s) => `${s.blueprint_id}:${s.section_type}:${s.lang}`));
  const mine: SectionType[] = viewer.member.is_admin ? SECTIONS.map((s) => s.type) : viewer.member.sections;

  return (
    <>
      <h1 className="display text-3xl font-bold sm:text-4xl">Hello, {viewer.name}</h1>
      <p className="mt-2 max-w-[65ch] text-ink-soft">
        {viewer.member.is_admin
          ? "You are an admin: you can edit every section, blueprint details and the team."
          : mine.length > 0
            ? `You write: ${SECTIONS.filter((s) => mine.includes(s.type)).map((s) => s.title).join(", ")}.`
            : "No sections are assigned to you yet. Ask the admin to assign them on the Members page."}
      </p>

      {viewer.member.is_admin && waiting > 0 && (
        <Link
          href="/team/members"
          className="mt-6 flex max-w-2xl items-center gap-3 rounded-2xl border-l-4 border-safety bg-safety-tint p-4 font-medium hover:underline"
        >
          <UserCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
          {waiting === 1 ? "1 person is" : `${waiting} people are`} waiting for approval
        </Link>
      )}

      <ul className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {(blueprints ?? []).map((b) => {
          const title = (b.title as Record<string, string>)?.en ?? b.slug;
          return (
            <li key={b.id} className="card flex flex-col p-6">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-ink-soft">{mediumName(b.medium as Medium)}</span>
                <span className="rounded-full bg-mint px-2.5 py-0.5 font-semibold text-forest">
                  {STATUS_LABEL[b.status as Status]} · {b.sections_done}/6
                </span>
              </div>
              <h2 className="mt-3 text-lg font-semibold">{title}</h2>
              <ul className="mt-4 flex-1 space-y-1.5 text-[15px]">
                {SECTIONS.filter((s) => mine.includes(s.type)).map((s) => {
                  const done = written.has(`${b.id}:${s.type}:${b.original_lang}`);
                  return (
                    <li key={s.type} className="flex items-center gap-2">
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 text-leaf" aria-label="Written" />
                      ) : (
                        <CircleDashed className="h-4 w-4 text-ink-soft/60" aria-label="Not written yet" />
                      )}
                      <span className={done ? "" : "text-ink-soft"}>{s.title}</span>
                    </li>
                  );
                })}
              </ul>
              <Link
                href={`/team/blueprints/${b.slug}`}
                className="mt-5 inline-flex items-center gap-2 self-start rounded-full bg-forest px-4 py-2 text-sm font-semibold text-white hover:bg-forest-2"
              >
                <PencilLine className="h-4 w-4" aria-hidden="true" />
                {viewer.member!.is_admin ? "Edit" : "Edit my sections"}
              </Link>
            </li>
          );
        })}
      </ul>

      {viewer.member.is_admin && (
        <section className="card mt-10 p-6 sm:p-8">
          <h2 className="text-xl font-bold">Translations</h2>
          <p className="mt-1 max-w-[65ch] text-ink-soft">
            New text is translated when it is saved. This fills in anything that has no translation yet, such as text
            written before machine translation was set up. Hand-written translations are never changed.
          </p>
          <div className="mt-5">
            <FillTranslationsButton />
          </div>
        </section>
      )}

      {viewer.member.is_admin && (
        <section className="card mt-6 p-6 sm:p-8">
          <h2 className="text-xl font-bold">Start a new blueprint</h2>
          <p className="mt-1 text-ink-soft">Creates an empty draft. You fill in the details and the team writes the sections.</p>
          <div className="mt-5">
            <NewBlueprintForm />
          </div>
        </section>
      )}
    </>
  );
}
