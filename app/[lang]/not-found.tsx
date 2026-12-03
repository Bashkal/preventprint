"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { getDictionary, hasLocale, href } from "@/lib/i18n";

// not-found files do not receive params, so the language is read from the URL on the client
export default function NotFound() {
  const params = useParams<{ lang?: string }>();
  const lang = hasLocale(params?.lang) ? params.lang : "en";
  const t = getDictionary(lang).notFound;
  return (
    <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <h1 className="display text-3xl font-bold">{t.title}</h1>
      <p className="mt-2 text-ink-soft">{t.text}</p>
      <Link href={href(lang, "/blueprints")} className="mt-6 inline-block text-leaf underline">
        {t.link}
      </Link>
    </div>
  );
}
