import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[lang]/safety">): Promise<Metadata> {
  const { lang } = await params;
  return { title: hasLocale(lang) ? getDictionary(lang).safety.title : "Safety" };
}

export default async function SafetyPage({ params }: PageProps<"/[lang]/safety">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang).safety;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <h1 className="display text-3xl font-bold sm:text-4xl">{t.title}</h1>
      <p className="mt-2 max-w-[60ch] text-ink-soft">{t.intro}</p>

      <aside className="mt-8 max-w-3xl rounded-2xl border-l-4 border-safety bg-safety-tint p-5">
        <h2 className="font-semibold">{t.emergencyTitle}</h2>
        <p className="mt-1">
          {t.emergency1} <strong>112</strong>
          {t.emergency2} <strong>ALO 114</strong>.
        </p>
      </aside>

      <ol className="mt-10 max-w-3xl space-y-8">
        {t.rules.map((r, i) => (
          <li key={r.title} className="grid grid-cols-[2rem_1fr] gap-3">
            <span className="display text-2xl font-bold text-leaf">{i + 1}</span>
            <div>
              <h2 className="text-lg font-semibold">{r.title}</h2>
              <p className="mt-1 max-w-[65ch] text-ink-soft">{r.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <p className="mt-12 max-w-[65ch] text-sm text-ink-soft">{t.footnote}</p>
    </div>
  );
}
