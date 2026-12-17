import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Leaf } from "lucide-react";
import { Analytics } from "@vercel/analytics/next";
import { AccountMenu, SignInLinks } from "@/components/AccountMenu";
import { LanguageSwitch, LanguageSwitchFallback } from "@/components/LanguageSwitch";
import { LOCALES, getDictionary, hasLocale, href } from "@/lib/i18n";
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "../globals.css";

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = getDictionary(lang);
  return {
    title: { default: t.meta.title, template: "%s – PreventPrint" },
    description: t.meta.description,
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}`])) },
  };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);
  const nav = [
    { path: "/", label: t.nav.home },
    { path: "/blueprints", label: t.nav.blueprints },
    { path: "/safety", label: t.nav.safety },
    { path: "/contribute", label: t.nav.contribute },
  ];

  return (
    <html lang={lang} className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <header className="border-b border-rule bg-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 py-4 sm:px-6">
            <Link href={href(lang)} className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-logo text-white">
                <Leaf className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="display text-xl font-bold">PreventPrint</span>
            </Link>
            <nav className="order-3 flex w-full flex-wrap gap-x-6 gap-y-1 text-[15px] sm:order-none sm:w-auto">
              {nav.map((n) => (
                <Link key={n.path} href={href(lang, n.path)} className="font-medium text-ink hover:text-leaf">
                  {n.label}
                </Link>
              ))}
            </nav>
            <div className="flex items-center gap-3">
              <Suspense fallback={<LanguageSwitchFallback lang={lang} />}>
                <LanguageSwitch lang={lang} label={t.nav.language} />
              </Suspense>
              <Suspense fallback={<SignInLinks lang={lang} />}>
                <AccountMenu lang={lang} />
              </Suspense>
            </div>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="mt-16 border-t border-rule">
          <div className="mx-auto grid grid-cols-1 max-w-7xl gap-2 px-4 py-8 text-sm text-ink-soft sm:px-6 md:grid-cols-2">
            <p>{t.footer.about}</p>
            <p className="md:text-right">
              {t.footer.openSource}{" "}
              <a className="underline hover:text-ink" href="https://github.com/Bashkal/preventprint">
                GitHub
              </a>
            </p>
          </div>
        </footer>
        {/* Vercel Web Analytics: page views only, no cookies */}
        <Analytics />
      </body>
    </html>
  );
}
