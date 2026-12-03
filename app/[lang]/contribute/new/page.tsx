import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { SubmissionForm } from "@/components/SubmissionForm";
import { getDictionary, hasLocale, href } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[lang]/contribute/new">): Promise<Metadata> {
  const { lang } = await params;
  return { title: hasLocale(lang) ? getDictionary(lang).form.title : "Write a blueprint" };
}

export default async function NewBlueprintPage({ params }: PageProps<"/[lang]/contribute/new">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang).form;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <Link href={href(lang, "/contribute")} className="inline-flex items-center gap-1.5 text-sm text-leaf hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t.back}
      </Link>
      <h1 className="display mt-4 text-3xl font-bold sm:text-4xl">{t.title}</h1>
      <p className="mt-2 max-w-[60ch] text-ink-soft">{t.intro}</p>
      <div className="mt-8">
        <SubmissionForm lang={lang} />
      </div>
    </div>
  );
}
