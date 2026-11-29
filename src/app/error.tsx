"use client";

import Link from "next/link";

/**
 * Shown when a page fails. Deliberately says nothing about what went wrong:
 * details stay in the server logs (Next.js only sends a reference code here).
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 bg-paper px-6 py-16 text-center">
      <h1 className="font-display text-[32px] font-extrabold tracking-tight">Something went wrong</h1>
      <p className="max-w-md text-stone-600">Sorry, this page didn&apos;t load. Please try again in a moment.</p>
      {error.digest && <p className="text-xs text-stone-400">Reference: {error.digest}</p>}
      <div className="flex gap-3">
        <button onClick={reset} className="h-12 rounded-xl bg-ink px-5 font-semibold text-white hover:bg-stone-800">
          Try again
        </button>
        <Link href="/" className="flex h-12 items-center rounded-xl border border-stone-300 px-5 font-semibold">
          Go to the shop
        </Link>
      </div>
    </main>
  );
}
