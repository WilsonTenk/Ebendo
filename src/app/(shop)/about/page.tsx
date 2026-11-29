import type { Metadata } from "next";
import Link from "next/link";
import { rules, shop } from "@/lib/config";

export const metadata: Metadata = {
  title: "About Ebendo",
  description:
    "Ebendo Blessing Supply Enterprise sells home appliances and electronics in Accra. Pay in full, or pay small small and collect when it's paid.",
};

const pct = (f: number) => `${Math.round(f * 100)}%`;
const days = rules.termDays.join(", ").replace(/, (\d+)$/, " or $1");

/** About the business, linked from the footer. */
export default function About() {
  return (
    <main className="mx-auto max-w-3xl px-5 pb-6 md:px-8">
      <section className="flex flex-col gap-2.5 pt-7 md:pt-12">
        <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight md:text-[52px]">About Ebendo</h1>
        <p className="text-base leading-normal text-stone-600 md:text-lg">
          Home appliances and electronics in Accra, at a price you can pay small small.
        </p>
      </section>

      <div className="flex flex-col gap-8 pt-8 text-[15px] leading-relaxed text-stone-700 md:pt-10 md:text-base">
        <Section title="Who we are">
          <p>
            {shop.name} is a home appliance and electronics shop behind Accra Brewery on Graphic Road, Accra. We sell the things that make a home run: fridges and freezers, TVs, gas cookers, fans and air
            conditioners, blenders, kettles, irons and more, from brands such as Hisense, Samsung, Binatone, Nasco and Bruhm.
          </p>
        </Section>

        <Section title="Why pay small small">
          <p>
            A new fridge or TV is a big amount to find all at once. With Ebendo you don&apos;t have to. Pay a deposit of at least{" "}
            {pct(rules.minDepositFraction)}, then small amounts every week or every two weeks over {days} days. Your price is
            locked from your first payment, so it won&apos;t go up while you pay, and we set the item aside for you. When it&apos;s
            fully paid, you collect it from our shop.
          </p>
          <p>Prefer to pay everything at once? Pay in full and collect it straight away.</p>
        </Section>

        <Section title="How you pay">
          <p>
            Pay on this website by Mobile Money (MTN MoMo, Telecel Cash, AirtelTigo) or card, securely through Paystack, or
            pay cash at our counter. After every payment we text you a receipt and your balance, and you can check your plan any
            time on{" "}
            <Link href="/plan" className="font-semibold underline underline-offset-4">
              My plan
            </Link>
            .
          </p>
        </Section>

        <Section title="If plans change">
          <p>
            Money you pay is never lost. If you stop a plan, what you&apos;ve paid becomes store credit for any item in the shop.
            Read our{" "}
            <Link href="/refund-policy" className="font-semibold underline underline-offset-4">
              refund and cancellation policy
            </Link>{" "}
            for the details.
          </p>
        </Section>

        <Section title="Come and see us">
          <p>
            You&apos;re welcome to see any item at the shop before you start paying for it.{" "}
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
