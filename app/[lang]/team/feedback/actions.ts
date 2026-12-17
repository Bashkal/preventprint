"use server";

import { refresh } from "next/cache";
import { createServerSupabase } from "@/lib/supabase/server";
import { requireViewer } from "@/lib/team";
import { getDictionary, hasLocale, type Locale } from "@/lib/i18n";

export type FeedbackInboxState = { error?: string; ok?: boolean };

/** Admin: delete one feedback entry (e.g. spam). */
export async function deleteFeedback(_: FeedbackInboxState, fd: FormData): Promise<FeedbackInboxState> {
  const l = String(fd.get("lang") ?? "");
  const ui: Locale = hasLocale(l) ? l : "en";
  const a = getDictionary(ui).actions;
  const viewer = await requireViewer(ui, "/team/feedback");
  if (!viewer.member?.is_admin) return { error: a.adminOnly };

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("feedback").delete().eq("id", String(fd.get("id") ?? ""));
  if (error) return { error: a.couldNotSave(error.message) };
  refresh();
  return { ok: true };
}
