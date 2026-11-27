import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/AuthForms";

export const metadata: Metadata = { title: "Team sign in", robots: { index: false } };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <h1 className="display text-3xl font-bold">Team sign in</h1>
      <p className="mt-2 text-ink-soft">For PreventPrint team members who write and review blueprints.</p>
      <div className="mt-8">
        <Suspense>
          <Login searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function Login({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  return <LoginForm next={next} linkError={sp.error === "link"} />;
}
