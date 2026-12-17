import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { notFound } from "next/navigation";
import { MEDIA } from "@/lib/blueprints";
import { getDictionary, hasLocale, href } from "@/lib/i18n";
import { getBlueprints } from "@/lib/data";
import { DeviceIllustration } from "@/components/DeviceIllustration";
import { BlueprintCard } from "@/components/BlueprintRow";
import { CtaBand } from "@/components/CtaBand";
import { mediumColor } from "@/components/MediumTag";
import { MEDIUM_ICONS } from "@/components/icons";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);
  const blueprints = await getBlueprints(lang);

  return (
    <>
      <section className="hero-bg border-b-2 border-forest">
        <div className="mx-auto grid grid-cols-1 max-w-7xl items-center gap-8 px-4 py-10 sm:px-6 md:py-12 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div>
            <h1 className="display text-4xl font-bold sm:text-5xl">{t.home.heroTitle}</h1>
            <p className="mt-4 max-w-[56ch] text-lg text-ink-soft">{t.home.heroText}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href={href(lang, "/blueprints")}
                className="inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 font-semibold text-white hover:bg-forest-2"
              >
                {t.home.browse}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href={href(lang, "/contribute")}
                className="rounded-full border-2 border-forest bg-white px-6 py-2.5 font-semibold text-forest hover:bg-mint"
              >
                {t.home.share}
              </Link>
            </div>
          </div>
          <div className="hidden justify-end lg:flex">
            <div className="w-full max-w-sm">
              <DeviceIllustration lang={lang} />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
        <h2 className="display text-2xl font-bold sm:text-3xl">{t.home.mediaTitle}</h2>
        <p className="mt-2 max-w-[60ch] text-ink-soft">
          {t.home.mediaText}
        </p>
        <ul className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {MEDIA.map((m) => {
            const Icon = MEDIUM_ICONS[m.id];
            const count = blueprints.filter((b) => b.medium === m.id).length;
            return (
              <li key={m.id} className="card">
                <Link href={href(lang, `/blueprints?medium=${m.id}`)} className="group block h-full p-6">
                  <span
                    className="grid h-12 w-12 place-items-center rounded-2xl bg-mint"
                    style={{ color: mediumColor(m.id) }}
                  >
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-xl font-semibold group-hover:underline">{t.media[m.id].name}</h3>
                  <p className="mt-2 text-ink-soft">{t.media[m.id].line}</p>
                  <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-wider text-leaf">
                    {count === 0 ? t.home.noneYet : t.common.blueprints(count)}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="display text-2xl font-bold sm:text-3xl">{t.home.worksTitle}</h2>
          <Link href={href(lang, "/blueprints")} className="font-semibold text-leaf hover:underline">
            {t.home.seeAll}
          </Link>
        </div>
        <ul className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {blueprints.map((b) => (
            <BlueprintCard key={b.slug} b={b} lang={lang} />
          ))}
        </ul>
      </section>

      <CtaBand lang={lang} />
    </>
  );
}
