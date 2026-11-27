"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { MEDIA, SECTIONS, SETTINGS, type SectionType } from "@/lib/blueprints";
import { createServerSupabase } from "@/lib/supabase/server";
import { requireViewer } from "@/lib/team";

export type FormState = { ok?: boolean; error?: string; message?: string; at?: number };

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const isSection = (s: string): s is SectionType => SECTIONS.some((x) => x.type === s);

function refreshPublic(slug: string) {
  updateTag("blueprints");
  updateTag(`blueprint:${slug}`);
}

/** Saves one section in English and, optionally, Turkish. RLS allows only the section's owners. */
export async function saveSection(_: FormState, fd: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const blueprintId = str(fd, "blueprintId");
  const slug = str(fd, "slug");
  const sectionType = str(fd, "sectionType");
  if (!isSection(sectionType) || !blueprintId) return { error: "Something is missing. Reload the page and try again." };

  const supabase = await createServerSupabase();
  for (const lang of ["en", "tr"] as const) {
    const content = String(fd.get(lang) ?? "").replace(/\r\n/g, "\n").trim();
    if (content.length > 20000) return { error: "This section is too long (over 20,000 characters)." };
    const { error } = content
      ? await supabase.from("blueprint_sections").upsert(
          { blueprint_id: blueprintId, section_type: sectionType, lang, content, is_manual: true, updated_by: viewer.userId },
          { onConflict: "blueprint_id,section_type,lang" },
        )
      : await supabase
          .from("blueprint_sections")
          .delete()
          .match({ blueprint_id: blueprintId, section_type: sectionType, lang });
    if (error) {
      return {
        error: /row-level security/i.test(error.message)
          ? "You can only edit the sections assigned to you."
          : `Could not save: ${error.message}`,
      };
    }
  }
  refreshPublic(slug);
  return { ok: true, message: "Saved", at: Date.now() };
}

/** Admin: blueprint details and status. */
export async function saveDetails(_: FormState, fd: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  if (!viewer.member?.is_admin) return { error: "Only admins can change blueprint details." };

  const id = str(fd, "blueprintId");
  const slug = str(fd, "slug");
  const titleEn = str(fd, "title_en");
  const titleTr = str(fd, "title_tr");
  const summaryEn = str(fd, "summary_en");
  const medium = str(fd, "medium");
  const settings = fd.getAll("settings").map(String).filter((s) => SETTINGS.some((x) => x.id === s));
  const costText = str(fd, "cost").replace(/[.\s]/g, "").replace(",", ".");
  const due = str(fd, "due");
  const status = str(fd, "status");
  const highlights = str(fd, "highlights_en")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  if (titleEn.length < 3) return { error: "The English title is required." };
  if (!MEDIA.some((m) => m.id === medium)) return { error: "Choose a medium." };
  if (settings.length === 0) return { error: "Choose at least one setting." };
  if (!["draft", "in_review", "published"].includes(status)) return { error: "Choose a status." };
  const cost = costText ? Number(costText) : null;
  if (cost !== null && (!Number.isFinite(cost) || cost < 0)) return { error: "Cost must be a number in TL." };
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return { error: "Use a valid target date." };

  const supabase = await createServerSupabase();
  const { error } = await supabase
    .from("blueprints")
    .update({
      title: titleTr ? { en: titleEn, tr: titleTr } : { en: titleEn },
      summary: { en: summaryEn },
      medium,
      setting: settings,
      cost_try: cost,
      due: due || null,
      status,
      highlights: { en: highlights },
    })
    .eq("id", id);
  if (error) {
    const m = error.message.match(/only (\d) of 6 sections/);
    return {
      error: m ? `It cannot be published yet: only ${m[1]} of 6 sections are written.` : `Could not save: ${error.message}`,
    };
  }
  refreshPublic(slug);
  return { ok: true, message: "Details saved", at: Date.now() };
}

/** Admin: start a new, empty draft blueprint. */
export async function createBlueprint(_: FormState, fd: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  if (!viewer.member?.is_admin) return { error: "Only admins can create blueprints." };

  const title = str(fd, "title");
  const medium = str(fd, "medium");
  if (title.length < 3) return { error: "Give the blueprint a title." };
  if (!MEDIA.some((m) => m.id === medium)) return { error: "Choose a medium." };

  const slug = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/ı/g, "i")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  if (!slug) return { error: "Use letters or numbers in the title." };

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("blueprints").insert({
    slug,
    title: { en: title },
    summary: { en: "" },
    medium,
    setting: ["home"],
  });
  if (error) {
    return { error: /duplicate|unique/i.test(error.message) ? "A blueprint with this title already exists." : error.message };
  }
  updateTag("blueprints");
  redirect(`/team/blueprints/${slug}`);
}

/** Admin: approve someone or change their sections and role. */
export async function saveMember(_: FormState, fd: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  if (!viewer.member?.is_admin) return { error: "Only admins can manage the team." };

  const userId = str(fd, "userId");
  const displayName = str(fd, "displayName");
  const sections = fd.getAll("sections").map(String).filter(isSection);
  const isAdmin = fd.get("isAdmin") === "on";
  if (displayName.length < 2) return { error: "Enter a name." };
  if (userId === viewer.userId && !isAdmin) return { error: "You cannot remove your own admin rights." };

  const supabase = await createServerSupabase();
  const { error } = await supabase
    .from("team_members")
    .upsert({ user_id: userId, display_name: displayName, sections, is_admin: isAdmin }, { onConflict: "user_id" });
  if (error) return { error: `Could not save: ${error.message}` };
  return { ok: true, message: "Saved", at: Date.now() };
}

/** Admin: take someone off the team. Their account stays; they can no longer edit. */
export async function removeMember(fd: FormData) {
  const viewer = await requireViewer();
  if (!viewer.member?.is_admin) return;
  const userId = str(fd, "userId");
  if (userId === viewer.userId) return;
  const supabase = await createServerSupabase();
  await supabase.from("team_members").delete().eq("user_id", userId);
  redirect("/team/members");
}
