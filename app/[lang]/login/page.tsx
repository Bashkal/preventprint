import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/AuthForms";
import { getDictionary, hasLocale, type Locale } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[lang]/login">): Promise<Metadata> {
  const { lang } = await params;
  return { title: hasLocale(lang) ? getDictionary(lang).auth.loginTitle : "Team sign in", robots: { index: false } };
}

export default async function LoginPage({ params, searchParams }: PageProps<"/[lang]/login">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang).auth;
  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <h1 className="display text-3xl font-bold">{t.loginTitle}</h1>
      <p className="mt-2 text-ink-soft">{t.loginText}</p>
      <div className="mt-8">
        <Suspense>
          <Login lang={lang} searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function Login({ lang, searchParams }: { lang: Locale; searchParams: PageProps<"/[lang]/login">["searchParams"] }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  return <LoginForm lang={lang} next={next} linkError={sp.error === "link"} />;
}
