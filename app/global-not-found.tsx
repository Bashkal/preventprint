// 404 for addresses outside /en and /tr that proxy.ts does not redirect (e.g. paths with a file extension).
import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/archivo/wdth.css";
import "./globals.css";

export const metadata: Metadata = { title: "404 – PreventPrint" };

export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body className="min-h-screen bg-bg">
        <main className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
          <h1 className="display text-3xl font-bold">This page does not exist · Bu sayfa yok</h1>
          <p className="mt-4 flex gap-6">
            <Link href="/en" className="text-leaf underline">
              PreventPrint (English)
            </Link>
            <Link href="/tr" className="text-leaf underline">
              PreventPrint (Türkçe)
            </Link>
          </p>
        </main>
      </body>
    </html>
  );
}
