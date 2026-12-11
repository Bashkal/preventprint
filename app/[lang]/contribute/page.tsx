import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SECTIONS } from "@/lib/blueprints";
import { getDictionary, hasLocale, href } from "@/lib/i18n";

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

      <div className="mt-10 grid grid-cols-1 gap-12 md:grid-cols-[minmax(0,1fr)_20rem]">
        <ol className="space-y-8">
          {t.steps.map((s, i) => (
            <li key={s.title} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3">
              <span className="display text-2xl font-bold text-leaf">{i + 1}</span>
              <div>
                <h2 className="text-lg font-semibold">{s.title}</h2>
                <p className="mt-1 max-w-[60ch] text-ink-soft">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <aside className="card self-start p-6">
          <h2 className="font-semibold">{t.needs}</h2>
          <ul className="mt-3 space-y-1.5 text-ink-soft">
            {SECTIONS.map((s) => (
              <li key={s.type}>{dict.sections[s.type].title}</li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-ink-soft">{t.notApply}</p>
          <Link
            href={href(lang, "/contribute/new")}
            className="mt-5 inline-block rounded-full bg-forest px-5 py-2.5 font-semibold text-white hover:bg-forest-2"
          >
            {t.write}
          </Link>
        </aside>
      </div>
    </div>
  );
}
