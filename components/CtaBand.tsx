import Link from "next/link";
import { ArrowRight, Leaf } from "lucide-react";
import { getDictionary, href, type Locale } from "@/lib/i18n";

export function CtaBand({ lang }: { lang: Locale }) {
  const t = getDictionary(lang).cta;
  return (
    <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6">
      <div className="hero-bg flex flex-col gap-6 rounded-[1.25rem] border border-rule px-6 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-10">
        <div className="flex items-center gap-5">
          <Leaf className="hidden h-12 w-12 shrink-0 text-logo sm:block" aria-hidden="true" />
          <div>
            <h2 className="display text-2xl font-bold">{t.title}</h2>
            <p className="mt-1 text-ink-soft">{t.text}</p>
          </div>
        </div>
        <Link
          href={href(lang, "/contribute")}
          className="inline-flex items-center gap-2 self-start rounded-full bg-forest px-6 py-3 font-semibold text-white hover:bg-forest-2 sm:self-auto"
        >
          {t.button}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
