import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";
import { query } from "./db";

export const CUSTOMER_COOKIE = "vn_customer_session";
const SESSION_TTL_DAYS = 30;

export type AccessStatus = "PROVISIONAL" | "ACTIVE" | "REVOKED";
export type ProductId = "thu-vien-chung-khoan" | "investment-course" | "investment-course-3-nguyen-tac" | "investment-course-kien-thuc-co-ban" | "investment-consulting";

export const PRODUCTS: Record<ProductId, { name: string; amount: number; grantsAccess: boolean; accessMonths?: number }> = {
  "thu-vien-chung-khoan": { name: "Thư viện chứng khoán", amount: 750000, grantsAccess: true, accessMonths: 1 },
  "investment-course": { name: "Khóa học đầu tư", amount: 3000000, grantsAccess: false },
  "investment-course-3-nguyen-tac": { name: "Khóa học: 3 nguyên tắc & Kỹ thuật giao dịch của Nghĩa", amount: 10000000, grantsAccess: false },
  "investment-course-kien-thuc-co-ban": { name: "Khóa học: Kiến thức cơ bản về tài chính chứng khoán", amount: 2000000, grantsAccess: false },
  "investment-consulting": { name: "Tư vấn đầu tư 1-1", amount: 3000000, grantsAccess: false },
};

export function isProductId(v: unknown): v is ProductId {
  return typeof v === "string" && v in PRODUCTS;
}

export function normalizeEmail(email: unknown): string {
  return String(email || "").trim().toLowerCase();
}
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}
export function makeOrderCode(): string {
  // 10 chars, cryptographically random, easy to read
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "DH";
  for (let i = 0; i < 8; i++) out += alphabet[randomInt(0, alphabet.length)];
  return out;
}
export function makeCustomerId(): string {
  const n = String(randomInt(0, 1_000_000)).padStart(6, "0");
  return `NI${n}`;
}
export function makePassword(): string {
  // 16 chars, URL/email safe, no ambiguous chars
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  let out = "";
  for (let i = 0; i < 16; i++) out += alphabet[randomInt(0, alphabet.length)];
  return out;
}

function b64(buf: Buffer) { return buf.toString("base64url"); }
function unb64(s: string) { return Buffer.from(s, "base64url"); }

export function hashPassword(password: string): string {
  // scrypt (built-in, strong). Format: scrypt$N$r$p$salt$hash
  const N = 16384, r = 8, p = 1;
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 32, { N, r, p });
  return `scrypt$${N}$${r}$${p}$${b64(salt)}$${b64(hash)}`;
}
export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [alg, nStr, rStr, pStr, saltB64, hashB64] = stored.split("$");
    if (alg !== "scrypt" || !nStr || !rStr || !pStr || !saltB64 || !hashB64) return false;
    const N = Number(nStr), r = Number(rStr), p = Number(pStr);
    const salt = unb64(saltB64);
    const expected = unb64(hashB64);
    const actual = scryptSync(password, salt, expected.length, { N, r, p });
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
export function makeSessionToken(): string {
  return b64(randomBytes(32));
}

export async function findAccountByOrderCode(orderCode: string) {
  const rows = await query<any>("SELECT * FROM paid_customer WHERE order_code = $1 LIMIT 1", [orderCode]);
  return rows[0] ?? null;
}
export async function findAccountByCustomerId(customerId: string) {
  const rows = await query<any>("SELECT * FROM paid_customer WHERE customer_id = $1 LIMIT 1", [customerId.trim().toUpperCase()]);
  return rows[0] ?? null;
}

export async function createPaidCustomer(input: {
  customerId: string; orderCode: string; email: string; productId: ProductId; amount: number; passwordHash: string;
}) {
  const rows = await query<any>(
    `INSERT INTO paid_customer (customer_id, order_code, customer_email, product_id, amount_vnd, password_hash, access_status)
     VALUES ($1,$2,$3,$4,$5,$6,'PROVISIONAL')
     ON CONFLICT (order_code) DO NOTHING
     RETURNING *`,
    [input.customerId, input.orderCode, input.email, input.productId, input.amount, input.passwordHash],
  );
  return rows[0] ?? null;
}

export async function markCredentialEmailSent(customerId: number) {
  await query("UPDATE paid_customer SET credential_email_sent_at = now(), updated_at = now() WHERE id = $1", [customerId]);
}

export async function createSession(customerId: number) {
  const token = makeSessionToken();
  const tokenHash = hashToken(token);
  const expires = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  await query(
    "INSERT INTO paid_session (customer_id, token_hash, expires_at) VALUES ($1,$2,$3)",
    [customerId, tokenHash, expires.toISOString()],
  );
  return { token, expires };
}

export async function getSessionFromRequest(request: Request) {
  const raw = request.headers.get("cookie")?.split(";").map((p) => p.trim()).find((p) => p.startsWith(`${CUSTOMER_COOKIE}=`))?.slice(CUSTOMER_COOKIE.length + 1);
  if (!raw) return null;
  const tokenHash = hashToken(raw);
  const rows = await query<any>(
    `SELECT s.id as session_id, s.expires_at, s.token_hash, c.*
     FROM paid_session s JOIN paid_customer c ON c.id = s.customer_id
     WHERE s.token_hash = $1 AND s.expires_at > now() LIMIT 1`,
    [tokenHash],
  );
  const row = rows[0];
  if (!row) return null;
  return row;
}

export async function deleteSessionByRequest(request: Request) {
  const raw = request.headers.get("cookie")?.split(";").map((p) => p.trim()).find((p) => p.startsWith(`${CUSTOMER_COOKIE}=`))?.slice(CUSTOMER_COOKIE.length + 1);
  if (!raw) return;
  await query("DELETE FROM paid_session WHERE token_hash = $1", [hashToken(raw)]);
}

export async function deleteSessionsForCustomer(customerId: number) {
  await query("DELETE FROM paid_session WHERE customer_id = $1", [customerId]);
}

export function sessionCookie(token: string, expires: Date) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${CUSTOMER_COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Expires=${expires.toUTCString()}${secure}`;
}
export function clearSessionCookie() {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${CUSTOMER_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`;
}

export function isAccessAllowed(status: unknown): status is AccessStatus {
  return status === "PROVISIONAL" || status === "ACTIVE";
}
