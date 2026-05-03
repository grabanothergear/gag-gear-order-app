import { config } from "./config.js";

const NOTION_VERSION = "2022-06-28";

async function notionRequest(path, options = {}) {
  const response = await fetch(`https://api.notion.com/v1${path}`, {
    ...options,
    headers: {
      authorization: `Bearer ${config.notion.token}`,
      "notion-version": NOTION_VERSION,
      "content-type": "application/json",
      ...(options.headers || {})
    }
  });

  const text = await response.text();
  const payload = text ? JSON.parse(text) : {};
  if (!response.ok) {
    const message = payload.message || `Notion request failed with ${response.status}`;
    throw new Error(message);
  }
  return payload;
}

function richText(value) {
  if (!value) return [];
  return [{ type: "text", text: { content: String(value) } }];
}

function propertyValue(prop) {
  if (!prop) return "";
  switch (prop.type) {
    case "title":
      return prop.title.map((part) => part.plain_text).join("");
    case "rich_text":
      return prop.rich_text.map((part) => part.plain_text).join("");
    case "select":
      return prop.select?.name || "";
    case "multi_select":
      return prop.multi_select.map((item) => item.name);
    case "number":
      return prop.number || 0;
    case "checkbox":
      return Boolean(prop.checkbox);
    case "email":
      return prop.email || "";
    case "phone_number":
      return prop.phone_number || "";
    case "url":
      return prop.url || "";
    case "date":
      return prop.date?.start || "";
    case "relation":
      return prop.relation.map((item) => item.id);
    default:
      return "";
  }
}

function offeringFromPage(page) {
  const p = page.properties;
  return {
    notionPageId: page.id,
    name: propertyValue(p.Name),
    slug: propertyValue(p.Slug),
    status: propertyValue(p.Status),
    offeringType: propertyValue(p["Offering Type"]),
    track: propertyValue(p["WeAreWater Track"]),
    heroTitle: propertyValue(p["Hero Title"]) || "Reunion",
    preheading: propertyValue(p.Preheading) || "TrueFace · Wilderness Cohort",
    subtitle: propertyValue(p.Subtitle),
    description: propertyValue(p.Description),
    specialNote: propertyValue(p["Text Invite — Warm"]) || propertyValue(p["Text Invite - Warm"]),
    dateOptions: [
      {
        key: "Option 1",
        label: propertyValue(p["Date Option 1 Label"]) || "Weekend One",
        start: propertyValue(p["Date Option 1 Start"]),
        end: propertyValue(p["Date Option 1 End"])
      },
      {
        key: "Option 2",
        label: propertyValue(p["Date Option 2 Label"]) || "Weekend Two",
        start: propertyValue(p["Date Option 2 Start"]),
        end: propertyValue(p["Date Option 2 End"])
      }
    ],
    location: propertyValue(p.Location),
    hosts: propertyValue(p.Hosts) || [],
    featuredVendor: propertyValue(p["Featured Vendor"]),
    price: propertyValue(p.Price),
    priceUnit: propertyValue(p["Price Unit"]),
    deposit: propertyValue(p.Deposit),
    installmentCount: propertyValue(p["Installment Count"]) || 3,
    installments: [667, 667, 666],
    capacityMin: propertyValue(p["Capacity Min"]) || 6,
    capacityMax: propertyValue(p["Capacity Max"]) || 8,
    addOn: {
      label: propertyValue(p["Add-on Label"]) || "Extra night",
      price: propertyValue(p["Add-on Price"]) || 250,
      description: propertyValue(p["Add-on Description"]) || "Sunday breakfast included"
    },
    arrivalTime: propertyValue(p["Arrival Time"]),
    departureTime: propertyValue(p["Departure Time"]),
    refundPolicy: propertyValue(p["Refund Policy"]),
    landingPageUrl: propertyValue(p["Landing Page URL"]),
    confirmationEmailTemplate: propertyValue(p["Confirmation Email Template"])
  };
}

function orderFromPage(page) {
  const p = page.properties;
  return {
    id: page.id,
    notionPageId: page.id,
    name: propertyValue(p.Name),
    offering: propertyValue(p.Offering),
    status: propertyValue(p.Status),
    responseType: propertyValue(p["Response Type"]),
    weekendChoice: propertyValue(p["Weekend Choice"]),
    flexOk: propertyValue(p["Flex OK"]),
    addOnSelected: propertyValue(p["Add-on Selected"]),
    paymentPlan: propertyValue(p["Payment Plan"]),
    amountPaid: propertyValue(p["Amount Paid"]),
    totalDue: propertyValue(p["Total Due"]),
    depositPaidDate: propertyValue(p["Deposit Paid Date"]),
    nextPaymentDate: propertyValue(p["Next Payment Date"]),
    finalPaymentDate: propertyValue(p["Final Payment Date"]),
    hisName: propertyValue(p["Primary Name (His)"]),
    herName: propertyValue(p["Secondary Name (Hers)"]),
    email: propertyValue(p.Email),
    phone: propertyValue(p.Phone),
    stripeCustomerId: propertyValue(p["Stripe Customer ID"]),
    stripeSubscriptionId: propertyValue(p["Stripe Subscription ID"]),
    stripeCheckoutSessionId: propertyValue(p["Stripe Checkout Session ID"]),
    folkCrmLink: propertyValue(p["Folk CRM Link"]),
    questionText: propertyValue(p["Question Text"]),
    declineNote: propertyValue(p["Decline Note"]),
    futureEventsOptIn: propertyValue(p["Future Events Opt-in"]),
    wayneNotes: propertyValue(p["Wayne Notes"]),
    createdAt: page.created_time,
    updatedAt: page.last_edited_time
  };
}

function select(name) {
  return name ? { select: { name } } : { select: null };
}

function textProp(value) {
  return { rich_text: richText(value) };
}

function maybeNumber(value) {
  return value === undefined || value === null || value === "" ? null : Number(value);
}

function orderProperties(order, offeringPageId) {
  const props = {
    Name: { title: richText(order.name) },
    Status: select(order.status),
    "Response Type": select(order.responseType),
    "Weekend Choice": select(order.weekendChoice || "N/A"),
    "Flex OK": { checkbox: Boolean(order.flexOk) },
    "Add-on Selected": { checkbox: Boolean(order.addOnSelected) },
    "Amount Paid": { number: maybeNumber(order.amountPaid) },
    "Total Due": { number: maybeNumber(order.totalDue) },
    "Primary Name (His)": textProp(order.hisName),
    "Secondary Name (Hers)": textProp(order.herName),
    Email: { email: order.email || null },
    Phone: { phone_number: order.phone || null },
    "Stripe Customer ID": textProp(order.stripeCustomerId),
    "Stripe Subscription ID": textProp(order.stripeSubscriptionId),
    "Stripe Checkout Session ID": textProp(order.stripeCheckoutSessionId),
    "Folk CRM Link": { url: order.folkCrmLink || null },
    "Question Text": textProp(order.questionText || order.note),
    "Decline Note": textProp(order.declineNote),
    "Future Events Opt-in": { checkbox: Boolean(order.futureEventsOptIn) },
    "Wayne Notes": textProp(order.wayneNotes)
  };

  if (order.paymentPlan) props["Payment Plan"] = select(order.paymentPlan);
  if (order.depositPaidDate) props["Deposit Paid Date"] = { date: { start: order.depositPaidDate } };
  if (order.nextPaymentDate) props["Next Payment Date"] = { date: { start: order.nextPaymentDate } };
  if (order.finalPaymentDate) props["Final Payment Date"] = { date: { start: order.finalPaymentDate } };
  if (offeringPageId) props.Offering = { relation: [{ id: offeringPageId }] };

  return props;
}

function orderPatchProperties(patch) {
  const props = {};
  if (patch.name !== undefined) props.Name = { title: richText(patch.name) };
  if (patch.status !== undefined) props.Status = select(patch.status);
  if (patch.responseType !== undefined) props["Response Type"] = select(patch.responseType);
  if (patch.weekendChoice !== undefined) props["Weekend Choice"] = select(patch.weekendChoice || "N/A");
  if (patch.flexOk !== undefined) props["Flex OK"] = { checkbox: Boolean(patch.flexOk) };
  if (patch.addOnSelected !== undefined) props["Add-on Selected"] = { checkbox: Boolean(patch.addOnSelected) };
  if (patch.paymentPlan !== undefined) props["Payment Plan"] = select(patch.paymentPlan);
  if (patch.amountPaid !== undefined) props["Amount Paid"] = { number: maybeNumber(patch.amountPaid) };
  if (patch.totalDue !== undefined) props["Total Due"] = { number: maybeNumber(patch.totalDue) };
  if (patch.depositPaidDate !== undefined) props["Deposit Paid Date"] = { date: patch.depositPaidDate ? { start: patch.depositPaidDate } : null };
  if (patch.nextPaymentDate !== undefined) props["Next Payment Date"] = { date: patch.nextPaymentDate ? { start: patch.nextPaymentDate } : null };
  if (patch.finalPaymentDate !== undefined) props["Final Payment Date"] = { date: patch.finalPaymentDate ? { start: patch.finalPaymentDate } : null };
  if (patch.hisName !== undefined) props["Primary Name (His)"] = textProp(patch.hisName);
  if (patch.herName !== undefined) props["Secondary Name (Hers)"] = textProp(patch.herName);
  if (patch.email !== undefined) props.Email = { email: patch.email || null };
  if (patch.phone !== undefined) props.Phone = { phone_number: patch.phone || null };
  if (patch.stripeCustomerId !== undefined) props["Stripe Customer ID"] = textProp(patch.stripeCustomerId);
  if (patch.stripeSubscriptionId !== undefined) props["Stripe Subscription ID"] = textProp(patch.stripeSubscriptionId);
  if (patch.stripeCheckoutSessionId !== undefined) props["Stripe Checkout Session ID"] = textProp(patch.stripeCheckoutSessionId);
  if (patch.folkCrmLink !== undefined) props["Folk CRM Link"] = { url: patch.folkCrmLink || null };
  if (patch.questionText !== undefined || patch.note !== undefined) props["Question Text"] = textProp(patch.questionText || patch.note);
  if (patch.declineNote !== undefined) props["Decline Note"] = textProp(patch.declineNote);
  if (patch.futureEventsOptIn !== undefined) props["Future Events Opt-in"] = { checkbox: Boolean(patch.futureEventsOptIn) };
  if (patch.wayneNotes !== undefined) props["Wayne Notes"] = textProp(patch.wayneNotes);
  return props;
}

export async function queryOfferingBySlug(slug) {
  const payload = await notionRequest(`/databases/${config.notion.offeringsDbId}/query`, {
    method: "POST",
    body: JSON.stringify({
      filter: {
        property: "Slug",
        rich_text: { equals: slug }
      },
      page_size: 1
    })
  });
  return payload.results[0] ? offeringFromPage(payload.results[0]) : null;
}

export async function queryOfferings() {
  const payload = await notionRequest(`/databases/${config.notion.offeringsDbId}/query`, {
    method: "POST",
    body: JSON.stringify({ page_size: 50 })
  });
  return payload.results.map(offeringFromPage);
}

export async function queryOrders(offeringPageId) {
  const body = offeringPageId
    ? {
        filter: {
          property: "Offering",
          relation: { contains: offeringPageId }
        },
        sorts: [{ timestamp: "created_time", direction: "descending" }],
        page_size: 100
      }
    : { sorts: [{ timestamp: "created_time", direction: "descending" }], page_size: 100 };

  const payload = await notionRequest(`/databases/${config.notion.ordersDbId}/query`, {
    method: "POST",
    body: JSON.stringify(body)
  });
  return payload.results.map(orderFromPage);
}

export async function createOrderPage(order, offeringPageId) {
  const payload = await notionRequest("/pages", {
    method: "POST",
    body: JSON.stringify({
      parent: { database_id: config.notion.ordersDbId },
      properties: orderProperties(order, offeringPageId)
    })
  });
  return orderFromPage(payload);
}

export async function updateOrderPage(pageId, patch) {
  const payload = await notionRequest(`/pages/${pageId}`, {
    method: "PATCH",
    body: JSON.stringify({ properties: orderPatchProperties(patch) })
  });
  return orderFromPage(payload);
}
