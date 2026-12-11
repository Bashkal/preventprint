import { connection, NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";

/**
 * Daily ping so the free Supabase project is not paused after a week without activity
 * (matters over the holidays). Called by Vercel Cron (see vercel.json).
 * When CRON_SECRET is set in Vercel, only requests carrying it are served.
 */
export async function GET(request: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const { data, error } = await createPublicClient().from("blueprints").select("slug").limit(1);
  if (error) {
    console.error("Keep-alive query failed:", error.message);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, rows: data?.length ?? 0, at: new Date().toISOString() });
}
