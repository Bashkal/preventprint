import Link from "next/link";
import { getViewer } from "@/lib/team";
import { getDictionary, href, type Locale } from "@/lib/i18n";
import { AccountDropdown } from "./AccountDropdown";

/** Header corner: sign-in links for visitors, a profile menu for signed-in people. */
export async function AccountMenu({ lang }: { lang: Locale }) {
  let viewer = null;
  try {
    viewer = await getViewer();
  } catch {
    // Supabase unreachable or not configured: show the sign-in links
  }
  if (!viewer) return <SignInLinks lang={lang} />;
  return (
    <AccountDropdown
      lang={lang}
      name={viewer.name || viewer.email}
      email={viewer.email}
      approved={Boolean(viewer.member)}
      isAdmin={Boolean(viewer.member?.is_admin)}
    />
  );
}

export function SignInLinks({ lang }: { lang: Locale }) {
  const t = getDictionary(lang).account;
  return (
    <div className="flex items-center gap-2 text-sm font-semibold">
      <Link href={href(lang, "/login")} className="rounded-full px-3 py-2 text-white/90 hover:bg-white/10 hover:text-white">
        {t.signIn}
      </Link>
      <Link href={href(lang, "/register")} className="rounded-full px-3 py-2 text-white ring-1 ring-white/40 hover:bg-white/10">
        {t.register}
      </Link>
    </div>
  );
}
