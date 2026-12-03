import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/auth/actions";
import { getDictionary, hasLocale, href } from "@/lib/i18n";

export const metadata: Metadata = { robots: { index: false } };

export default async function TeamLayout({ children, params }: LayoutProps<"/[lang]/team">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);
  return (
    <>
      <div className="border-b border-rule bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <nav className="flex gap-5 text-[15px] font-medium">
            <Link href={href(lang, "/team")} className="text-ink hover:text-leaf">
              {t.team.nav.blueprints}
            </Link>
            <Link href={href(lang, "/team/submissions")} className="text-ink hover:text-leaf">
              {t.team.nav.submissions}
            </Link>
            <Link href={href(lang, "/team/members")} className="text-ink hover:text-leaf">
              {t.team.nav.admin}
            </Link>
          </nav>
          <form action={signOut}>
            <input type="hidden" name="lang" value={lang} />
            <button type="submit" className="inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {t.account.signOut}
            </button>
          </form>
        </div>
      </div>
      {children}
    </>
  );
}
