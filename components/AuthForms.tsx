"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp, type AuthState } from "@/app/auth/actions";

export function LoginForm({ next, linkError }: { next?: string; linkError?: boolean }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, {
    error: linkError ? "That link has expired or was already used. Sign in with your password." : undefined,
  });
  return (
    <form action={action} className="card space-y-5 p-6 sm:p-8">
      <input type="hidden" name="next" value={next ?? "/team"} />
      {state.error && <Alert>{state.error}</Alert>}
      <Input label="Email" name="email" type="email" autoComplete="email" defaultValue={state.email} />
      <Input label="Password" name="password" type="password" autoComplete="current-password" />
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full bg-forest px-6 py-3 font-semibold text-white hover:bg-forest-2 disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <p className="text-center text-sm text-ink-soft">
        New to the team?{" "}
        <Link href="/register" className="font-semibold text-leaf hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(signUp, {});
  if (state.info) {
    return (
      <div className="card p-6 sm:p-8" role="status">
        <h2 className="text-xl font-bold">Check your email</h2>
        <p className="mt-2 text-ink-soft">{state.info}</p>
        <Link href="/login" className="mt-5 inline-block font-semibold text-leaf hover:underline">
          Go to sign in
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="card space-y-5 p-6 sm:p-8">
      {state.error && <Alert>{state.error}</Alert>}
      <Input label="Your name" name="name" autoComplete="name" defaultValue={state.name} hint="Shown to the team next to the sections you write." />
      <Input label="Email" name="email" type="email" autoComplete="email" defaultValue={state.email} />
      <Input label="Password" name="password" type="password" autoComplete="new-password" hint="At least 8 characters." />
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full bg-forest px-6 py-3 font-semibold text-white hover:bg-forest-2 disabled:opacity-60"
      >
        {pending ? "Creating account…" : "Create account"}
      </button>
      <p className="text-center text-sm text-ink-soft">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-leaf hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}

function Input({
  label,
  name,
  hint,
  ...rest
}: { label: string; name: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={name} className="block font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${name}-hint`} className="mt-0.5 text-sm text-ink-soft">
          {hint}
        </p>
      )}
      <input id={name} name={name} required aria-describedby={hint ? `${name}-hint` : undefined} className="input mt-2" {...rest} />
    </div>
  );
}

function Alert({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="rounded-xl border-l-4 border-safety bg-safety-tint p-4 text-[15px] font-medium">
      {children}
    </div>
  );
}
