import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, Cpu, ExternalLink, FlaskConical, Info, PhoneCall, Printer, Send, Sprout } from "lucide-react";
import { getDictionary, hasLocale, href } from "@/lib/i18n";
import { SAFETY_TYPES, type SafetyType } from "@/lib/safety";

export async function generateMetadata({ params }: PageProps<"/[lang]/safety">): Promise<Metadata> {
  const { lang } = await params;
  return { title: hasLocale(lang) ? getDictionary(lang).safety.title : "Safety" };
}

const ICONS: Record<SafetyType, typeof Cpu> = {
  electronics: Cpu,
  chemicals: FlaskConical,
  soil: Sprout,
  printing: Printer,
};

const GITHUB_ISSUES = "https://github.com/Bashkal/preventprint/issues/new";

export default async function SafetyPage({ params }: PageProps<"/[lang]/safety">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang).safety;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <h1 className="display text-3xl font-bold sm:text-4xl">{t.title}</h1>
      <p className="mt-2 max-w-[65ch] text-ink-soft">{t.intro}</p>
      {t.reviewNote && (
        <p className="mt-4 flex max-w-3xl items-start gap-2 rounded-xl bg-bg px-4 py-3 text-sm text-ink-soft ring-1 ring-rule">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {t.reviewNote}
        </p>
      )}

      {/* Emergency */}
      <aside
        aria-labelledby="emergency"
        className="mt-8 flex max-w-3xl gap-4 rounded-2xl border-l-4 border-[#b4432f] bg-safety-tint p-5"
      >
        <PhoneCall className="mt-0.5 h-6 w-6 shrink-0 text-[#b4432f]" aria-hidden="true" />
        <div>
          <h2 id="emergency" className="font-semibold">
            {t.emergencyTitle}
          </h2>
          <p className="mt-1">
            {t.emergency1}{" "}
            <a href="tel:112" className="font-bold underline">
              112
            </a>
            {t.emergency2}{" "}
            <a href="tel:114" className="font-bold underline">
              ALO 114
            </a>
            .
          </p>
        </div>
      </aside>

      {/* General principles */}
      <section aria-labelledby="principles" className="mt-12">
        <h2 id="principles" className="text-2xl font-bold">
          {t.principlesTitle}
        </h2>
        <ol className="mt-6 grid grid-cols-1 max-w-5xl gap-x-10 gap-y-7 md:grid-cols-2">
          {t.rules.map((r, i) => (
            <li key={r.title} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3">
              <span className="display text-2xl font-bold text-leaf">{i + 1}</span>
              <div>
                <h3 className="text-lg font-semibold">{r.title}</h3>
                <p className="mt-1 max-w-[60ch] text-ink-soft">{r.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Per type of build */}
      <section aria-labelledby="types" className="mt-14">
        <h2 id="types" className="text-2xl font-bold">
          {t.typesTitle}
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          {SAFETY_TYPES.map((type) => {
            const Icon = ICONS[type];
            const c = t.types[type];
            return (
              <section key={type} id={type} aria-labelledby={`${type}-title`} className="card scroll-mt-24 p-6">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-mint text-leaf">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 id={`${type}-title`} className="text-lg font-bold">
                      {c.title}
                    </h3>
                    <p className="text-sm text-ink-soft">{c.example}</p>
                  </div>
                </div>
                <ul className="mt-4 space-y-2.5">
                  {c.items.map((item) => (
                    <li key={item} className="flex gap-2.5 text-[15px]">
                      <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-safety" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </section>

      {/* Report */}
      <section aria-labelledby="report-title" id="report" className="card mt-14 max-w-3xl scroll-mt-24 p-6 sm:p-8">
        <h2 id="report-title" className="text-xl font-bold">
          {t.reportTitle}
        </h2>
        <p className="mt-2 max-w-[65ch] text-ink-soft">{t.reportText}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href={href(lang, "/contribute/new")}
            className="inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 font-semibold text-white hover:bg-forest-2"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {t.reportForm}
          </Link>
          <a
            href={GITHUB_ISSUES}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-semibold text-forest ring-1 ring-rule hover:bg-mint"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            {t.reportGithub}
          </a>
        </div>
      </section>

      <p className="mt-12 max-w-[65ch] text-sm text-ink-soft">{t.footnote}</p>
    </div>
  );
}
