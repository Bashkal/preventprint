import Link from "next/link";
import { getViewer } from "@/lib/team";
import { AccountDropdown } from "./AccountDropdown";

/** Header corner: sign-in links for visitors, a profile menu for signed-in people. */
export async function AccountMenu() {
  let viewer = null;
  try {
    viewer = await getViewer();
  } catch {
    // Supabase unreachable or not configured: show the sign-in links
  }
  if (!viewer) return <SignInLinks />;
  return (
    <AccountDropdown
      name={viewer.name || viewer.email}
      email={viewer.email}
      approved={Boolean(viewer.member)}
      isAdmin={Boolean(viewer.member?.is_admin)}
    />
  );
}

export function SignInLinks() {
  return (
    <div className="flex items-center gap-2 text-sm font-semibold">
      <Link href="/login" className="rounded-full px-3 py-2 text-white/90 hover:bg-white/10 hover:text-white">
        Sign in
      </Link>
      <Link href="/register" className="rounded-full px-3 py-2 text-white ring-1 ring-white/40 hover:bg-white/10">
        Register
      </Link>
    </div>
  );
}
