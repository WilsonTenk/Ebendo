"use server";

import { redirect } from "next/navigation";
import { blockedMessage, checkBlocked, clientIp, recordAttempt } from "@/lib/rate-limit";
import { adminSession } from "@/lib/supabase/server";

/**
 * Second login step: check the 6-digit code from the staff member's
 * authenticator app. Used both to confirm a new authenticator (enrol) and at
 * every login (challenge). A correct code upgrades the session to AAL2.
 *
 * Wrong codes are rate-limited like passwords (src/lib/rate-limit.ts,
 * kind "mfa_verify"): 5 in 15 min locks the account, 10 blocks the IP.
 */
export async function verifyMfa(formData: FormData) {
  const fail = (msg: string): never => redirect("/admin/mfa?error=" + encodeURIComponent(msg));

  const { supabase, user, level } = await adminSession();
  if (level === "none") redirect("/admin/login");
  if (level === "full") redirect("/admin");

  const code = String(formData.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) fail("Enter the 6-digit code from your authenticator app");

  // The factor must be one of this staff member's own TOTP factors.
  const factorId = String(formData.get("factorId") ?? "");
  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  if (listError) fail("Could not check your authenticator. Please try again.");
  const totp = factors!.all.filter((f) => f.factor_type === "totp");
  // Once an authenticator is set up, only it counts: someone who only knows the
  // password can't enrol their own phone instead. (Supabase also enforces this.)
  const hasVerified = totp.some((f) => f.status === "verified");
  const factor = totp.find((f) => f.id === factorId && (!hasVerified || f.status === "verified"));
  if (!factor) fail("That set-up code has expired. Please scan the new QR code.");

  const email = user!.email!.toLowerCase();
  const ip = await clientIp();
  const block = await checkBlocked("mfa_verify", ip, email);
  if (block.blocked) fail(blockedMessage(block, "mfa"));

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor!.id, code });
  await recordAttempt("mfa_verify", ip, email, !error);
  if (error) {
    const after = await checkBlocked("mfa_verify", ip, email);
    fail(after.blocked ? blockedMessage(after, "mfa") : "That code is not right. Check your app and try again.");
  }
  redirect("/admin");
}
