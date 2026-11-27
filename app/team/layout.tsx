import type { Metadata } from "next";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/auth/actions";

export const metadata: Metadata = { title: "Team", robots: { index: false } };

export default function TeamLayout({ children }: LayoutProps<"/team">) {
  return (
    <>
      <div className="border-b border-rule bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <nav className="flex gap-5 text-[15px] font-medium">
            <Link href="/team" className="text-ink hover:text-leaf">
              Team blueprints
            </Link>
            <Link href="/team/members" className="text-ink hover:text-leaf">
              Admin panel
            </Link>
          </nav>
          <form action={signOut}>
            <button type="submit" className="inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          </form>
        </div>
      </div>
      {children}
    </>
  );
}
