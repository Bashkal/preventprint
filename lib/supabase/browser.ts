import { createBrowserClient } from "@supabase/ssr";

/** Supabase client in the browser, signed in with the same session as the server (cookies). */
export function createBrowserSupabase() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
