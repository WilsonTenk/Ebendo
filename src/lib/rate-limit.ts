import { headers } from "next/headers";
import { isDemo } from "./catalog";
import { supabaseAdmin } from "./supabase/admin";

/**
 * Brute-force protection: IP rate limits and account lockout.
 *
 * Every attempt is logged in `auth_attempts` (migration 0008). Before an
 * attempt, checkBlocked() looks at recent ones and says whether to refuse it.
 * The numbers below were agreed with the owner on 2026-11-29.
 */

export type AttemptKind = "admin_login" | "mfa_verify" | "sms_send" | "sms_verify";

type Rule = {
  /** Count per visitor IP, or per account (email / phone). */
  scope: "ip" | "subject";
  /** This many counted attempts within `windowMin` minutes... */
  limit: number;
  windowMin: number;
  /** ...blocks further attempts for `lockMin` minutes. */
  lockMin: number;
  /** Count only failures (wrong password / code), or every attempt (SMS sends cost money). */
  count: "failures" | "all";
};

export const LIMITS: Record<AttemptKind, Rule[]> = {
  admin_login: [
    // Account lockout: 5 wrong passwords in 15 minutes locks that email for 15 minutes.
    { scope: "subject", limit: 5, windowMin: 15, lockMin: 15, count: "failures" },
    // IP limit: 10 failed logins in 15 minutes from one address blocks it for 15 minutes.
    { scope: "ip", limit: 10, windowMin: 15, lockMin: 15, count: "failures" },
  ],
  // Staff typing the 6-digit code from their authenticator app (migration 0009).
  // Same numbers as passwords: 5 wrong codes lock the account, 10 block the IP.
  mfa_verify: [
    { scope: "subject", limit: 5, windowMin: 15, lockMin: 15, count: "failures" },
    { scope: "ip", limit: 10, windowMin: 15, lockMin: 15, count: "failures" },
  ],
  // Customers asking for SMS codes (store credit, cancel plan, "text my reference").
  sms_send: [{ scope: "ip", limit: 10, windowMin: 15, lockMin: 15, count: "all" }],
  // Customers typing SMS codes.
  sms_verify: [{ scope: "ip", limit: 10, windowMin: 15, lockMin: 15, count: "failures" }],
};

const MIN = 60_000;

/**
 * The visitor's IP. On Vercel, x-forwarded-for is set by Vercel's edge (its
 * first entry is the real client), so it can't be faked by the visitor there.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || h.get("x-real-ip")?.trim() || "unknown";
}

/** When a rule's block ends (ms), given the counted attempt times (ascending), or null if not blocked. */
export function blockedUntil(times: number[], rule: Rule, now: number): number | null {
  let until = 0;
  for (let i = rule.limit - 1; i < times.length; i++) {
    // `limit` attempts within the window → blocked for lockMin after the last of them.
    if (times[i] - times[i - rule.limit + 1] <= rule.windowMin * MIN) until = Math.max(until, times[i] + rule.lockMin * MIN);
  }
  return until > now ? until : null;
}

export type BlockResult = { blocked: false } | { blocked: true; scope: "ip" | "subject"; minutes: number };

/** Should this attempt be refused? Checks every rule for the kind. */
export async function checkBlocked(kind: AttemptKind, ip: string, subject?: string | null): Promise<BlockResult> {
  if (isDemo) return { blocked: false };
  const db = supabaseAdmin();
  const now = Date.now();

  for (const rule of LIMITS[kind]) {
    const key = rule.scope === "ip" ? ip : subject;
    if (!key) continue;
    const since = new Date(now - (rule.windowMin + rule.lockMin) * MIN).toISOString();
    const { data, error } = await db
      .from("auth_attempts")
      .select("ok, created_at")
      .eq("kind", kind)
      .eq(rule.scope, key)
      .gte("created_at", since)
      .order("created_at", { ascending: true })
      .limit(1000);
    // Fail closed: if we can't check, we don't let the attempt through.
    if (error) throw new Error(`Login protection check failed: ${error.message}`);

    let rows = data ?? [];
    if (rule.count === "failures") {
      // A correct password or code clears the slate; only later failures count.
      const lastOk = rows.map((r) => r.ok).lastIndexOf(true);
      rows = rows.slice(lastOk + 1).filter((r) => !r.ok);
    }
    const until = blockedUntil(rows.map((r) => Date.parse(r.created_at)), rule, now);
    // Clamp: the DB clock can run a little ahead of this server.
    if (until) return { blocked: true, scope: rule.scope, minutes: Math.min(rule.lockMin, Math.max(1, Math.ceil((until - now) / MIN))) };
  }
  return { blocked: false };
}

/** Log an attempt. Now and then, also clears rows older than a day. */
export async function recordAttempt(kind: AttemptKind, ip: string, subject: string | null, ok: boolean) {
  if (isDemo) return;
  const db = supabaseAdmin();
  const { error } = await db.from("auth_attempts").insert({ kind, ip, subject, ok });
  if (error) console.error("Could not log attempt", error.message);
  if (Math.random() < 0.02) {
    await db.from("auth_attempts").delete().lt("created_at", new Date(Date.now() - 24 * 60 * MIN).toISOString());
  }
}

/** A sentence for the person who was blocked. */
export function blockedMessage(b: Extract<BlockResult, { blocked: true }>, what: "login" | "mfa" | "code") {
  const wait = `Please try again in ${b.minutes} ${b.minutes === 1 ? "minute" : "minutes"}.`;
  if (what === "mfa") {
    return b.scope === "subject"
      ? `Too many wrong codes for this account, so it's locked for now. ${wait}`
      : `Too many wrong codes from this network. ${wait}`;
  }
  if (what === "login") {
    return b.scope === "subject"
      ? `Too many wrong passwords for this account, so it's locked for now. ${wait}`
      : `Too many failed logins from this network. ${wait}`;
  }
  return `Too many attempts from this network. ${wait}`;
}
