import { config } from "./config.js";
import { base64urlDecode, base64urlEncode, hmac, timingSafeEqual } from "./utils.js";

function createToken(payload, ttlSeconds) {
  const enriched = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds
  };
  const encoded = base64urlEncode(enriched);
  return `${encoded}.${hmac(encoded, config.appSecret)}`;
}

function verifyToken(token, expectedPurpose) {
  if (!token || !token.includes(".")) return { ok: false, reason: "missing" };
  const [encoded, signature] = token.split(".");
  const expected = hmac(encoded, config.appSecret);
  if (!timingSafeEqual(signature || "", expected)) return { ok: false, reason: "bad-signature" };
  const payload = base64urlDecode(encoded);
  if (payload.purpose !== expectedPurpose) return { ok: false, reason: "wrong-purpose" };
  if (payload.exp < Math.floor(Date.now() / 1000)) return { ok: false, reason: "expired" };
  return { ok: true, payload };
}

export function createPaymentToken({ orderId, slug }, ttlSeconds = 60 * 60 * 24 * 30) {
  return createToken({ purpose: "payment", orderId, slug }, ttlSeconds);
}

export function verifyPaymentToken(token) {
  return verifyToken(token, "payment");
}

export function createAdminToken(email, ttlSeconds = 60 * 15) {
  return createToken({ purpose: "admin", email }, ttlSeconds);
}

export function verifyAdminToken(token) {
  return verifyToken(token, "admin");
}
