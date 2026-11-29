import type { Metadata } from "next";
import Link from "next/link";
import { rules, shop } from "@/lib/config";

export const metadata: Metadata = {
  title: "Refund and cancellation policy",
  description:
    "How cancellations, unfinished plans, overpayments and failed payments work at Ebendo: money paid becomes store credit you can use on any item.",
};

const pct = (f: number) => `${Math.round(f * 100)}%`;
const days = rules.termDays.join(", ").replace(/, (\d+)$/, " or $1");

/**
 * Refund and cancellation policy. The numbers come from `rules` in
 * src/lib/config.ts, so this page always matches what the site actually does.
 */
export default function RefundPolicy() {
  return (
    <main className="mx-auto max-w-3xl px-5 pb-6 md:px-8">
      <section className="flex flex-col gap-2.5 pt-7 md:pt-12">
        <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight md:text-[52px]">Refund and cancellation policy</h1>
        <p className="text-base leading-normal text-stone-600 md:text-lg">
          The short version: we don&apos;t give cash refunds, but money you&apos;ve paid is never lost. It becomes Ebendo store
          credit that you can use on any item in the shop.
        </p>
      </section>

      <div className="flex flex-col gap-8 pt-8 text-[15px] leading-relaxed text-stone-700 md:pt-10 md:text-base">
        <Section title="Pay in full">
          <p>
            When you pay the whole price, the item is yours. Bring your order reference to our shop and collect it. Please
            check the item at the counter before you take it home.
          </p>
        </Section>

        <Section title="Pay small small (layaway)">
          <p>
            You pay a deposit of at least {pct(rules.minDepositFraction)}, then weekly or two-weekly payments over {days} days.
            Your price is locked from your first payment and we set the item aside for you. You collect it once it&apos;s fully
            paid.
          </p>
        </Section>

        <Section title="If you cancel a plan">
          <p>
            You can cancel a plan at any time, on your plan page (we text you a code to confirm it&apos;s you) or at the shop.
            The item goes back on sale, and what you&apos;ve paid moves to your store credit, minus a {pct(rules.cancelFeeFraction)}{" "}
            admin fee.
          </p>
          <p className="text-stone-500">Example: you&apos;ve paid GH₵1,000 and cancel. GH₵900 becomes store credit.</p>
        </Section>

        <Section title="If a plan isn't finished in time">
          <p>
            Every plan has an end date. If there&apos;s still money left to pay when it passes, you get {rules.graceDays} more days
            to finish, and we text you to remind you. If the plan still isn&apos;t paid after those {rules.graceDays} days, the
            item goes back on sale and what you paid moves to your store credit, minus a {pct(rules.forfeitFeeFraction)} admin
            fee.
          </p>
        </Section>

        <Section title="Using store credit">
          <p>
            Store credit is linked to your phone number and can be used for any item: as the first payment on a new plan, as a
            payment towards a plan you already have, or at the shop. Check your balance on the{" "}
            <Link href="/credit" className="font-semibold underline underline-offset-4">
              store credit page
            </Link>
            . Store credit can&apos;t be exchanged for cash.
          </p>
        </Section>

        <Section title="Paying too much">
          <p>
            If a payment is more than what&apos;s left on your plan, the plan is marked fully paid and the extra goes straight to
            your store credit. The same happens if a payment arrives after a plan has ended.
          </p>
        </Section>

        <Section title="Failed or unfinished payments">
          <p>
            If a Mobile Money or card payment fails or is cancelled, no money is taken and nothing changes on your plan. If you
            were charged but the payment didn&apos;t go through, the charge is normally reversed automatically by your bank or
            mobile money provider. If you don&apos;t see the money back within a few days, contact us with your plan reference and we&apos;ll follow it up.
          </p>
          <p>
            A new plan with no first payment is cancelled after {rules.pendingExpiryHours} hours. Nothing has been paid on it, so
            there&apos;s nothing to refund.
          </p>
        </Section>

        <Section title="Faulty items">
          <p>
            Items come with the manufacturer&apos;s warranty shown on each product page. If something is wrong with your item,
            bring it with your plan reference to our shop and we&apos;ll help you with the warranty claim.
          </p>
        </Section>

        <Section title="Questions">
          <p>
            Visit us at {shop.name}, {shop.address.join(", ")}.{" "}
            <Link href="/contact" className="font-semibold underline underline-offset-4">
              Directions and opening hours
            </Link>
            .
          </p>
        </Section>
      </div>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5 border-t border-line pt-6">
      <h2 className="text-xl font-extrabold tracking-tight text-ink md:text-2xl">{title}</h2>
      {children}
    </section>
  );
}
