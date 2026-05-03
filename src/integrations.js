import { config } from "./config.js";

export async function sendEmail({ to, subject, html, text }) {
  if (!to) return { ok: false, mode: "skipped", reason: "missing-recipient" };
  if (!config.email.resendApiKey) {
    console.log("[mock email]", { to, subject });
    return { ok: true, mode: "mock" };
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${config.email.resendApiKey}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      from: config.email.from,
      to,
      subject,
      html,
      text
    })
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || "Email provider rejected the message");
  return { ok: true, mode: "resend", payload };
}

export async function sendSms({ to, body }) {
  if (!to || !body) return { ok: false, mode: "skipped", reason: "missing-to-or-body" };
  const ready = config.sms.accountSid && config.sms.authToken && config.sms.from;
  if (!ready) {
    console.log("[mock sms]", { to, body });
    return { ok: true, mode: "mock" };
  }

  const auth = Buffer.from(`${config.sms.accountSid}:${config.sms.authToken}`).toString("base64");
  const params = new URLSearchParams({
    To: to,
    From: config.sms.from,
    Body: body
  });
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${config.sms.accountSid}/Messages.json`, {
    method: "POST",
    headers: {
      authorization: `Basic ${auth}`,
      "content-type": "application/x-www-form-urlencoded"
    },
    body: params
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || "Twilio rejected the message");
  return { ok: true, mode: "twilio", payload };
}

export async function syncFolk(order) {
  if (!config.folk.webhookUrl) {
    console.log("[mock folk sync]", {
      email: order.email,
      status: order.status,
      responseType: order.responseType
    });
    return { ok: true, mode: "mock" };
  }

  const response = await fetch(config.folk.webhookUrl, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(config.folk.apiToken ? { authorization: `Bearer ${config.folk.apiToken}` } : {})
    },
    body: JSON.stringify({
      source: "gear-order-system",
      tags: folkTags(order),
      order
    })
  });
  const payload = await response.text();
  if (!response.ok) throw new Error(payload || "Folk sync failed");
  return { ok: true, mode: "webhook", payload };
}

export function folkTags(order) {
  const eventTag = `GearOrder-${slugTag(order.slug || "unknown-event")}`;
  const map = {
    "Soft RSVP": "SoftRSVP",
    "Quiet Cost": "Scholarship-Pending",
    "Sponsor Pledge": "Sponsor-Pledged",
    Question: "Question",
    Declined: "Declined",
    "Deposit Paid": "Confirmed",
    "Paid in Full": "Paid-Full",
    "Payment Issue": "Payment-Issue"
  };
  return [eventTag, `${eventTag}-${map[order.status] || "Unknown"}`];
}

function slugTag(value) {
  return String(value)
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "");
}

export async function notifyWayne(order, message) {
  if (!config.sms.waynePhone) return { ok: true, mode: "skipped" };
  return sendSms({
    to: config.sms.waynePhone,
    body: message || `${order.status}: ${order.name || order.email || "new Gear Order response"}`
  });
}
