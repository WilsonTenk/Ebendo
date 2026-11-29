import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ErrorNote } from "@/components/ErrorNote";
import { adminSession } from "@/lib/supabase/server";
import { logout } from "../actions";
import { verifyMfa } from "./actions";

export const metadata: Metadata = { title: "Two-step login", robots: { index: false } };
export const dynamic = "force-dynamic";

const field =
  "h-[60px] rounded-xl border border-stone-300 bg-white px-3.5 text-center font-display text-[28px] font-extrabold tracking-[0.3em] focus:border-ink focus:outline-none";

/**
 * Second login step for staff (Supabase Auth MFA, TOTP).
 *  - First time: show a QR code to scan with an authenticator app, then confirm with a code.
 *  - After that: ask for the 6-digit code at every login.
 * Middleware only lets a correct-password (AAL1) admin session reach this page.
 */
export default async function AdminMfa({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { supabase, level } = await adminSession();
  if (level === "none") redirect("/admin/login");
  if (level === "full") redirect("/admin");

  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  if (listError) throw new Error("Could not load two-step login");
  const totp = factors.all.filter((f) => f.factor_type === "totp");
  const verified = totp.find((f) => f.status === "verified");

  let enrol: { factorId: string; qr: string; secret: string } | null = null;
  if (!verified) {
    // Start a fresh set-up each visit; remove half-finished ones so they don't pile up.
    for (const f of totp) await supabase.auth.mfa.unenroll({ factorId: f.id });
    const { data, error: enrolError } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      issuer: "Ebendo admin",
      friendlyName: `Authenticator ${new Date().toISOString()}`,
    });
    if (enrolError) throw new Error("Could not start two-step set-up: " + enrolError.message);
    enrol = { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-ink px-4 py-10">
      <div className="flex w-full max-w-[440px] flex-col gap-5 rounded-3xl bg-paper px-6 py-8 md:px-9 md:py-10">
        <p className="font-display text-2xl font-extrabold tracking-tight">
          ebendo<span className="text-accent">.</span>{" "}
          <span className="font-sans text-sm font-medium tracking-normal text-stone-500">shop admin</span>
        </p>

        {enrol ? (
          <>
            <h1 className="font-display text-[28px] font-extrabold leading-tight tracking-tight">Set up two-step login</h1>
            <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[15px] text-stone-700">
              <li>Install an authenticator app on your phone (Google Authenticator, Microsoft Authenticator or Authy).</li>
              <li>In the app, add an account and scan this code.</li>
              <li>Type the 6-digit code the app shows.</li>
            </ol>
            {/* Supabase returns the QR code as an SVG data URL. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={enrol.qr} alt="QR code for your authenticator app" width={200} height={200} className="mx-auto rounded-xl border border-stone-200 bg-white p-2" />
            <details className="text-sm text-stone-600">
              <summary className="cursor-pointer font-semibold">Can&apos;t scan? Type this key instead</summary>
              <code className="mt-2 block break-all rounded-lg bg-white px-3 py-2 font-mono text-[13px]">{enrol.secret}</code>
            </details>
          </>
        ) : (
          <>
            <h1 className="font-display text-[28px] font-extrabold leading-tight tracking-tight">Enter your code</h1>
            <p className="text-[15px] text-stone-700">Open your authenticator app and type the 6-digit code for Ebendo admin.</p>
          </>
        )}

        <form action={verifyMfa} className="flex flex-col gap-4">
          <ErrorNote message={error} />
          <input type="hidden" name="factorId" value={enrol?.factorId ?? verified!.id} />
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            6-digit code
            <input
              name="code"
              required
              inputMode="numeric"
              pattern="[0-9 ]{6,7}"
              maxLength={7}
              autoComplete="one-time-code"
              autoFocus
              className={field}
            />
          </label>
          <button className="h-[54px] rounded-xl bg-brand text-base font-semibold text-white hover:opacity-90">
            {enrol ? "Turn on two-step login" : "Continue"}
          </button>
        </form>
        <form action={logout} className="text-center">
          <button className="text-sm font-semibold text-stone-500 hover:text-ink">Log out</button>
        </form>
        <p className="text-center text-[13px] text-stone-500">Lost your phone? Ask the shop owner to reset your two-step login.</p>
      </div>
    </main>
  );
}
