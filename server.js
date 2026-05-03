import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { config, PUBLIC_DIR } from "./src/config.js";
import {
  adminGroups,
  buildOrderName,
  createOrder,
  findOrderById,
  getOfferingBySlug,
  listOfferings,
  listOrders,
  orderStatusForResponse,
  summarizeOrders,
  updateOrder
} from "./src/data-store.js";
import { notifyWayne, sendEmail, syncFolk } from "./src/integrations.js";
import { calculatePayment, createCheckoutSession, planLabel, verifyStripeSignature } from "./src/payments.js";
import { createAdminToken, createPaymentToken, verifyAdminToken, verifyPaymentToken } from "./src/tokens.js";
import {
  cookieValue,
  html,
  json,
  normalizeBool,
  parseRequestBody,
  redirect,
  setCookie
} from "./src/utils.js";
import {
  adminPage,
  errorPage,
  invalidPaymentPage,
  loginPage,
  notFoundPage,
  paymentPage,
  rsvpPage,
  sponsoredEventsPage,
  successPage
} from "./src/templates.js";

const MIME = {
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon"
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, config.baseUrl);

    if (url.pathname.startsWith("/public/")) {
      return serveStatic(req, res, url.pathname.replace("/public/", ""));
    }

    if (req.method === "GET" && url.pathname === "/") {
      return redirect(res, "/gear/living-influence-reunion/rsvp");
    }

    if (req.method === "GET" && url.pathname === "/healthz") {
      return json(res, 200, { ok: true, service: "gear-order-app" });
    }

    if (req.method === "GET" && url.pathname === "/sponsored-events") {
      const offerings = await listOfferings();
      return html(res, 200, sponsoredEventsPage(offerings));
    }

    if (req.method === "GET" && url.pathname === "/gear/admin/login") {
      return html(res, 200, loginPage());
    }

    if (req.method === "POST" && url.pathname === "/api/admin/login") {
      return handleAdminLogin(req, res);
    }

    if (req.method === "GET" && url.pathname === "/gear/admin") {
      return handleAdmin(req, res, url);
    }

    if (req.method === "POST" && url.pathname === "/api/send-payment-link") {
      return handleSendPaymentLink(req, res);
    }

    if (req.method === "POST" && isOrderEndpoint(url.pathname)) {
      return handleOrderEndpoint(req, res, url.pathname);
    }

    if (req.method === "POST" && url.pathname === "/api/checkout-session") {
      return handleCheckout(req, res);
    }

    if (req.method === "POST" && url.pathname === "/api/stripe-webhook") {
      return handleStripeWebhook(req, res);
    }

    const gearMatch = url.pathname.match(/^\/gear\/([^/]+)\/([^/]+)$/);
    if (req.method === "GET" && gearMatch) {
      const [, slug, page] = gearMatch;
      if (page === "rsvp") return handleRsvp(req, res, slug);
      if (page === "pay") return handlePay(req, res, slug, url);
      if (page === "success") return handleSuccess(req, res, slug);
    }

    return html(res, 404, notFoundPage());
  } catch (error) {
    console.error(error);
    return html(res, 500, errorPage(error.message));
  }
});

server.listen(config.port, config.host, () => {
  console.log(`Gear Order app listening at ${config.baseUrl}`);
});

async function serveStatic(req, res, relativePath) {
  const safePath = path.normalize(relativePath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(PUBLIC_DIR, safePath);
  if (!filePath.startsWith(PUBLIC_DIR)) return html(res, 404, notFoundPage());
  try {
    const body = await fs.readFile(filePath);
    const ext = path.extname(filePath);
    res.writeHead(200, {
      "content-type": MIME[ext] || "application/octet-stream",
      "cache-control": "public, max-age=60"
    });
    res.end(body);
  } catch (error) {
    if (error.code === "ENOENT") return html(res, 404, notFoundPage());
    throw error;
  }
}

async function handleRsvp(req, res, slug) {
  const offering = await getOfferingBySlug(slug);
  if (!offering) return html(res, 404, notFoundPage());
  const orders = await listOrders(slug, offering.notionPageId);
  const counts = summarizeOrders(orders, offering);
  return html(res, 200, rsvpPage(offering, counts));
}

async function handlePay(req, res, slug, url) {
  const offering = await getOfferingBySlug(slug);
  if (!offering) return html(res, 404, notFoundPage());

  const token = url.searchParams.get("token") || "";
  const verified = verifyPaymentToken(token);
  if (!verified.ok) return html(res, 403, invalidPaymentPage(offering, verified.reason));
  if (verified.payload.slug !== slug) return html(res, 403, invalidPaymentPage(offering, "wrong event"));

  const order = await findOrderById(verified.payload.orderId);
  if (!order) return html(res, 404, invalidPaymentPage(offering, "unknown order"));
  return html(res, 200, paymentPage({ offering, order, token }));
}

async function handleSuccess(req, res, slug) {
  const offering = await getOfferingBySlug(slug);
  if (!offering) return html(res, 404, notFoundPage());
  return html(res, 200, successPage(offering));
}

function isOrderEndpoint(pathname) {
  return [
    "/api/gear-rsvp",
    "/api/gear-question",
    "/api/gear-decline",
    "/api/gear-quiet-cost",
    "/api/gear-sponsor"
  ].includes(pathname);
}

async function handleOrderEndpoint(req, res, pathname) {
  const body = await parseRequestBody(req);
  const slug = body.slug || "living-influence-reunion";
  const offering = await getOfferingBySlug(slug);
  if (!offering) return json(res, 404, { ok: false, error: "Offering not found" });

  const responseType = body.responseType || endpointResponseType(pathname);
  const status = orderStatusForResponse(responseType);
  const sponsorAmount = Number(body.sponsorAmount || 0);
  const order = await createOrder(
    {
      slug,
      offering: offering.name,
      responseType,
      status,
      weekendChoice: body.weekendChoice || "N/A",
      flexOk: normalizeBool(body.flexOk),
      addOnSelected: false,
      paymentPlan: "",
      amountPaid: 0,
      totalDue: status === "Sponsor Pledge" ? sponsorAmount : offering.price,
      hisName: clean(body.hisName),
      herName: clean(body.herName),
      email: clean(body.email),
      phone: clean(body.phone),
      questionText: clean(body.questionText || body.note),
      declineNote: clean(body.declineNote),
      futureEventsOptIn: normalizeBool(body.futureEventsOptIn),
      wayneNotes: clean(body.wayneNotes || sponsorNote(status, sponsorAmount, body.note)),
      name: buildOrderName({ hisName: clean(body.hisName), herName: clean(body.herName), email: clean(body.email) })
    },
    offering
  );

  await runSoftIntegrations(order).catch((error) => console.warn("Integration warning:", error.message));
  return json(res, 200, { ok: true, order });
}

function endpointResponseType(pathname) {
  if (pathname.endsWith("quiet-cost")) return "Quiet Cost";
  if (pathname.endsWith("sponsor")) return "Sponsor";
  if (pathname.endsWith("question")) return "Question";
  if (pathname.endsWith("decline")) return "Decline";
  return "Yes Primary";
}

function sponsorNote(status, sponsorAmount, note) {
  const parts = [];
  if (status === "Sponsor Pledge" && sponsorAmount) parts.push(`Pledged $${sponsorAmount}`);
  if (note) parts.push(clean(note));
  return parts.join(" - ");
}

async function runSoftIntegrations(order) {
  await syncFolk(order);
  if (["Question", "Quiet Cost", "Sponsor Pledge"].includes(order.status)) {
    await notifyWayne(order, `${order.status}: ${order.name || order.email || "new response"}`);
  }
}

async function handleCheckout(req, res) {
  const body = await parseRequestBody(req);
  const verified = verifyPaymentToken(body.token);
  if (!verified.ok) return json(res, 403, { ok: false, error: `Payment link ${verified.reason}` });

  const offering = await getOfferingBySlug(verified.payload.slug);
  const order = await findOrderById(verified.payload.orderId);
  if (!offering || !order) return json(res, 404, { ok: false, error: "Payment context not found" });

  const plan = body.plan || "deposit-monthly";
  const extraNight = normalizeBool(body.extraNight);
  const checkout = await createCheckoutSession({ offering, order, token: body.token, plan, extraNight });

  if (checkout.mode === "mock") {
    await updateOrder(order.id, {
      status: checkout.payment.statusAfterCheckout,
      addOnSelected: extraNight,
      paymentPlan: checkout.payment.planLabel,
      amountPaid: checkout.payment.amountPaidAfterCheckout,
      totalDue: checkout.payment.total,
      depositPaidDate: new Date().toISOString().slice(0, 10),
      stripeCheckoutSessionId: checkout.sessionId,
      wayneNotes: `Mock checkout completed locally. ${checkout.payment.description}`
    });
  }

  return json(res, 200, {
    ok: true,
    mode: checkout.mode,
    url: checkout.url,
    sessionId: checkout.sessionId
  });
}

async function handleStripeWebhook(req, res) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  const verification = verifyStripeSignature(raw, req.headers["stripe-signature"]);
  if (!verification.ok) return json(res, 400, { ok: false, error: verification.reason });

  const event = JSON.parse(raw || "{}");
  const object = event.data?.object || {};
  const metadata = object.metadata || {};
  const orderId = metadata.local_order_id || metadata.notion_order_id || object.client_reference_id;
  if (!orderId) return json(res, 200, { ok: true, ignored: "missing order id" });

  const order = await findOrderById(orderId);
  const offering = order ? await getOfferingBySlug(order.slug || metadata.offering_slug) : null;
  if (!order || !offering) return json(res, 200, { ok: true, ignored: "order not found" });

  if (event.type === "checkout.session.completed") {
    const plan = metadata.plan || "deposit-monthly";
    const payment = calculatePayment({ offering, plan, extraNight: metadata.extra_night === "true" });
    await updateOrder(order.id, {
      status: payment.statusAfterCheckout,
      addOnSelected: metadata.extra_night === "true",
      paymentPlan: planLabel(plan),
      amountPaid: object.amount_total ? object.amount_total / 100 : payment.amountPaidAfterCheckout,
      totalDue: payment.total,
      depositPaidDate: new Date().toISOString().slice(0, 10),
      stripeCustomerId: object.customer,
      stripeSubscriptionId: object.subscription,
      stripeCheckoutSessionId: object.id
    });
    await sendConfirmationEmail({ order, offering, payment }).catch((error) =>
      console.warn("Confirmation email warning:", error.message)
    );
  }

  if (event.type === "invoice.payment_failed") {
    await updateOrder(order.id, { status: "Payment Issue", wayneNotes: "Stripe invoice.payment_failed received." });
  }

  if (event.type === "invoice.paid") {
    const paid = object.amount_paid ? object.amount_paid / 100 : 0;
    await updateOrder(order.id, { amountPaid: Number(order.amountPaid || 0) + paid });
  }

  return json(res, 200, { ok: true });
}

async function sendConfirmationEmail({ order, offering, payment }) {
  if (!order.email) return;
  const weekend = order.weekendChoice === "Option 2" ? offering.dateOptions[1].display : offering.dateOptions[0].display;
  await sendEmail({
    to: order.email,
    subject: "Your Living Influence Reunion Gear Order",
    text: `Wayne and Terina have you confirmed for ${weekend}. Your plan is ${payment.description}.`,
    html: `<p>Wayne and Terina have you confirmed for <strong>${weekend}</strong>.</p><p>Your plan is ${payment.description}.</p><p>We will send final arrival details as the weekend gets closer.</p>`
  });
}

async function handleAdminLogin(req, res) {
  const body = await parseRequestBody(req);
  const email = clean(body.email).toLowerCase();
  if (email !== config.adminEmail.toLowerCase()) {
    return json(res, 403, { ok: false, error: "That email is not authorized for this dashboard." });
  }
  const token = createAdminToken(email);
  const link = `${config.baseUrl}/gear/admin?auth=${encodeURIComponent(token)}`;
  await sendEmail({
    to: email,
    subject: "Your Gear Order admin link",
    text: `Open this link within 15 minutes: ${link}`,
    html: `<p>Open this Gear Order admin link within 15 minutes:</p><p><a href="${link}">${link}</a></p>`
  }).catch((error) => console.warn("Admin email warning:", error.message));
  return json(res, 200, { ok: true, link });
}

async function handleAdmin(req, res, url) {
  const auth = url.searchParams.get("auth");
  if (auth) {
    const verified = verifyAdminToken(auth);
    if (!verified.ok || verified.payload.email.toLowerCase() !== config.adminEmail.toLowerCase()) {
      return html(res, 403, loginPage("That magic link is expired or invalid."));
    }
    const session = createAdminToken(config.adminEmail, 60 * 60 * 24 * 30);
    setCookie(res, "gear_admin", session, { maxAge: 60 * 60 * 24 * 30 });
    return redirect(res, "/gear/admin");
  }

  const session = cookieValue(req, "gear_admin");
  const verified = verifyAdminToken(session);
  if (!verified.ok) return redirect(res, "/gear/admin/login");

  const offerings = await listOfferings();
  const offering = offerings.find((item) => item.slug === "living-influence-reunion") || offerings[0];
  const orders = await listOrders(offering.slug, offering.notionPageId);
  const counts = summarizeOrders(orders, offering);
  const groups = adminGroups(orders);
  return html(res, 200, adminPage({ offerings, offering, counts, groups, orders }));
}

async function handleSendPaymentLink(req, res) {
  const session = cookieValue(req, "gear_admin");
  const verified = verifyAdminToken(session);
  if (!verified.ok) return json(res, 401, { ok: false, error: "Admin login required" });

  const body = await parseRequestBody(req);
  const order = await findOrderById(body.orderId);
  if (!order) return json(res, 404, { ok: false, error: "Order not found" });
  const slug = order.slug || "living-influence-reunion";
  const token = createPaymentToken({ orderId: order.id, slug });
  const link = `${config.baseUrl}/gear/${slug}/pay?token=${encodeURIComponent(token)}`;
  await updateOrder(order.id, { wayneNotes: `Payment link created: ${link}` });
  if (order.email) {
    await sendEmail({
      to: order.email,
      subject: "Your Living Influence Reunion Gear Order link",
      text: `Here is your secure Gear Order link: ${link}`,
      html: `<p>Here is your secure Living Influence Reunion Gear Order link:</p><p><a href="${link}">${link}</a></p>`
    }).catch((error) => console.warn("Payment link email warning:", error.message));
  }
  return json(res, 200, { ok: true, link });
}

function clean(value) {
  return String(value || "").trim();
}
