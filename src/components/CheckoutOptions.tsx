"use client";

import Link from "next/link";
import { useState } from "react";
import { formatGHS } from "@/lib/money";
import {
  FREQUENCY_LABEL,
  PAYMENT_OPTIONS,
  installmentAmount,
  installmentCount,
  lowestInstallment,
  type Frequency,
  type PaymentOptionId,
} from "@/lib/payment-options";

/**
 * Product page checkout box: pick how to pay, then one orange button.
 * The cards come from src/lib/payment-options.ts, so a Phase 2 option (BNPL)
 * shows up here without changing this component.
 */
export function CheckoutOptions({ slug, price, optionIds }: { slug: string; price: number; optionIds: PaymentOptionId[] }) {
  const options = optionIds.map((id) => PAYMENT_OPTIONS[id]);
  const [optionId, setOptionId] = useState<PaymentOptionId>(optionIds.includes("layaway") ? "layaway" : optionIds[0]);
  const option = PAYMENT_OPTIONS[optionId];
  const terms = option.terms;
  const [days, setDays] = useState<number>(terms ? terms.days[1] ?? terms.days[0] : 0);
  const [frequency, setFrequency] = useState<Frequency>("weekly");

  const deposit = option.minFirstPayment(price);
  const n = terms ? installmentCount(days, frequency) : 0;
  const each = terms ? installmentAmount(price, deposit, days, frequency) : 0;
  const href = `/start/${slug}?option=${option.id}${terms ? `&days=${days}&every=${frequency}` : ""}`;

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 md:gap-[18px] md:rounded-[18px] md:p-6">
      {options.length > 1 && (
        <fieldset>
          <legend className="mb-3 text-base font-semibold">How would you like to pay?</legend>
          <div className={`grid gap-2 ${options.length === 2 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3"}`}>
            {options.map((o) => {
              const on = o.id === option.id;
              return (
                <label
                  key={o.id}
                  className={`flex cursor-pointer flex-col gap-0.5 rounded-xl p-3 transition ${
                    on ? "border-2 border-ink bg-paper" : "border border-stone-300 hover:border-ink"
                  }`}
                >
                  <input type="radio" name="payment-option" value={o.id} checked={on} onChange={() => setOptionId(o.id)} className="sr-only" />
                  <span className="text-[15px] font-semibold">{o.label}</span>
                  <span className="text-[13px] text-stone-500">
                    {o.terms ? `from ${formatGHS(lowestInstallment(price))} a week` : formatGHS(price)}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      {terms ? (
        <>
          <fieldset>
            <legend className="mb-2.5 text-[15px] font-semibold">Pay it off in</legend>
            <div className="grid grid-cols-3 gap-2">
              {terms.days.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={d === days}
                  onClick={() => setDays(d)}
                  className={`h-12 rounded-[10px] text-[15px] font-semibold transition ${d === days ? "bg-ink text-white" : "border border-stone-300 bg-white hover:border-ink"}`}
                >
                  {d} days
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2.5 text-[15px] font-semibold">Pay</legend>
            <div className="grid grid-cols-2 gap-2">
              {terms.frequencies.map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={f === frequency}
                  onClick={() => setFrequency(f)}
                  className={`h-12 rounded-[10px] text-[15px] font-semibold transition ${f === frequency ? "bg-ink text-white" : "border border-stone-300 bg-white hover:border-ink"}`}
                >
                  {FREQUENCY_LABEL[f].adjective}
                </button>
              ))}
            </div>
          </fieldset>

          {/* Deposit first, then each payment */}
          <div className="flex gap-1" role="img" aria-label={`Deposit, then ${n} payments`}>
            {Array.from({ length: Math.min(n + 1, 13) }, (_, i) => (
              <div key={i} className={`h-3 flex-1 rounded-[3px] ${i === 0 ? "bg-brand" : "bg-[#f2c9b3]"}`} />
            ))}
          </div>
          <p className="text-[15px] leading-normal md:text-base">
            <b className="font-display text-[22px] md:text-[26px]">{formatGHS(deposit)}</b> deposit, then {n}{" "}
            {n === 1 ? "payment" : "payments"} of <b>{formatGHS(each)}</b> {FREQUENCY_LABEL[frequency].every}. Pay more any time.
          </p>
        </>
      ) : (
        <p className="text-[15px] leading-normal md:text-base">
          <b className="font-display text-[22px] md:text-[26px]">{formatGHS(price)}</b> today. {option.tagline}
        </p>
      )}

      <Link
        href={href}
        className="flex h-[54px] items-center justify-center rounded-xl bg-brand text-base font-semibold text-white hover:bg-brand-dark md:h-14"
      >
        {terms ? "Start paying small small" : `Buy now · ${formatGHS(price)}`}
      </Link>
      <p className="text-center text-[13px] text-stone-500">
        {terms ? "Collect from our shop when it's fully paid" : "Collect it from our shop as soon as you've paid"}
      </p>
    </div>
  );
}
