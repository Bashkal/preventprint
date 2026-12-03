import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { hasLocale } from "@/lib/i18n/config";

// Opened from the confirmation email: turns the one-time code into a session.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const l = request.nextUrl.searchParams.get("lang");
  const lang = hasLocale(l) ? l : "en";
  const target = request.nextUrl.clone();
  target.search = "";

  if (code) {
    const supabase = await createServerSupabase();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      target.pathname = `/${lang}/team`;
      return NextResponse.redirect(target);
    }
  }
  target.pathname = `/${lang}/login`;
  target.searchParams.set("error", "link");
  return NextResponse.redirect(target);
}
