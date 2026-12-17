"use server";

import { FEEDBACK_LIMITS, type FeedbackState } from "@/lib/feedback";
import { createPublicClient } from "@/lib/supabase/public";
import { getDictionary, hasLocale } from "@/lib/i18n";

/**
 * "Was this useful?" from the end of a blueprint page. Anonymous: only the answer, the optional comment,
 * the page language and the time are stored. RLS lets anyone insert; only team members can read.
 */
export async function sendFeedback(_: FeedbackState, fd: FormData): Promise<FeedbackState> {
  const l = String(fd.get("lang") ?? "");
  const lang = hasLocale(l) ? l : "en";
  const t = getDictionary(lang).feedback;

  // Bots fill every field; people never see this one
  if (String(fd.get("website") ?? "")) return { status: "sent" };

  const answer = String(fd.get("useful") ?? "");
  if (answer !== "yes" && answer !== "no") return { status: "error", message: t.chooseAnswer };
  const comment = String(fd.get("comment") ?? "").trim();
  if (comment.length > FEEDBACK_LIMITS.comment) return { status: "error", message: t.tooLong(FEEDBACK_LIMITS.comment) };

  try {
    const supabase = createPublicClient();
    const { data: bp, error: findError } = await supabase
      .from("blueprints")
      .select("id")
      .eq("slug", String(fd.get("slug") ?? ""))
      .maybeSingle<{ id: string }>();
    if (findError) throw findError;
    if (!bp) return { status: "error", message: t.failed };
    const { error } = await supabase
      .from("feedback")
      .insert({ blueprint_id: bp.id, useful: answer === "yes", comment: comment || null, lang });
    if (error) throw error;
  } catch (err) {
    console.error("Feedback insert failed:", err);
    return { status: "error", message: t.failed };
  }
  return { status: "sent" };
}
