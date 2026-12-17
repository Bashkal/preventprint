import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, CircleDashed, Clock, Coins, Languages, Leaf, School, ShieldCheck, TriangleAlert } from "lucide-react";
import {
  SECTIONS,
  completeSections,
  formatCost,
  settingName,
  type Blueprint,
} from "@/lib/blueprints";
import { getBlueprint, getBlueprints } from "@/lib/data";
import { LOCALES, getDictionary, hasLocale, href, type Locale } from "@/lib/i18n";
import { MediumBadge } from "@/components/MediumTag";
import { CtaBand } from "@/components/CtaBand";
import { SECTION_ICONS } from "@/components/icons";
import { SectionModels } from "@/components/SectionModels";
import { SectionFiles } from "@/components/SectionFiles";
import { CostTable } from "@/components/CostTable";
import { safetyTypesFor } from "@/lib/safety";
import { OpenDetailsOnHash } from "@/components/OpenDetailsOnHash";
import { FeedbackBox } from "@/components/FeedbackBox";

export async function generateStaticParams() {
  const blueprints = await getBlueprints("en");
  return LOCALES.flatMap((lang) => blueprints.map((b) => ({ lang, slug: b.slug })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/blueprints/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) return {};
  const b = await getBlueprint(slug, lang);
  return {
    title: b?.title ?? getDictionary(lang).blueprint.notFound,
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}/blueprints/${slug}`])) },
  };
}

// The slug comes from the URL, so the page body waits behind <Suspense>. Navigating to a blueprint shows
// the green hero placeholder at once instead of blocking (Next.js 16 instant navigation).
export default function BlueprintPage({ params }: PageProps<"/[lang]/blueprints/[slug]">) {
  return (
    <Suspense fallback={<BlueprintPlaceholder />}>
      <BlueprintContent params={params} />
    </Suspense>
  );
}

function BlueprintPlaceholder() {
  return (
    <div aria-busy="true">
      <div className="hero-bg">
        <div className="mx-auto max-w-5xl px-4 pb-12 pt-10 sm:px-6">
          <div className="h-4 w-28 rounded bg-mint" />
          <div className="mt-8 h-12 w-full max-w-xl rounded-lg bg-mint" />
          <div className="mt-4 h-5 w-full max-w-lg rounded bg-mint/70" />
          <div className="mt-8 flex gap-3">
            <div className="h-14 w-40 rounded-full bg-mint/70" />
            <div className="h-14 w-36 rounded-full bg-mint/70" />
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="card h-40" />
          <div className="h-40 rounded-[1.25rem] bg-safety-tint" />
        </div>
        <div className="card mt-14 h-64" />
      </div>
    </div>
  );
}

async function BlueprintContent({ params }: { params: PageProps<"/[lang]/blueprints/[slug]">["params"] }) {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);
  const b = await getBlueprint(slug, lang);
  if (!b) notFound();

  const done = completeSections(b);
  const steps = b.steps ?? [];

  return (
    <article>
      {/* Hero */}
      <header className="hero-bg border-b-2 border-forest">
        <div className="mx-auto max-w-5xl px-4 pb-12 pt-10 sm:px-6">
          <div>
            <div className="flex flex-wrap items-center gap-4">
              <Link href={href(lang, "/blueprints")} className="inline-flex items-center gap-1.5 text-sm font-semibold text-leaf hover:underline">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {t.blueprint.all}
              </Link>
              <MediumBadge medium={b.medium} lang={lang} />
              {b.review && (
                <a
                  href="#limitations_safety"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm font-semibold text-forest ring-1 ring-mint-strong hover:bg-mint"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  {t.blueprint.reviewed}
                </a>
              )}
            </div>
            <h1 className="display mt-6 max-w-[18ch] text-4xl font-bold sm:text-5xl lg:text-6xl">{b.title}</h1>
            <p className="mt-4 max-w-[52ch] text-lg text-ink-soft">{b.summary}</p>
            <ul className="mt-8 flex flex-wrap gap-3">
              <HeroStat icon={<Coins className="h-5 w-5" />} value={formatCost(b.costTry, lang)} label={t.blueprint.partsCost} />
              <HeroStat
                icon={<School className="h-5 w-5" />}
                value={b.setting.map((s) => settingName(s, lang)).join(", ")}
                label={t.blueprint.setting}
              />
              <HeroStat
                icon={<Clock className="h-5 w-5" />}
                value={t.common.sectionsOf(done, SECTIONS.length)}
                label={b.status === "published" ? t.blueprint.published : t.blueprint.due(b.due)}
              />
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              {steps.length > 0 && (
                <a
                  href="#steps"
                  className="inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 font-semibold text-white hover:bg-forest-2"
                >
                  {t.blueprint.startBuilding}
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
              {(b.costItems?.length ?? 0) > 0 && (
                <a
                  href="#cost_adoption"
                  className="rounded-full border-2 border-forest bg-white px-6 py-2.5 font-semibold text-forest hover:bg-mint"
                >
                  {t.blueprint.partsList}
                </a>
              )}
            </div>
          </div>
        </div>
      </header>

      <OpenDetailsOnHash />
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        {/* Overview and safety note */}
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          {b.highlights.length > 0 && (
            <div className="card p-6">
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <Leaf className="h-5 w-5 text-leaf" aria-hidden="true" />
                {t.blueprint.overview}
              </h2>
              <ul className="mt-4 space-y-2.5">
                {b.highlights.map((h) => (
                  <li key={h} className="flex gap-2.5 text-[15px]">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-leaf" aria-hidden="true" />
                    {h}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <aside className={`rounded-[1.25rem] bg-safety-tint p-6 ${b.highlights.length ? "" : "md:col-span-2"}`}>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <TriangleAlert className="h-5 w-5 text-safety" aria-hidden="true" />
              {t.blueprint.beforeBuild}
            </h2>
            <p className="mt-2 text-[15px] text-ink-soft">{t.blueprint.beforeBuildText}</p>
            <Link
              href={href(lang, "/safety")}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-forest hover:bg-mint"
            >
              {t.blueprint.readSafety}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </aside>
        </div>

        {/* Build steps */}
        {steps.length > 0 && (
          <section id="steps" aria-labelledby="steps-title" className="mt-14 scroll-mt-6">
            <h2 id="steps-title" className="display text-3xl font-bold">
              {t.blueprint.stepsTitle}
            </h2>
            <p className="mt-2 text-ink-soft">{t.blueprint.stepsIntro(steps.length)}</p>
            {b.stepsLang?.machine && <TranslationNote lang={lang} kind="machine" />}
            {b.stepsLang?.fallback && <TranslationNote lang={lang} kind="fallback" />}
            <ol className="mt-6 space-y-3">
              {steps.map((st, i) => (
                <li key={i} className="card flex gap-4 p-5 sm:gap-5 sm:p-6">
                  <span
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-forest font-mono text-sm font-semibold text-white"
                    aria-hidden="true"
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <h3 className="mt-1.5 text-lg font-semibold">
                      <span className="sr-only">{i + 1}. </span>
                      {st.title}
                    </h3>
                    {st.text && <p className="mt-1 max-w-[68ch] text-ink-soft">{st.text}</p>}
                    {st.section && (
                      <a href={`#${st.section}`} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-leaf hover:underline">
                        {t.blueprint.stepDetails(t.sections[st.section].title)}
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* The six sections, as accordions */}
        <section aria-labelledby="details-title" className="mt-14">
          <h2 id="details-title" className="display text-3xl font-bold">
            {t.blueprint.detailsTitle}
          </h2>
          <p className="mt-2 text-ink-soft">{t.blueprint.detailsIntro}</p>
          <div className="mt-6 space-y-3">
            {SECTIONS.map((s) => {
              const Icon = SECTION_ICONS[s.type];
              const body = b.sections[s.type];
              const written = (body?.length ?? 0) > 0;
              const isSafety = s.type === "limitations_safety";
              const healthOrSafety = isSafety || s.type === "health_risk";
              const info = b.sectionLang?.[s.type];
              return (
                <details key={s.type} id={s.type} open={steps.length === 0} className="acc card scroll-mt-6">
                  <summary className="flex cursor-pointer items-center gap-4 rounded-[1.25rem] p-5 hover:bg-bg sm:px-6">
                    <span
                      className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                        isSafety ? "bg-safety-tint text-safety" : "bg-mint text-leaf"
                      }`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-lg font-bold sm:text-xl">{t.sections[s.type].title}</span>
                      <span className="block text-sm text-ink-soft">{t.sections[s.type].line}</span>
                    </span>
                    {written ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-leaf" aria-label={t.blueprint.written} />
                    ) : (
                      <span className="hidden shrink-0 rounded-full bg-bg px-2.5 py-0.5 font-mono text-xs uppercase tracking-wider text-ink-soft sm:inline">
                        {t.blueprint.notWritten}
                      </span>
                    )}
                    <ChevronDown className="acc-chev h-5 w-5 shrink-0 text-leaf" aria-hidden="true" />
                  </summary>
                  <div className="border-t border-rule px-5 pb-6 sm:px-8">
                    {written && info?.machine && (
                      <TranslationNote lang={lang} kind={healthOrSafety ? "machineSafety" : "machine"} />
                    )}
                    {written && info?.fallback && <TranslationNote lang={lang} kind="fallback" />}
                    {written ? (
                      <div
                        className={`mt-5 max-w-[68ch] space-y-4 ${
                          isSafety ? "rounded-xl border-l-4 border-safety bg-safety-tint p-5" : ""
                        }`}
                      >
                        {body!.map((p, j) => (
                          <p key={j}>{p}</p>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-5 flex items-start gap-3 rounded-xl border border-dashed border-rule bg-bg p-5 text-ink-soft">
                        <CircleDashed className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                        <span>
                          {t.blueprint.beingWritten(s.owner, b.due)}
                          {s.type === "application_code" && b.medium === "air" && !(b.files ?? []).length && t.blueprint.wokwiSoon}
                          {s.type === "mechanical_design" &&
                            !(b.models ?? []).some((m) => m.sectionType === "mechanical_design") &&
                            t.blueprint.cadSoon}
                        </span>
                      </p>
                    )}
                    <SectionModels lang={lang} models={(b.models ?? []).filter((m) => m.sectionType === s.type)} />
                    {s.type === "application_code" && <SectionFiles lang={lang} files={b.files ?? []} />}
                    {s.type === "cost_adoption" && <CostTable lang={lang} items={b.costItems ?? []} />}
                    {isSafety && <SafetyLinks b={b} lang={lang} />}
                  </div>
                </details>
              );
            })}
          </div>
        </section>

        <FeedbackBox lang={lang} slug={b.slug} />
      </div>

      <CtaBand lang={lang} />
    </article>
  );
}

/** Under Limitations and safety: faculty review status and the safety rules that apply to this build. */
function SafetyLinks({ b, lang }: { b: Blueprint; lang: Locale }) {
  const t = getDictionary(lang);
  const types = safetyTypesFor(b);
  return (
    <div className="mt-5 space-y-3 text-[15px]">
      <p className="flex items-start gap-2">
        <ShieldCheck className={`mt-0.5 h-5 w-5 shrink-0 ${b.review ? "text-leaf" : "text-ink-soft/60"}`} aria-hidden="true" />
        <span className={b.review ? "" : "text-ink-soft"}>
          {b.review ? t.blueprint.reviewedBy(b.review.by, b.review.on) : t.blueprint.notReviewed}
        </span>
      </p>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="font-semibold">{t.blueprint.safetyRules}</span>
        {types.map((type) => (
          <Link
            key={type}
            href={`${href(lang, "/safety")}#${type}`}
            className="rounded-full bg-mint px-3 py-1 text-sm font-semibold text-forest hover:underline"
          >
            {t.safety.types[type].title}
          </Link>
        ))}
        <Link href={`${href(lang, "/safety")}#report`} className="text-sm font-semibold text-leaf hover:underline">
          {t.safety.reportTitle}
        </Link>
      </p>
    </div>
  );
}

function HeroStat({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <li className="flex items-center gap-3 rounded-full bg-white py-2 pl-3 pr-5 ring-1 ring-rule">
      <span className="grid h-9 w-9 place-items-center rounded-full bg-mint text-leaf" aria-hidden="true">
        {icon}
      </span>
      <span className="leading-tight">
        <span className="block font-semibold">{value}</span>
        <span className="block font-mono text-xs uppercase tracking-wider text-ink-soft">{label}</span>
      </span>
    </li>
  );
}

/** Shown above a section whose text is a machine translation or still in the original language. */
function TranslationNote({ lang, kind }: { lang: Locale; kind: "machine" | "machineSafety" | "fallback" }) {
  const t = getDictionary(lang).blueprint;
  if (kind === "machineSafety") {
    return (
      <p role="note" className="mt-4 flex max-w-[68ch] gap-2.5 rounded-xl border border-safety bg-safety-tint p-3 text-sm font-medium">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-safety" aria-hidden="true" />
        {t.machineSafetyNote}
      </p>
    );
  }
  return (
    <p role="note" className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-bg px-3 py-1 text-sm text-ink-soft">
      <Languages className="h-4 w-4" aria-hidden="true" />
      {kind === "machine" ? t.machineNote : t.fallbackNote}
    </p>
  );
}
