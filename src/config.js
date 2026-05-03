import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const APP_DIR = path.resolve(__dirname, "..");
export const DATA_DIR = path.join(APP_DIR, "data");
export const PUBLIC_DIR = path.join(APP_DIR, "public");

export const config = {
  port: Number(process.env.PORT || 4173),
  host: process.env.HOST || (process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1"),
  baseUrl: (process.env.PUBLIC_BASE_URL || `http://localhost:${process.env.PORT || 4173}`).replace(/\/$/, ""),
  appSecret: process.env.APP_SECRET || "local-dev-secret-change-before-live",
  adminEmail: process.env.ADMIN_EMAIL || "wayne@grabanothergear.com",
  dataMode: (process.env.DATA_MODE || "local").toLowerCase(),
  notion: {
    token: process.env.NOTION_TOKEN || "",
    offeringsDbId: process.env.NOTION_OFFERINGS_DB_ID || "",
    ordersDbId: process.env.NOTION_ORDERS_DB_ID || ""
  },
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || "",
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
    priceDeposit: process.env.STRIPE_PRICE_DEPOSIT || "",
    priceBalanceMonthly: process.env.STRIPE_PRICE_BALANCE_MONTHLY || "",
    priceBalanceAtEvent: process.env.STRIPE_PRICE_BALANCE_AT_EVENT || "",
    pricePayInFull: process.env.STRIPE_PRICE_PAY_IN_FULL || "",
    priceExtraNight: process.env.STRIPE_PRICE_EXTRA_NIGHT || ""
  },
  email: {
    resendApiKey: process.env.RESEND_API_KEY || "",
    from: process.env.EMAIL_FROM || "Wayne and Terina <hello@grabanothergear.ai>"
  },
  sms: {
    accountSid: process.env.TWILIO_ACCOUNT_SID || "",
    authToken: process.env.TWILIO_AUTH_TOKEN || "",
    from: process.env.TWILIO_FROM || "",
    waynePhone: process.env.WAYNE_PHONE || ""
  },
  folk: {
    webhookUrl: process.env.FOLK_WEBHOOK_URL || "",
    apiToken: process.env.FOLK_API_TOKEN || ""
  }
};

export function notionEnabled() {
  return Boolean(config.notion.token && config.notion.offeringsDbId && config.notion.ordersDbId);
}

export function stripeEnabled() {
  return Boolean(config.stripe.secretKey);
}
