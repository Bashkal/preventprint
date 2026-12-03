import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "@/lib/i18n";
import { Suspense } from "react";
import { BlueprintFilters } from "@/components/BlueprintFilters";
import { getBlueprints } from "@/lib/data";

export async function generateMetadata({ params }: PageProps<"/[lang]/blueprints">): Promise<Metadata> {
  const { lang } = await params;
  return { title: hasLocale(lang) ? getDictionary(lang).list.title : "Blueprints" };
}

export default async function BlueprintsPage({ params }: PageProps<"/[lang]/blueprints">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang).list;
  const blueprints = await getBlueprints(lang);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <h1 className="display text-3xl font-bold sm:text-4xl">{t.title}</h1>
      <p className="mt-2 max-w-[60ch] text-ink-soft">
        {t.text}
      </p>
      <div className="mt-8">
        <Suspense fallback={<p className="text-ink-soft">{t.loading}</p>}>
          <BlueprintFilters blueprints={blueprints} lang={lang} />
        </Suspense>
      </div>
    </div>
  );
}
