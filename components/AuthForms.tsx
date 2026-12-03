"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp, type AuthState } from "@/app/auth/actions";
import { getDictionary, href, type Locale } from "@/lib/i18n";

export function LoginForm({ lang, next, linkError }: { lang: Locale; next?: string; linkError?: boolean }) {
  const t = getDictionary(lang).auth;
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, {
    error: linkError ? t.errors.linkExpired : undefined,
  });
  return (
    <form action={action} className="card space-y-5 p-6 sm:p-8">
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="next" value={next ?? href(lang, "/team")} />
      {state.error && <Alert>{state.error}</Alert>}
      <Input label={t.email} name="email" type="email" autoComplete="email" defaultValue={state.email} />
      <Input label={t.password} name="password" type="password" autoComplete="current-password" />
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full bg-forest px-6 py-3 font-semibold text-white hover:bg-forest-2 disabled:opacity-60"
      >
        {pending ? t.signingIn : t.signIn}
      </button>
      <p className="text-center text-sm text-ink-soft">
        {t.newHere}{" "}
        <Link href={href(lang, "/register")} className="font-semibold text-leaf hover:underline">
          {t.createLink}
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm({ lang }: { lang: Locale }) {
  const t = getDictionary(lang).auth;
  const [state, action, pending] = useActionState<AuthState, FormData>(signUp, {});
  if (state.info) {
    return (
      <div className="card p-6 sm:p-8" role="status">
        <h2 className="text-xl font-bold">{t.checkEmail}</h2>
        <p className="mt-2 text-ink-soft">{state.info}</p>
        <Link href={href(lang, "/login")} className="mt-5 inline-block font-semibold text-leaf hover:underline">
          {t.goSignIn}
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="card space-y-5 p-6 sm:p-8">
      <input type="hidden" name="lang" value={lang} />
      {state.error && <Alert>{state.error}</Alert>}
      <Input label={t.name} name="name" autoComplete="name" defaultValue={state.name} hint={t.nameHint} />
      <Input label={t.email} name="email" type="email" autoComplete="email" defaultValue={state.email} />
      <Input label={t.password} name="password" type="password" autoComplete="new-password" hint={t.passwordHint} />
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full bg-forest px-6 py-3 font-semibold text-white hover:bg-forest-2 disabled:opacity-60"
      >
        {pending ? t.creating : t.create}
      </button>
      <p className="text-center text-sm text-ink-soft">
        {t.haveAccount}{" "}
        <Link href={href(lang, "/login")} className="font-semibold text-leaf hover:underline">
          {t.signInLink}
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
