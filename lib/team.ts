// Server-only helpers for the team area. Do not import in client components.

import { redirect } from "next/navigation";
import type { SectionType } from "./blueprints";
import { createServerSupabase } from "./supabase/server";
import { href, type Locale } from "./i18n";

export type TeamMember = {
  user_id: string;
  display_name: string;
  is_admin: boolean;
  sections: SectionType[];
};

export type Viewer = {
  userId: string;
  email: string;
  name: string;
  /** null while the account waits for approval */
  member: TeamMember | null;
};

/** The signed-in person, or a redirect to the sign-in page (path is inside /team, without the language). */
export async function requireViewer(lang: Locale = "en", path = "/team"): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect(`${href(lang, "/login")}?next=${encodeURIComponent(href(lang, path))}`);
  return viewer;
}

/** The signed-in person, or null for visitors. Never redirects. */
export async function getViewer(): Promise<Viewer | null> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const [{ data: profile }, { data: member }] = await Promise.all([
    supabase.from("profiles").select("display_name, email").eq("user_id", userId).maybeSingle(),
    supabase
      .from("team_members")
      .select("user_id, display_name, is_admin, sections")
      .eq("user_id", userId)
      .maybeSingle<TeamMember>(),
  ]);

  return {
    userId,
    email: profile?.email ?? String(data?.claims?.email ?? ""),
    name: member?.display_name ?? profile?.display_name ?? "",
    member: member ?? null,
  };
}

export function canEdit(viewer: Viewer, section: SectionType) {
  return Boolean(viewer.member && (viewer.member.is_admin || viewer.member.sections.includes(section)));
}
