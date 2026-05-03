import crypto from "node:crypto";
import { config, stripeEnabled } from "./config.js";
import { dollars, timingSafeEqual } from "./utils.js";

const PLAN_LABELS = {
  full: "Pay in full",
  "deposit-monthly": "Deposit + monthly",
  "deposit-at-event": "Deposit + at event"
};

export function planLabel(plan) {
  return PLAN_LABELS[plan] || PLAN_LABELS["deposit-monthly"];
}

export function calculatePayment({ offering, plan, extraNight }) {
  const base = Number(offering.price || 2500);
  const deposit = Number(offering.deposit || 500);
  const addon = extraNight ? Number(offering.addOn?.price || 250) : 0;
  const installments = Array.isArray(offering.installments) ? offering.installments : [];
  const installmentDescription = installments.length
    ? installments.map((amount) => dollars(amount)).join(", ")
    : dollars(base - deposit);
  const total = base + addon;

  if (plan === "full") {
    return {
      plan,
      planLabel: PLAN_LABELS.full,
      total,
      amountToday: total,
      amountPaidAfterCheckout: total,
      statusAfterCheckout: "Paid in Full",
      description: `Pay in full today: ${dollars(total)}`
    };
  }

  if (plan === "deposit-at-event") {
    return {
      plan,
      planLabel: PLAN_LABELS["deposit-at-event"],
      total,
      amountToday: deposit + addon,
      amountPaidAfterCheckout: deposit + addon,
      statusAfterCheckout: "Deposit Paid",
      description: `${dollars(deposit + addon)} today, ${dollars(base - deposit)} at check-in`
    };
  }

  return {
    plan: "deposit-monthly",
    planLabel: PLAN_LABELS["deposit-monthly"],
    total,
    amountToday: deposit + addon,
    amountPaidAfterCheckout: deposit + addon,
    statusAfterCheckout: "Installment Active",
    description: `${dollars(deposit + addon)} today, then ${installmentDescription}`
  };
}

function requireStripePrices(plan, extraNight) {
  const missing = [];
  if (plan === "full" && !config.stripe.pricePayInFull) missing.push("STRIPE_PRICE_PAY_IN_FULL");
  if (plan === "deposit-monthly") {
    if (!config.stripe.priceDeposit) missing.push("STRIPE_PRICE_DEPOSIT");
    if (!config.stripe.priceBalanceMonthly) missing.push("STRIPE_PRICE_BALANCE_MONTHLY");
  }
  if (plan === "deposit-at-event" && !config.stripe.priceDeposit) missing.push("STRIPE_PRICE_DEPOSIT");
  if (extraNight && !config.stripe.priceExtraNight) missing.push("STRIPE_PRICE_EXTRA_NIGHT");
  if (missing.length) throw new Error(`Missing Stripe price ids: ${missing.join(", ")}`);
}

function appendLineItem(params, index, priceId) {
  params.append(`line_items[${index}][price]`, priceId);
  params.append(`line_items[${index}][quantity]`, "1");
}

export async function createCheckoutSession({ offering, order, token, plan, extraNight }) {
  const payment = calculatePayment({ offering, plan, extraNight });
  if (!stripeEnabled()) {
    return {
      mode: "mock",
      payment,
      sessionId: `cs_mock_${Date.now()}`,
      url: `${config.baseUrl}/gear/${offering.slug}/success?mock=1&order=${encodeURIComponent(order.id)}`
    };
  }

  requireStripePrices(payment.plan, extraNight);
  const params = new URLSearchParams();
  const successUrl = `${config.baseUrl}/gear/${offering.slug}/success?session_id={CHECKOUT_SESSION_ID}`;
  const cancelUrl = `${config.baseUrl}/gear/${offering.slug}/pay?token=${encodeURIComponent(token)}`;
  params.append("success_url", successUrl);
  params.append("cancel_url", cancelUrl);
  params.append("customer_email", order.email || "");
  params.append("client_reference_id", order.id);
  params.append("metadata[notion_order_id]", order.notionPageId || order.id);
  params.append("metadata[local_order_id]", order.localId || order.id);
  params.append("metadata[offering_slug]", offering.slug);
  params.append("metadata[plan]", payment.plan);
  params.append("metadata[extra_night]", extraNight ? "true" : "false");

  if (payment.plan === "full") {
    params.append("mode", "payment");
    appendLineItem(params, 0, config.stripe.pricePayInFull);
    if (extraNight) appendLineItem(params, 1, config.stripe.priceExtraNight);
  } else if (payment.plan === "deposit-at-event") {
    params.append("mode", "payment");
    appendLineItem(params, 0, config.stripe.priceDeposit);
    if (extraNight) appendLineItem(params, 1, config.stripe.priceExtraNight);
  } else {
    params.append("mode", "subscription");
    appendLineItem(params, 0, config.stripe.priceDeposit);
    appendLineItem(params, 1, config.stripe.priceBalanceMonthly);
    if (extraNight) appendLineItem(params, 2, config.stripe.priceExtraNight);
    params.append("subscription_data[metadata][notion_order_id]", order.notionPageId || order.id);
    params.append("subscription_data[metadata][offering_slug]", offering.slug);
    params.append("subscription_data[metadata][plan]", payment.plan);
  }

  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${config.stripe.secretKey}`,
      "content-type": "application/x-www-form-urlencoded"
    },
    body: params
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error?.message || "Stripe Checkout session failed");
  return { mode: "stripe", payment, sessionId: payload.id, url: payload.url };
}

export function verifyStripeSignature(rawBody, signatureHeader) {
  if (!config.stripe.webhookSecret) return { ok: true, mode: "unsigned-local" };
  if (!signatureHeader) return { ok: false, reason: "missing-signature" };
  const parts = Object.fromEntries(
    signatureHeader.split(",").map((piece) => {
      const [key, value] = piece.split("=");
      return [key, value];
    })
  );
  if (!parts.t || !parts.v1) return { ok: false, reason: "malformed-signature" };
  const signedPayload = `${parts.t}.${rawBody}`;
  const expected = crypto.createHmac("sha256", config.stripe.webhookSecret).update(signedPayload).digest("hex");
  if (!timingSafeEqual(parts.v1, expected)) return { ok: false, reason: "bad-signature" };
  return { ok: true, mode: "stripe" };
}
