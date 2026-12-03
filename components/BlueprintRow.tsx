import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { completeSections, formatCost, settingName, SECTIONS, type Blueprint } from "@/lib/blueprints";
import { getDictionary, href, type Locale } from "@/lib/i18n";
import { MediumTag } from "./MediumTag";

export function BlueprintCard({ b, lang }: { b: Blueprint; lang: Locale }) {
  const t = getDictionary(lang);
  const done = completeSections(b);
  return (
    <li className="card flex flex-col p-6">
      <div className="flex flex-wrap items-center gap-2">
        <MediumTag medium={b.medium} lang={lang} />
        <span className="text-sm text-ink-soft">{b.setting.map((s) => settingName(s, lang)).join(", ")}</span>
      </div>
      <h3 className="mt-4 text-xl font-semibold">
        <Link href={href(lang, `/blueprints/${b.slug}`)} className="hover:underline">
          {b.title}
        </Link>
      </h3>
      <p className="mt-2 flex-1 text-ink-soft">{b.summary}</p>
      <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-rule pt-4 text-sm">
        <div>
          <dt className="text-ink-soft">{t.card.cost}</dt>
          <dd className="font-semibold">{formatCost(b.costTry, lang)}</dd>
        </div>
        <div>
          <dt className="text-ink-soft">{t.card.written}</dt>
          <dd className="font-semibold">{t.common.sectionsOf(done, SECTIONS.length)}</dd>
        </div>
      </dl>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-mint" aria-hidden="true">
        <div className="h-full rounded-full bg-leaf" style={{ width: `${(done / SECTIONS.length) * 100}%` }} />
      </div>
      <Link
        href={href(lang, `/blueprints/${b.slug}`)}
        className="mt-5 inline-flex items-center gap-1.5 self-start text-sm font-semibold text-leaf hover:underline"
        aria-label={t.card.openLabel(b.title)}
      >
        {t.card.open}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </li>
  );
}
