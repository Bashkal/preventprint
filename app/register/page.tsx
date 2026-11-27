import type { Metadata } from "next";
import { RegisterForm } from "@/components/AuthForms";

export const metadata: Metadata = { title: "Create a team account", robots: { index: false } };

export default function RegisterPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <h1 className="display text-3xl font-bold">Create a team account</h1>
      <p className="mt-2 text-ink-soft">
        After you register, the team admin approves your account and assigns the sections you write. Until
        then you can sign in but not edit.
      </p>
      <div className="mt-8">
        <RegisterForm />
      </div>
    </div>
  );
}
