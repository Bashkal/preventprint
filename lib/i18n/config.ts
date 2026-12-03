// Languages of the site. Safe to import anywhere (client, server, proxy).

export const LOCALES = ["en", "tr"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
/** Remembers the visitor's last language; set by proxy.ts whenever a /en or /tr page is opened. */
export const LOCALE_COOKIE = "NEXT_LOCALE";

export function hasLocale(value: string | undefined | null): value is Locale {
  return LOCALES.includes(value as Locale);
}

/** Link inside the site for a language: href("tr", "/blueprints") -> "/tr/blueprints" */
export function href(lang: Locale, path = "/") {
  const p = path.startsWith("/") ? path : `/${path}`;
  return p === "/" ? `/${lang}` : `/${lang}${p}`;
}

/** Swap the language prefix of a path: "/en/safety" -> "/tr/safety" */
export function switchLocalePath(pathname: string, to: Locale) {
  const parts = pathname.split("/");
  if (hasLocale(parts[1])) parts[1] = to;
  else parts.splice(1, 0, to);
  return parts.join("/") || `/${to}`;
}

const INTL: Record<Locale, string> = { en: "en-GB", tr: "tr-TR" };

/** 1500 -> "1,500" (en) / "1.500" (tr) */
export function formatNumber(n: number, lang: Locale) {
  return n.toLocaleString(INTL[lang], { maximumFractionDigits: 2 });
}

/** "2026-11-27" -> "27 Nov 2026" (en) / "27 Kas 2026" (tr) */
export function formatDate(isoDate: string, lang: Locale) {
  return new Date(`${isoDate.slice(0, 10)}T00:00:00Z`).toLocaleDateString(INTL[lang], {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatDateTime(iso: string, lang: Locale) {
  return new Date(iso).toLocaleString(INTL[lang], { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" });
}
