"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { LOCALES, switchLocalePath, type Locale } from "@/lib/i18n/config";

/** EN | TR in the header. Keeps the current page and its filters; proxy.ts remembers the choice. */
export function LanguageSwitch({ lang, label }: { lang: Locale; label: string }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  return (
    <nav aria-label={label} className="flex items-center rounded-full bg-white/10 p-0.5 text-xs font-bold">
      {LOCALES.map((l) => (
        <Link
          key={l}
          href={`${switchLocalePath(pathname, l)}${search ? `?${search}` : ""}`}
          hrefLang={l}
          lang={l}
          aria-current={l === lang ? "true" : undefined}
          className={`rounded-full px-2.5 py-1.5 uppercase ${
            l === lang ? "bg-mint-strong text-forest" : "text-white/80 hover:text-white"
          }`}
        >
          {l}
        </Link>
      ))}
    </nav>
  );
}

/** Same links without the current query string; shown while the switch above loads. */
export function LanguageSwitchFallback({ lang }: { lang: Locale }) {
  return (
    <span className="flex items-center rounded-full bg-white/10 p-0.5 text-xs font-bold" aria-hidden="true">
      {LOCALES.map((l) => (
        <span key={l} className={`rounded-full px-2.5 py-1.5 uppercase ${l === lang ? "bg-mint-strong text-forest" : "text-white/80"}`}>
          {l}
        </span>
      ))}
    </span>
  );
}
