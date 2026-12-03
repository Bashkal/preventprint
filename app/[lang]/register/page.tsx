import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RegisterForm } from "@/components/AuthForms";
import { getDictionary, hasLocale } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[lang]/register">): Promise<Metadata> {
  const { lang } = await params;
  return {
    title: hasLocale(lang) ? getDictionary(lang).auth.registerTitle : "Create a team account",
    robots: { index: false },
  };
}

export default async function RegisterPage({ params }: PageProps<"/[lang]/register">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang).auth;
  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <h1 className="display text-3xl font-bold">{t.registerTitle}</h1>
      <p className="mt-2 text-ink-soft">{t.registerText}</p>
      <div className="mt-8">
        <RegisterForm lang={lang} />
      </div>
    </div>
  );
}
