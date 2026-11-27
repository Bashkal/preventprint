import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SubmissionForm } from "@/components/SubmissionForm";

export const metadata: Metadata = { title: "Write a blueprint" };

export default function NewBlueprintPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <Link href="/contribute" className="inline-flex items-center gap-1.5 text-sm text-leaf hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Contribution guide
      </Link>
      <h1 className="display mt-4 text-3xl font-bold sm:text-4xl">Write a blueprint</h1>
      <p className="mt-2 max-w-[60ch] text-ink-soft">
        Fill in what you know. Health risk and Limitations and safety are required; the team can help you
        complete the other sections before it is published.
      </p>
      <div className="mt-8">
        <SubmissionForm />
      </div>
    </div>
  );
}
