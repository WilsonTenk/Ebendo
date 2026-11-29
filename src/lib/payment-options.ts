import { rules } from "./config";
import { formatGHS } from "./money";

/**
 * Payment options at checkout — the one place their rules live.
 *
 * Phase 1: "full" (pay everything now, collect straight away) and "layaway"
 * (pay small small: a deposit, then weekly or two-weekly payments over 30, 60
 * or 90 days; collect when fully paid). Phase 2 can add BNPL (a provider such
 * as PaySwitch, or in-house for verified repeat customers) by:
 *   1. adding an entry here (its id, wording and rules), and
 *   2. inserting a row with the same id into the `payment_options` table.
 * The checkout, plan pages, payments and admin read everything from here, so
 * they don't change. A provider-led option sets `checkout: "provider"` and
 * gets its own adapter for the approval step.
 */

export type PaymentOptionId = "full" | "layaway"; // Phase 2: | "bnpl"
export type Frequency = keyof typeof rules.frequencies; // "weekly" | "biweekly"

/** When the customer gets the item. */
export type Handover =
  | "when_fully_paid" // full and layaway: once nothing is owed (full = right after paying)
  | "on_approval"; // reserved for BNPL: item goes home first, money is owed after

/** A layaway-style payment plan: how long, and how often. Null for options paid at once. */
export type Terms = { days: readonly number[]; frequencies: readonly Frequency[] } | null;

export type PaymentOption = {
  id: PaymentOptionId;
  /** Shown on the option picker and summaries. */
  label: string;
  /** One line under the label. */
  tagline: string;
  /** Can customers choose it right now? (Lets an option be built but switched off.) */
  enabled: boolean;
  handover: Handover;
  terms: Terms;
  /** How the first payment is taken: by us (Paystack / cash / credit), or by an outside provider. */
  checkout: "ebendo" | "provider";
  /** Does this option need the product to allow reservations? (Pay-in-full-only items say no.) */
  needsReservation: boolean;
  /** Smallest first payment for this price. */
  minFirstPayment(price: number): number;
};

export const PAYMENT_OPTIONS: Record<PaymentOptionId, PaymentOption> = {
  full: {
    id: "full",
    label: "Pay in full",
    tagline: "Pay the whole price now and collect it straight away.",
    enabled: true,
    handover: "when_fully_paid",
    terms: null,
    checkout: "ebendo",
    needsReservation: false,
    minFirstPayment: (price) => price,
  },
  layaway: {
    id: "layaway",
    label: "Pay small small",
    tagline: "Pay a deposit, then small amounts over 30, 60 or 90 days. Collect it when it's fully paid.",
    enabled: true,
    handover: "when_fully_paid",
    terms: { days: rules.termDays, frequencies: ["weekly", "biweekly"] },
    checkout: "ebendo",
    needsReservation: true,
    minFirstPayment: (price) => Math.min(Math.ceil((price * rules.minDepositFraction) / 100) * 100, price),
  },
};

export const FREQUENCY_LABEL: Record<Frequency, { adjective: string; every: string }> = {
  weekly: { adjective: "Weekly", every: "every week" },
  biweekly: { adjective: "Every 2 weeks", every: "every 2 weeks" },
};

/** Options customers can pick, in display order. */
export const enabledOptions = (): PaymentOption[] => Object.values(PAYMENT_OPTIONS).filter((o) => o.enabled);

/** Options a given product allows: items marked "Reservation Eligible: No" are pay in full only. */
export const optionsForProduct = (product: { [field: string]: unknown }): PaymentOption[] =>
  enabledOptions().filter((o) => !o.needsReservation || product.reservation_eligible !== false);

export function getOption(id: string | null | undefined): PaymentOption {
  return PAYMENT_OPTIONS[id as PaymentOptionId] ?? PAYMENT_OPTIONS.layaway;
}

export const isOptionId = (id: unknown): id is PaymentOptionId =>
  typeof id === "string" && id in PAYMENT_OPTIONS && PAYMENT_OPTIONS[id as PaymentOptionId].enabled;

export const isFrequency = (f: unknown): f is Frequency => typeof f === "string" && f in rules.frequencies;

// ------------------------------------------------------------- schedule

/** Number of payments after the deposit: 30 days weekly = 4, every 2 weeks = 2, and so on. */
export const installmentCount = (days: number, frequency: Frequency) =>
  Math.max(1, Math.floor(days / rules.frequencies[frequency]));

/** Each payment after the deposit, rounded up to a whole cedi. */
export function installmentAmount(price: number, deposit: number, days: number, frequency: Frequency) {
  const rest = Math.max(price - deposit, 0);
  return Math.ceil(rest / installmentCount(days, frequency) / 100) * 100;
}

/** "GH₵1,060 deposit, then 8 payments of GH₵530 every week" */
export function describeTerms(price: number, days: number, frequency: Frequency) {
  const deposit = PAYMENT_OPTIONS.layaway.minFirstPayment(price);
  const n = installmentCount(days, frequency);
  return `${formatGHS(deposit)} deposit, then ${n} ${n === 1 ? "payment" : "payments"} of ${formatGHS(
    installmentAmount(price, deposit, days, frequency),
  )} ${FREQUENCY_LABEL[frequency].every}`;
}

/** The lowest regular payment for a price (90 days, every week) — for "from GH₵X a week" lines. */
export function lowestInstallment(price: number) {
  const days = Math.max(...rules.termDays);
  return installmentAmount(price, PAYMENT_OPTIONS.layaway.minFirstPayment(price), days, "weekly");
}

/**
 * The smallest payment a plan accepts right now: the option's first payment
 * while nothing is paid, then any top-up from GH₵20 (or the balance, if less).
 */
export function minimumPayment(plan: { status: string; price: number; total_paid: number; payment_option?: string | null }): number {
  const owed = Math.max(plan.price - plan.total_paid, 0);
  if (plan.status === "pending_deposit") return Math.min(getOption(plan.payment_option).minFirstPayment(plan.price), owed);
  return Math.min(rules.minPayment, owed);
}

/** Store credit after the admin fee: what the customer keeps when a plan ends unpaid or is cancelled. */
export const creditAfterFee = (paid: number, feeFraction: number) => paid - Math.round((paid * feeFraction) / 100) * 100;

// ------------------------------------------------------------ a plan's terms

type PlanTermsInput = {
  payment_option?: string | null;
  duration_days: number | null;
  duration_months: number | null;
  installment_frequency: string | null;
};

/** How many segments the small-small bar shows: the deposit plus each payment after it. */
export function planSegments(plan: PlanTermsInput): number {
  if (plan.payment_option === "full") return 1;
  if (plan.duration_days && isFrequency(plan.installment_frequency)) {
    return Math.min(1 + installmentCount(plan.duration_days, plan.installment_frequency), 13);
  }
  return plan.duration_months ?? 1; // older month-based plans
}

/** "60 days · every 2 weeks", "Paid in full" or (older plans) "3 months". */
export function planTermsLabel(plan: PlanTermsInput): string {
  if (plan.payment_option === "full") return "Pay in full";
  if (plan.duration_days && isFrequency(plan.installment_frequency)) {
    return `${plan.duration_days} days · ${FREQUENCY_LABEL[plan.installment_frequency].every}`;
  }
  return plan.duration_months ? `${plan.duration_months} ${plan.duration_months === 1 ? "month" : "months"}` : "";
}

/** The two summary lines for a pay-small-small plan: its length and what's paid after the deposit. */
export function termsSummary(price: number, days: number, frequency: Frequency) {
  const deposit = PAYMENT_OPTIONS.layaway.minFirstPayment(price);
  const n = installmentCount(days, frequency);
  return {
    length: `${days} days · ${FREQUENCY_LABEL[frequency].every}`,
    payments: `${n} ${n === 1 ? "payment" : "payments"} of ${formatGHS(installmentAmount(price, deposit, days, frequency))}`,
  };
}
