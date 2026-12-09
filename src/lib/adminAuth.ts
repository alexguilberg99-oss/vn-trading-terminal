import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE = "vn_admin_session";
function signature(payload: string, secret: string) { return createHmac("sha256", secret).update(payload).digest("hex"); }
export function createAdminSession(secret: string) {
  const payload = String(Date.now());
  return `${payload}.${signature(payload, secret)}`;
}
export function isAdminRequest(request: Request) {
  const secret = process.env.ADMIN_PASSWORD;
  if (!secret) return false;
  const raw = request.headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  if (!raw) return false;
  const [payload, mac] = raw.split(".");
  if (!payload || !mac || Date.now() - Number(payload) > 24 * 60 * 60 * 1000) return false;
  const expected = signature(payload, secret);
  const a = Buffer.from(mac); const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
export const adminCookie = COOKIE;
export function matchesAdminPassword(value: unknown) {
  const secret = process.env.ADMIN_PASSWORD;
  if (!secret || typeof value !== "string") return false;
  const a = Buffer.from(value); const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}
