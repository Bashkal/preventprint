import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ExternalLink, Lock } from "lucide-react";
import { SECTIONS, type Medium, type SectionType, type Setting, type Status } from "@/lib/blueprints";
import { createServerSupabase } from "@/lib/supabase/server";
import { canEdit, requireViewer, type TeamMember } from "@/lib/team";
import { SECTION_ICONS } from "@/components/icons";
import { DetailsForm, ReviewForm, SectionEditor, StepsForm } from "@/components/team/TeamForms";
import { cleanSteps, stepsToText, type BuildStep } from "@/lib/steps";
import { DeleteBlueprint } from "@/components/team/DangerButtons";
import { ModelUploader } from "@/components/team/ModelUploader";
import { APP_SECTION, MODEL_SECTIONS, isModelRow, sortAppFiles, toAppFile, toSectionModel, type AppFile, type SectionModelRow } from "@/lib/models/shared";
import { AppFilesUploader } from "@/components/team/AppFilesUploader";
import { CostTableEditor } from "@/components/team/CostTableEditor";
import { formatDateTime, getDictionary, hasLocale, href, type Locale } from "@/lib/i18n";

// The slug is only known at request time, so even the language is read inside Suspense
export default function EditBlueprintPage({ params }: PageProps<"/[lang]/team/blueprints/[slug]">) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Suspense fallback={<p className="text-ink-soft">…</p>}>
        <EditorShell params={params} />
      </Suspense>
    </div>
  );
}

async function EditorShell({ params }: { params: PageProps<"/[lang]/team/blueprints/[slug]">["params"] }) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);
  return (
    <>
      <Link href={href(lang, "/team")} className="inline-flex items-center gap-1.5 text-sm text-leaf hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t.editor.back}
      </Link>
      <Suspense fallback={<p className="mt-6 text-ink-soft">{t.team.loading}</p>}>
        <Editor params={params} lang={lang} />
      </Suspense>
    </>
  );
}

type Row = {
  id: string;
  slug: string;
  title: Record<string, string>;
  summary: Record<string, string>;
  medium: Medium;
  setting: Setting[];
  cost_try: number | string | null;
  due: string | null;
  status: Status;
  highlights: Record<string, string[]>;
  build_steps?: { en?: BuildStep[]; tr?: BuildStep[]; _mt?: string[] };
  sections_done: number;
  reviewed_by?: string | null;
  reviewed_on?: string | null;
};

async function Editor({ params, lang }: { params: PageProps<"/[lang]/team/blueprints/[slug]">["params"]; lang: Locale }) {
  const { slug } = await params;
  const dict = getDictionary(lang);
  const t = dict.editor;
  const viewer = await requireViewer(lang, `/team/blueprints/${slug}`);
  if (!viewer.member) {
    return <p className="mt-6 text-ink-soft">{t.waiting}</p>;
  }

  const supabase = await createServerSupabase();
  const { data: b } = await supabase
    .from("blueprints")
    .select("*")
    .eq("slug", slug)
    .maybeSingle<Row>();
  if (!b) notFound();

  const [{ data: rows }, { data: team }, { data: modelRows }, { data: costRows }] = await Promise.all([
    supabase
      .from("blueprint_sections")
      .select("section_type, lang, content, is_manual, updated_at")
      .eq("blueprint_id", b.id)
      .returns<{ section_type: SectionType; lang: string; content: string; is_manual: boolean; updated_at: string }[]>(),
    supabase.from("team_members").select("user_id, display_name, is_admin, sections").returns<TeamMember[]>(),
    supabase
      .from("section_assets")
      .select("*")
      .eq("blueprint_id", b.id)
      .order("sort_order")
      .order("created_at")
      .returns<SectionModelRow[]>(),
    supabase
      .from("cost_items")
      .select("qty, name, unit_price")
      .eq("blueprint_id", b.id)
      .order("position")
      .returns<{ qty: number | string; name: string; unit_price: number | string }[]>(),
  ]);
  const costItems = (costRows ?? []).map((r) => ({ qty: Number(r.qty), name: r.name, unitPrice: Number(r.unit_price) }));
  const models = (modelRows ?? []).filter(isModelRow).map(toSectionModel);
  const appFiles = sortAppFiles((modelRows ?? []).map(toAppFile).filter((f): f is AppFile => f !== null));

  const text = (t: SectionType, lang: string) => rows?.find((r) => r.section_type === t && r.lang === lang);
  const ownersOf = (t: SectionType) =>
    (team ?? []).filter((m) => m.sections.includes(t)).map((m) => m.display_name);
  const isAdmin = viewer.member.is_admin;

  return (
    <>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-3xl font-bold sm:text-4xl">{b.title[lang] || b.title.en || b.slug}</h1>
          <p className="mt-2 text-ink-soft">{t.summary(b.sections_done, dict.team.status[b.status])}</p>
        </div>
        <Link
          href={href(lang, `/blueprints/${b.slug}`)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-leaf hover:underline"
        >
          {t.view}
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {/* Jump list */}
      <nav aria-label={dict.blueprint.sectionsNav} className="mt-6 flex flex-wrap gap-2">
        {SECTIONS.map((s) => {
          const mine = canEdit(viewer, s.type);
          return (
            <a
              key={s.type}
              href={`#${s.type}`}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ${mine ? "bg-forest text-white" : "bg-mint text-forest"}`}
            >
              {dict.sections[s.type].title}
            </a>
          );
        })}
      </nav>

      {isAdmin && (
        <section className="card mt-8 p-6 sm:p-8">
          <h2 className="text-xl font-bold">{t.details}</h2>
          <p className="mt-1 text-sm text-ink-soft">{t.detailsNote}</p>
          <DetailsForm
            lang={lang}
            v={{
              id: b.id,
              slug: b.slug,
              titleEn: b.title.en ?? "",
              titleTr: (b.title as { _mt?: string[] })._mt?.includes("tr") ? "" : (b.title.tr ?? ""),
              titleTrMachine: (b.title as { _mt?: string[] })._mt?.includes("tr") ? (b.title.tr ?? "") : "",
              summaryEn: b.summary?.en ?? "",
              medium: b.medium,
              settings: b.setting ?? [],
              cost: b.cost_try === null ? "" : String(Number(b.cost_try)),
              due: b.due ?? "",
              status: b.status,
              highlights: b.highlights?.en ?? [],
              sectionsDone: b.sections_done,
            }}
          />
        </section>
      )}

      {isAdmin && (
        <section className="card mt-6 p-6 sm:p-8">
          <h2 className="text-xl font-bold">{t.stepsTitle}</h2>
          <p className="mt-1 max-w-[65ch] text-sm text-ink-soft">{t.stepsNote}</p>
          <StepsForm
            lang={lang}
            id={b.id}
            slug={b.slug}
            en={stepsToText(cleanSteps(b.build_steps?.en))}
            tr={b.build_steps?._mt?.includes("tr") ? "" : stepsToText(cleanSteps(b.build_steps?.tr))}
            trMachine={b.build_steps?._mt?.includes("tr") ? stepsToText(cleanSteps(b.build_steps?.tr)) : ""}
          />
        </section>
      )}

      {isAdmin && (
        <section className="card mt-6 p-6 sm:p-8">
          <h2 className="text-xl font-bold">{t.reviewTitle}</h2>
          <p className="mt-1 max-w-[65ch] text-sm text-ink-soft">{t.reviewNote}</p>
          <ReviewForm
            lang={lang}
            id={b.id}
            slug={b.slug}
            reviewedBy={b.reviewed_by ?? ""}
            reviewedOn={b.reviewed_on ?? ""}
          />
        </section>
      )}

      <div className="mt-8 space-y-6">
        {SECTIONS.map((s, i) => {
          const Icon = SECTION_ICONS[s.type];
          const en = text(s.type, "en");
          const tr = text(s.type, "tr");
          const editable = canEdit(viewer, s.type);
          const owners = ownersOf(s.type);
          return (
            <section key={s.type} id={s.type} className="card scroll-mt-6 p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-mint text-leaf">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="text-xl font-bold">
                  <span className="text-ink-soft">{i + 1}.</span> {dict.sections[s.type].title}
                </h2>
                {!editable && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-bg px-2.5 py-0.5 text-xs font-semibold text-ink-soft">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    {t.readOnly}
                  </span>
                )}
              </div>
              <p className="mt-2 text-sm text-ink-soft">
                {owners.length > 0 ? t.writtenBy(owners.join(", ")) : t.nobody}
                {en && t.lastSaved(formatDateTime(en.updated_at, lang))}
              </p>

              {editable ? (
                <SectionEditor
                  lang={lang}
                  blueprintId={b.id}
                  slug={b.slug}
                  sectionType={s.type}
                  en={en?.content ?? ""}
                  tr={tr?.is_manual ? tr.content : ""}
                  trMachine={tr && !tr.is_manual ? tr.content : null}
                />
              ) : en ? (
                <div className="mt-4 max-w-[68ch] space-y-3 whitespace-pre-line rounded-xl bg-bg p-5 text-[15px]">{en.content}</div>
              ) : (
                <p className="mt-4 rounded-xl border border-dashed border-rule p-5 text-ink-soft">{t.notWritten}</p>
              )}

              {s.type === "cost_adoption" && (
                <CostTableEditor lang={lang} blueprintId={b.id} slug={b.slug} items={costItems} canEdit={editable} />
              )}

              {s.type === APP_SECTION && (
                <AppFilesUploader lang={lang} blueprintId={b.id} slug={b.slug} files={appFiles} canEdit={editable} />
              )}

              {MODEL_SECTIONS.includes(s.type) && (
                <ModelUploader
                  lang={lang}
                  blueprintId={b.id}
                  slug={b.slug}
                  sectionType={s.type}
                  models={models.filter((m) => m.sectionType === s.type)}
                  canEdit={editable}
                />
              )}
            </section>
          );
        })}
      </div>

      {isAdmin && (
        <section className="card mt-8 border-l-4 border-l-[#b4432f] p-6 sm:p-8">
          <h2 className="text-xl font-bold">{t.dangerTitle}</h2>
          <p className="mt-1 max-w-[65ch] text-sm text-ink-soft">{t.dangerText}</p>
          <div className="mt-4">
            <DeleteBlueprint lang={lang} id={b.id} />
          </div>
        </section>
      )}
    </>
  );
}
