"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { getDictionary, hasLocale, href, type Locale } from "@/lib/i18n";

export type AuthState = { error?: string; info?: string; email?: string; name?: string };

const langOf = (fd: FormData): Locale => {
  const l = String(fd.get("lang") ?? "");
  return hasLocale(l) ? l : "en";
};

/** Only redirect into this site's team area after signing in */
const safeNext = (value: FormDataEntryValue | null, lang: Locale) => {
  const next = String(value ?? "");
  return /^\/(en|tr)\/team(\/|$)/.test(next) ? next : href(lang, "/team");
};

export async function signIn(_: AuthState, fd: FormData): Promise<AuthState> {
  const lang = langOf(fd);
  const e = getDictionary(lang).auth.errors;
  const email = String(fd.get("email") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  if (!email || !password) return { error: e.missing, email };

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const msg =
      error.code === "email_not_confirmed" ? e.confirm : error.code === "invalid_credentials" ? e.wrong : e.unreachable;
    return { error: msg, email };
  }
  redirect(safeNext(fd.get("next"), lang));
}

export async function signUp(_: AuthState, fd: FormData): Promise<AuthState> {
  const lang = langOf(fd);
  const e = getDictionary(lang).auth.errors;
  const name = String(fd.get("name") ?? "").trim();
  const email = String(fd.get("email") ?? "").trim();
  const password = String(fd.get("password") ?? "");

  if (name.length < 2 || name.length > 80) return { error: e.name, email, name };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: e.email, email, name };
  if (password.length < 8) return { error: e.password, email, name };

  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: name }, emailRedirectTo: `${origin}/auth/callback?lang=${lang}` },
  });
  if (error) {
    const msg = /already|registered/i.test(error.message)
      ? e.exists
      : /signups not allowed|disabled/i.test(error.message)
        ? e.closed
        : e.failed(error.message);
    return { error: msg, email, name };
  }
  // With email confirmation on, there is no session until the link is opened
  if (!data.session) return { info: e.sentLink(email), email, name };
  redirect(href(lang, "/team"));
}

export async function signOut(fd: FormData) {
  const lang = langOf(fd);
  const supabase = await createServerSupabase();
  await supabase.auth.signOut();
  redirect(href(lang));
}
