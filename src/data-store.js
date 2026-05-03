import path from "node:path";
import { DATA_DIR, config, notionEnabled } from "./config.js";
import { createOrderPage, queryOfferingBySlug, queryOfferings, queryOrders, updateOrderPage } from "./notion.js";
import { makeId, nowIso, readJson, writeJson } from "./utils.js";

const OFFERINGS_PATH = path.join(DATA_DIR, "offering.json");
const ORDERS_PATH = path.join(DATA_DIR, "orders.json");

const CONFIRMED_STATUSES = new Set(["Soft RSVP", "Deposit Paid", "Installment Active", "Paid in Full"]);
const NEEDS_WAYNE = new Set(["Question", "Quiet Cost", "Sponsor Pledge", "Payment Issue"]);

function useNotion() {
  return notionEnabled() && (config.dataMode === "notion" || config.dataMode === "hybrid");
}

function useLocalWrites() {
  return config.dataMode === "local" || config.dataMode === "hybrid" || !notionEnabled();
}

export async function listOfferings() {
  if (useNotion()) {
    try {
      const offerings = await queryOfferings();
      if (offerings.length) return offerings.map(enrichOffering);
    } catch (error) {
      if (config.dataMode === "notion") throw error;
      console.warn("Notion offerings unavailable, using local fallback:", error.message);
    }
  }
  const offerings = await readJson(OFFERINGS_PATH, []);
  return offerings.map(enrichOffering);
}

export async function getOfferingBySlug(slug) {
  if (useNotion()) {
    try {
      const offering = await queryOfferingBySlug(slug);
      if (offering) return enrichOffering(offering);
    } catch (error) {
      if (config.dataMode === "notion") throw error;
      console.warn("Notion offering unavailable, using local fallback:", error.message);
    }
  }
  const offerings = await readJson(OFFERINGS_PATH, []);
  return enrichOffering(offerings.find((offering) => offering.slug === slug));
}

function enrichOffering(offering) {
  if (!offering) return null;
  const options = (offering.dateOptions || []).map((option) => ({
    ...option,
    display:
      option.display ||
      (option.start && option.end
        ? new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric" }).format(
            new Date(`${option.start}T12:00:00`)
          ) +
          "-" +
          new Intl.DateTimeFormat("en-US", { day: "numeric", year: "numeric" }).format(
            new Date(`${option.end}T12:00:00`)
          )
        : option.label)
  }));
  return { ...offering, dateOptions: options };
}

export async function listOrders(slug, offeringPageId) {
  if (useNotion()) {
    try {
      return await queryOrders(offeringPageId);
    } catch (error) {
      if (config.dataMode === "notion") throw error;
      console.warn("Notion orders unavailable, using local fallback:", error.message);
    }
  }
  const orders = await readJson(ORDERS_PATH, []);
  return orders.filter((order) => !slug || order.slug === slug);
}

export async function findOrderById(orderId) {
  const orders = await readJson(ORDERS_PATH, []);
  const localOrder = orders.find((order) => order.id === orderId || order.notionPageId === orderId);
  if (localOrder) return localOrder;

  if (useNotion()) {
    const notionOrders = await queryOrders();
    return notionOrders.find((order) => order.id === orderId || order.notionPageId === orderId) || null;
  }
  return null;
}

export async function createOrder(orderInput, offering = null) {
  const id = makeId("ord");
  const order = {
    id,
    createdAt: nowIso(),
    updatedAt: nowIso(),
    amountPaid: 0,
    totalDue: orderInput.totalDue ?? offering?.price ?? 0,
    ...orderInput
  };

  let saved = order;
  if (useNotion()) {
    try {
      const notionOrder = await createOrderPage(order, offering?.notionPageId);
      saved = { ...order, ...notionOrder, id: notionOrder.id, localId: id, slug: order.slug };
    } catch (error) {
      if (config.dataMode === "notion") throw error;
      console.warn("Notion create failed, keeping local order:", error.message);
    }
  }

  if (useLocalWrites()) {
    const orders = await readJson(ORDERS_PATH, []);
    orders.unshift(saved);
    await writeJson(ORDERS_PATH, orders);
  }

  return saved;
}

export async function updateOrder(orderId, patch) {
  const orders = await readJson(ORDERS_PATH, []);
  const index = orders.findIndex((order) => order.id === orderId || order.notionPageId === orderId);
  let updated = null;

  if (index >= 0) {
    updated = {
      ...orders[index],
      ...patch,
      updatedAt: nowIso()
    };
    orders[index] = updated;
    if (useLocalWrites()) await writeJson(ORDERS_PATH, orders);
  }

  const notionId = updated?.notionPageId || (orderId.startsWith("ord_") ? "" : orderId);
  if (useNotion() && notionId) {
    try {
      const notionOrder = await updateOrderPage(notionId, patch);
      updated = { ...(updated || {}), ...notionOrder };
    } catch (error) {
      if (config.dataMode === "notion") throw error;
      console.warn("Notion update failed, local update kept:", error.message);
    }
  }

  return updated || findOrderById(orderId);
}

export function buildOrderName(order, offering = null) {
  const his = order.hisName || order.name || "Guest";
  const her = order.herName ? ` + ${order.herName}` : "";
  return `${his}${her} - ${offering?.name || "Gear Order"}`;
}

export function orderStatusForResponse(responseType) {
  switch (responseType) {
    case "Quiet Cost":
      return "Quiet Cost";
    case "Sponsor":
      return "Sponsor Pledge";
    case "Question":
      return "Question";
    case "Decline":
      return "Declined";
    default:
      return "Soft RSVP";
  }
}

export function responseToEndpointStatus(endpoint) {
  if (endpoint.includes("quiet-cost")) return "Quiet Cost";
  if (endpoint.includes("sponsor")) return "Sponsor";
  if (endpoint.includes("question")) return "Question";
  if (endpoint.includes("decline")) return "Decline";
  return "Yes Primary";
}

export function summarizeOrders(orders, offering) {
  const optionOne = offering?.dateOptions?.[0]?.key || "Option 1";
  const optionTwo = offering?.dateOptions?.[1]?.key || "Option 2";
  const counts = {
    optionOne: 0,
    optionTwo: 0,
    either: 0,
    needsWayne: 0,
    declined: 0,
    revenueBooked: 0,
    lastRsvpAt: null
  };

  for (const order of orders) {
    if (CONFIRMED_STATUSES.has(order.status)) {
      if (order.weekendChoice === optionOne) counts.optionOne += 1;
      if (order.weekendChoice === optionTwo) counts.optionTwo += 1;
      if (order.weekendChoice === "Either") counts.either += 1;
    }
    if (NEEDS_WAYNE.has(order.status)) counts.needsWayne += 1;
    if (order.status === "Declined") counts.declined += 1;
    counts.revenueBooked += Number(order.amountPaid || 0);
    const created = order.createdAt || order.updatedAt;
    if (created && (!counts.lastRsvpAt || created > counts.lastRsvpAt)) counts.lastRsvpAt = created;
  }

  counts.optionOneFull = counts.optionOne >= Number(offering?.capacityMax || 8);
  counts.optionTwoFull = counts.optionTwo >= Number(offering?.capacityMax || 8);
  return counts;
}

export function adminGroups(orders) {
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  return {
    needsWayne: orders.filter((order) => NEEDS_WAYNE.has(order.status)),
    recent: orders.filter((order) => new Date(order.createdAt || order.updatedAt || 0).getTime() >= sevenDaysAgo),
    paymentReady: orders.filter((order) => order.status === "Soft RSVP" && order.responseType !== "Decline"),
    sponsors: orders.filter((order) => order.status === "Sponsor Pledge"),
    scholarship: orders.filter((order) => order.status === "Quiet Cost")
  };
}

export { CONFIRMED_STATUSES, NEEDS_WAYNE };
