import crypto from "node:crypto";
import { rules, siteUrl } from "@/lib/config";
import { formatGHS } from "@/lib/money";
import { balance, expectedPaidBy, type Plan } from "@/lib/plans";
import { sendSms } from "@/lib/sms";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type Row = Plan & { customers: { full_name: string; phone: string }; products: { name: string } };

const DAY = 86_400_000;
/** Ghana is on UTC all year, so UTC dates are shop dates. */
const dayString = (d: Date) => d.toISOString().slice(0, 10);
const feePct = (f: number) => `${Math.round(f * 100)}%`;

/**
 * Runs daily at 09:00 (see vercel.json). It:
 *  1. drops plans whose first payment never came (48 hours);
 *  2. ends plans still unpaid once the end date AND the grace period
 *     (rules.graceDays) have passed: the item goes back into stock and what
 *     was paid becomes store credit minus the admin fee (rules.forfeitFeeFraction);
 *  3. on the day after the end date, tells the customer how long the grace lasts;
 *  4. warns customers 7 days and 1 day before their end date;
 *  5. reminds customers who are behind an even payment pace (at most weekly).
 * Vercel Cron calls it with `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(req: Request) {
  // Timing-safe compare, so the secret can't be guessed a character at a time.
  const secret = process.env.CRON_SECRET;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret ?? ""}`);
  if (!secret || got.length !== want.length || !crypto.timingSafeEqual(got, want)) {
    return new Response("unauthorised", { status: 401 });
  }

  const db = supabaseAdmin();
  const now = new Date();

  async function text(plan: Row, message: string) {
    const result = await sendSms(plan.customers.phone, message);
    await db.from("reminders").insert({ plan_id: plan.id, channel: "sms", message, ok: result.ok, error: result.error ?? null });
    return result.ok;
  }

  // 1. Drop plans with no first payment (nothing paid, nothing reserved).
  const cutoff = new Date(now.getTime() - rules.pendingExpiryHours * 3600_000).toISOString();
  const { count: dropped } = await db
    .from("plans")
    .update({ status: "cancelled", ended_reason: "no_deposit", ended_at: now.toISOString() }, { count: "exact" })
    .eq("status", "pending_deposit")
    .lt("created_at", cutoff);

  // 2. End plans whose end date + grace period has passed.
  const graceCutoff = dayString(new Date(now.getTime() - rules.graceDays * DAY)); // end dates before this are out of grace
  const { data: expired, error: expErr } = await db
    .from("plans")
    .select("*, customers(full_name, phone), products(name)")
    .eq("status", "active")
    .lt("due_date", graceCutoff)
    .returns<Row[]>();
  if (expErr) throw expErr;
  let ended = 0;
  for (const plan of expired ?? []) {
    const { data, error } = await db.rpc("end_plan", {
      p_plan_id: plan.id,
      p_reason: "expired",
      p_by: null,
      p_fee_fraction: rules.forfeitFeeFraction,
    });
    if (error) {
      console.error(`end_plan failed for ${plan.ref}`, error);
      continue;
    }
    const result = data as { ended: boolean; plan: Plan };
    if (!result.ended) continue;
    ended++;
    const fee = result.plan.admin_fee > 0 ? ` (after the ${formatGHS(result.plan.admin_fee)} admin fee)` : "";
    await text(
      plan,
      `Ebendo: plan ${plan.ref} for ${plan.products.name} wasn't fully paid by the end of the grace period, so the item is back on sale. ${formatGHS(result.plan.credited_amount)} is now your store credit${fee}. Use it on any item: ${siteUrl}/credit`,
    );
  }

  // 3–5. Grace notices, warnings before the end date, and catch-up reminders.
  const { data: plans, error } = await db
    .from("plans")
    .select("*, customers(full_name, phone), products(name)")
    .eq("status", "active")
    .returns<Row[]>();
  if (error) throw error;

  const remindBefore = now.getTime() - rules.reminderIntervalDays * DAY;
  const in7 = dayString(new Date(now.getTime() + 7 * DAY));
  const in1 = dayString(new Date(now.getTime() + 1 * DAY));
  const yesterday = dayString(new Date(now.getTime() - DAY));
  let warned = 0;
  let reminded = 0;

  for (const plan of plans ?? []) {
    const firstName = plan.customers.full_name.split(" ")[0];
    const left = formatGHS(balance(plan));
    const link = `${siteUrl}/plan/${plan.ref}`;
    let message: string | null = null;

    if (plan.due_date === yesterday) {
      // End date just passed: the grace period starts.
      const lastDay = dayString(new Date(new Date(plan.due_date).getTime() + rules.graceDays * DAY));
      message = `Hi ${firstName}, your Ebendo plan for ${plan.products.name} passed its end date. You have ${rules.graceDays} days (until ${lastDay}) to pay the ${left} left and keep it. After that it goes back on sale and what you paid becomes store credit, minus a ${feePct(rules.forfeitFeeFraction)} admin fee. Pay here or with cash at the shop: ${link}`;
      if (await text(plan, message)) warned++;
    } else if (plan.due_date === in7 || plan.due_date === in1) {
      const when = plan.due_date === in1 ? "tomorrow" : "in 7 days";
      message = `Hi ${firstName}, your Ebendo plan for ${plan.products.name} ends ${when} (${plan.due_date}). Balance: ${left}. Pay here or with cash at the shop: ${link}`;
      if (await text(plan, message)) warned++;
    } else {
      const behindBy = expectedPaidBy(plan, now) - plan.total_paid;
      const recentlyReminded = plan.last_reminded_at && new Date(plan.last_reminded_at).getTime() > remindBefore;
      if (behindBy <= 0 || recentlyReminded) continue;
      message = `Hi ${firstName}, a reminder from Ebendo: to stay on track with ${plan.products.name}, please pay about ${formatGHS(behindBy)}. Balance: ${left}. Pay here or with cash at the shop: ${link}`;
      if (await text(plan, message)) reminded++;
    }
    await db.from("plans").update({ last_reminded_at: now.toISOString() }).eq("id", plan.id);
  }

  return Response.json({ dropped: dropped ?? 0, ended, warned, reminded, checked: plans?.length ?? 0 });
}
