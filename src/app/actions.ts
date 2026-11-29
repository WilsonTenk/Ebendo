"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { siteUrl } from "@/lib/config";
import { isDemo } from "@/lib/catalog";
import { cedisToPesewas, formatGHS } from "@/lib/money";
import { DEMO_PENDING_FULL_REF, DEMO_PENDING_REF } from "@/lib/plan-data";
import { getOption, isFrequency, isOptionId, minimumPayment, optionsForProduct } from "@/lib/payment-options";
import { initializeTransaction } from "@/lib/paystack";
import {
  balance,
  isPlanRef,
  newPaymentRef,
  newPlanRef,
  normalizeGhPhone,
  paystackEmail,
  type Plan,
} from "@/lib/plans";
import { supabaseAdmin } from "@/lib/supabase/admin";

const fail = (path: string, msg: string): never =>
  redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(msg)}`);

const startSchema = z.object({
  productId: z.string().uuid(),
  slug: z.string().regex(/^[a-z0-9-]{1,120}$/),
  fullName: z.string().trim().min(2, "Enter your full name").max(80, "Use up to 80 characters for your name"),
  phone: z.string().max(20),
  email: z.union([z.literal(""), z.string().trim().max(254).email("Enter a valid email or leave it empty")]),
  option: z.string().default("layaway"),
  days: z.coerce.number().int().optional(),
  every: z.string().optional(),
});

/**
 * Start a plan, step 2 of 3 ("Your details"): save the customer and create the
 * plan, waiting for its first payment. Step 3 (/plan/[ref]/pay) takes the
 * first payment by MoMo, card or store credit. Unpaid plans are dropped after 48 hours.
 */
export async function startPlan(formData: FormData) {
  const parsed = startSchema.safeParse(Object.fromEntries(formData));
  const rawSlug = String(formData.get("slug") ?? "");
  const back = `/start/${/^[a-z0-9-]{1,120}$/.test(rawSlug) ? rawSlug : ""}?${new URLSearchParams({
    option: String(formData.get("option") ?? "layaway"),
    days: String(formData.get("days") ?? ""),
    every: String(formData.get("every") ?? ""),
  })}`;
  if (!parsed.success) fail(back, parsed.error!.issues[0].message);
  const f = parsed.data!;
  if (!isOptionId(f.option)) fail(back, "Choose how you'd like to pay");
  const option = getOption(f.option);
  // Pay small small: 30, 60 or 90 days, paid weekly or every 2 weeks. Pay in full: no terms.
  const terms = option.terms;
  if (terms && !(f.days && terms.days.includes(f.days))) fail(back, "Pick a plan of 30, 60 or 90 days");
  if (terms && !(isFrequency(f.every) && terms.frequencies.includes(f.every))) fail(back, "Choose weekly or every 2 weeks");

  const phone = normalizeGhPhone(f.phone);
  if (!phone) fail(back, "Enter all 10 digits of a Ghana number, e.g. 024 000 0000");

  // Preview mode has no database: continue to a sample plan's first-payment step.
  if (isDemo) redirect(`/plan/${option.id === "full" ? DEMO_PENDING_FULL_REF : DEMO_PENDING_REF}/pay`);

  const db = supabaseAdmin();
  // "*" so this keeps working before and after the catalog adds reservation_eligible.
  const { data: product } = await db
    .from("products")
    .select("*")
    .eq("id", f.productId)
    .single<{ id: string; price: number; stock_qty: number; active: boolean; reservation_eligible?: boolean | null }>();
  if (!product || !product.active) fail(back, "This product is no longer available");
  if (product!.stock_qty < 1) fail(back, "This product is out of stock");
  if (!optionsForProduct(product!).some((o) => o.id === option.id)) {
    fail(back, "This item can only be paid in full");
  }

  // Existing customers keep the name they first gave; we never overwrite it from a public form.
  const { data: existing } = await db.from("customers").select("id").eq("phone", phone!).maybeSingle();
  let customerId = existing?.id as string | undefined;
  if (!customerId) {
    const { data: created, error } = await db
      .from("customers")
      .insert({ full_name: f.fullName, phone: phone!, email: f.email || null })
      .select("id")
      .single();
    if (error) throw error;
    customerId = created.id;
  }

  const ref = newPlanRef();
  const { error: planErr } = await db.from("plans").insert({
    ref,
    customer_id: customerId,
    product_id: product!.id,
    price: product!.price,
    payment_option: option.id,
    duration_months: null,
    duration_days: terms ? f.days : null,
    installment_frequency: terms ? f.every : null,
  });
  if (planErr) throw planErr;
  redirect(`/plan/${ref}/pay`);
}

/** Customer tops up an existing plan with any amount ("small small"). */
export async function payTowardsPlan(formData: FormData) {
  const ref = String(formData.get("ref") ?? "");
  if (!isPlanRef(ref)) redirect("/plan");
  // The first payment comes from step 3 of starting a plan; send errors back there.
  const back = formData.get("step") === "first" ? `/plan/${ref}/pay` : `/plan/${ref}`;
  const db = supabaseAdmin();
  const { data: plan } = await db
    .from("plans")
    .select("*, customers(phone, email)")
    .eq("ref", ref)
    .single<Plan & { customers: { phone: string; email: string | null } }>();
  if (!plan) fail("/plan", "Plan not found");
  if (!["pending_deposit", "active"].includes(plan!.status)) fail(back, "This plan is not accepting payments");

  const amount = cedisToPesewas(String(formData.get("amount") ?? ""));
  const owed = balance(plan!);
  const min = minimumPayment(plan!);
  if (!(amount >= min)) {
    fail(back, plan!.status === "pending_deposit" ? `The first payment must be at least ${formatGHS(min)}` : `The minimum payment is ${formatGHS(min)}`);
  }
  if (amount > owed) fail(back, `You only owe ${formatGHS(owed)}`);

  // If Paystack is down or not set up, don't show the crash page: tell the
  // customer nothing was charged and that they can pay cash at the shop.
  let url: string | null = null;
  try {
    const checkout = await initializeTransaction({
      email: paystackEmail(plan!.customers.email, plan!.customers.phone),
      amount,
      reference: newPaymentRef(ref),
      callbackUrl: `${siteUrl}/payment/callback`,
      planRef: ref,
    });
    url = checkout.authorization_url;
  } catch (err) {
    console.error("payTowardsPlan: Paystack initialize failed", err);
  }
  if (!url) {
    fail(
      back,
      `Online payment isn't available right now and no money was taken. Please try again in a few minutes, or pay cash at our shop with your plan reference ${ref}.`,
    );
  }
  redirect(url!);
}

/** Look up a plan by its reference from the "Track my plan" form. */
export async function findPlan(formData: FormData) {
  const ref = String(formData.get("ref") ?? "").trim().toUpperCase();
  if (!/^EB-[A-Z0-9]{10}$/.test(ref)) fail("/plan", "Enter the plan reference from your SMS, e.g. EB-7KQ2M9XH4P");
  redirect(`/plan/${ref}`);
}
