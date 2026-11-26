// Payment gateway extension point.
//
// TODAY: payments are manual. The customer pays the shop's Mobile Money number,
// submits a Transaction ID and/or screenshot (a PaymentSubmission), and an
// administrator checks the real Mobile Money statement before approving it
// (a PaymentVerification with source "MANUAL"). Nothing in the app marks an order
// as paid without that review.
//
// LATER: to confirm payments automatically with the official MTN MoMo
// (Collections) or Airtel Money APIs, implement PaymentGateway for the provider
// and return it from getPaymentGateway(). A correct implementation must:
//
//   1. requestPayment(): ask the provider to prompt the customer's phone, and store
//      the provider's reference against the order.
//   2. handleCallback(): AUTHENTICATE the callback (signature / shared secret), then
//      independently call the provider's transaction-status API. Never trust the
//      callback body alone, and never trust anything sent by the browser.
//   3. Only when the provider reports a successful transaction for the exact order
//      amount: inside one database transaction, create an APPROVED PaymentSubmission,
//      a PaymentVerification with source "MTN_API" / "AIRTEL_API", and move the order
//      with transitionOrder(AWAITING_PAYMENT -> PAYMENT_CONFIRMED) — the same helper
//      the manual review uses, so the status history and notifications stay consistent.
//   4. Be idempotent: providers resend callbacks.

import type { ProviderValue } from "./format";

export interface PaymentGateway {
  provider: ProviderValue;
  /** Starts a collection request (push prompt on the customer's phone). */
  requestPayment(args: { orderNumber: string; amount: number; payerPhone: string }): Promise<{ reference: string }>;
  /** Verifies and processes a provider callback. */
  handleCallback(req: Request): Promise<{ status: number; body: unknown }>;
}

/** Returns the automatic gateway for a provider, or null when payments are manual (the current state). */
export function getPaymentGateway(_provider: string): PaymentGateway | null {
  return null;
}
