import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SECTIONS } from "@/lib/blueprints";
import { getDictionary, hasLocale, href } from "@/lib/i18n";
import { SECTION_ICONS } from "@/components/icons";

export async function generateMetadata({ params }: PageProps<"/[lang]/contribute">): Promise<Metadata> {
  const { lang } = await params;
  return { title: hasLocale(lang) ? getDictionary(lang).nav.contribute : "Contribute" };
}

export default async function ContributePage({ params }: PageProps<"/[lang]/contribute">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = getDictionary(lang);
  const t = dict.contribute;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <h1 className="display text-3xl font-bold sm:text-4xl">{t.title}</h1>
      <p className="mt-2 max-w-[60ch] text-ink-soft">{t.intro}</p>

      <div className="mt-10 grid grid-cols-1 gap-12 md:grid-cols-[minmax(0,1fr)_22rem]">
        <ol className="space-y-8">
          {t.steps.map((s, i) => (
            <li key={s.title} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-3">
              <span className="font-mono text-xl font-semibold text-leaf">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h2 className="text-lg font-semibold">{s.title}</h2>
                <p className="mt-1 max-w-[60ch] text-ink-soft">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <aside className="card self-start p-6">
          <h2 className="font-semibold">{t.needs}</h2>
          <ul className="mt-4 space-y-3 text-ink-soft">
            {SECTIONS.map((s) => {
              const Icon = SECTION_ICONS[s.type];
              const isSafety = s.type === "limitations_safety";
              return (
                <li key={s.type} className="flex gap-3">
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                      isSafety ? "bg-safety-tint text-safety" : "bg-mint text-leaf"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block font-semibold text-ink">{dict.sections[s.type].title}</span>
                    <span className="block text-sm">{dict.sections[s.type].line}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-sm text-ink-soft">{t.notApply}</p>
          <Link
            href={href(lang, "/contribute/new")}
            className="mt-5 inline-block rounded-full bg-forest px-6 py-3 font-semibold text-white hover:bg-forest-2"
          >
            {t.write}
          </Link>
        </aside>
      </div>
    </div>
  );
}
