"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, LogOut, PencilLine, ShieldCheck } from "lucide-react";
import { signOut } from "@/app/auth/actions";
import { getDictionary, href, type Locale } from "@/lib/i18n";

export function AccountDropdown({
  lang,
  name,
  email,
  approved,
  isAdmin,
}: {
  lang: Locale;
  name: string;
  email: string;
  approved: boolean;
  isAdmin: boolean;
}) {
  const t = getDictionary(lang).account;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toLocaleUpperCase(lang))
    .join("");

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item = "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[15px] text-ink hover:bg-mint";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2.5 text-white hover:bg-white/10"
      >
        <span className="grid h-8 w-8 place-items-center rounded-full bg-mint-strong text-sm font-bold text-forest">
          {initials || "?"}
        </span>
        <span className="hidden max-w-[10rem] truncate text-sm font-semibold sm:block">{name}</span>
        <ChevronDown className="h-4 w-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 z-30 mt-2 w-64 rounded-2xl border border-rule bg-card p-2 text-ink shadow-lg"
        >
          <div className="px-3 py-2">
            <p className="truncate font-semibold">{name}</p>
            <p className="truncate text-sm text-ink-soft">{email}</p>
            {!approved && <p className="mt-1 text-sm font-medium text-safety">{t.waiting}</p>}
            {isAdmin && <p className="mt-1 text-sm font-medium text-leaf">{t.admin}</p>}
          </div>
          <div className="my-1 border-t border-rule" />
          <Link href={href(lang, "/team")} role="menuitem" className={item} onClick={() => setOpen(false)}>
            <PencilLine className="h-4 w-4 text-leaf" aria-hidden="true" />
            {approved ? t.mySections : t.accountStatus}
          </Link>
          {isAdmin && (
            <Link href={href(lang, "/team/members")} role="menuitem" className={item} onClick={() => setOpen(false)}>
              <ShieldCheck className="h-4 w-4 text-leaf" aria-hidden="true" />
              {t.adminPanel}
            </Link>
          )}
          <div className="my-1 border-t border-rule" />
          <form action={signOut}>
            <input type="hidden" name="lang" value={lang} />
            <button type="submit" role="menuitem" className={`${item} w-full text-left`}>
              <LogOut className="h-4 w-4 text-ink-soft" aria-hidden="true" />
              {t.signOut}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
