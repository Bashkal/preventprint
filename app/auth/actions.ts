"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";

export type AuthState = { error?: string; info?: string; email?: string; name?: string };

const safeNext = (value: FormDataEntryValue | null) => {
  const next = String(value ?? "");
  return next.startsWith("/team") ? next : "/team";
};

export async function signIn(_: AuthState, fd: FormData): Promise<AuthState> {
  const email = String(fd.get("email") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", email };

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const msg =
      error.code === "email_not_confirmed"
        ? "Confirm your email first: open the link we sent you, then sign in."
        : error.code === "invalid_credentials"
          ? "Email or password is wrong."
          : "Sign-in is not reachable right now. Try again in a minute.";
    return { error: msg, email };
  }
  redirect(safeNext(fd.get("next")));
}

export async function signUp(_: AuthState, fd: FormData): Promise<AuthState> {
  const name = String(fd.get("name") ?? "").trim();
  const email = String(fd.get("email") ?? "").trim();
  const password = String(fd.get("password") ?? "");

  if (name.length < 2 || name.length > 80) return { error: "Enter your name (2 to 80 characters).", email, name };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Enter a valid email address.", email, name };
  if (password.length < 8) return { error: "Use a password of at least 8 characters.", email, name };

  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: name }, emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error) {
    const msg = /already|registered/i.test(error.message)
      ? "An account with this email already exists. Sign in instead."
      : /signups not allowed|disabled/i.test(error.message)
        ? "Registration is closed right now. Ask the team admin."
        : `Registration failed: ${error.message}`;
    return { error: msg, email, name };
  }
  // With email confirmation on, there is no session until the link is opened
  if (!data.session) {
    return { info: `We sent a confirmation link to ${email}. Open it, then sign in.`, email, name };
  }
  redirect("/team");
}

export async function signOut() {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut();
  redirect("/");
}
