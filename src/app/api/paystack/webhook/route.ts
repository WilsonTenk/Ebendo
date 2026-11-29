import { isValidSignature, verifyTransaction } from "@/lib/paystack";
import { applyTransaction } from "@/lib/plans";

/**
 * Paystack -> us. Set this URL in the Paystack dashboard:
 *   https://<your-domain>/api/paystack/webhook
 * This is the source of truth for payments; the callback page is only a fallback.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!isValidSignature(raw, req.headers.get("x-paystack-signature"))) {
    return new Response("invalid signature", { status: 401 });
  }

  let event: { event?: string; data?: { reference?: unknown } };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("bad request", { status: 400 });
  }
  if (event.event === "charge.success") {
    const reference = event.data?.reference;
    if (typeof reference !== "string" || !reference) return new Response("bad request", { status: 400 });
    // Re-verify with Paystack rather than trusting the body's amount/status.
    const tx = await verifyTransaction(reference);
    await applyTransaction(tx);
  }
  return new Response("ok");
}
