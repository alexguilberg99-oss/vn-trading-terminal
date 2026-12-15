import { NextResponse } from "next/server";
import { findAccountByCustomerId, verifyPassword, isAccessAllowed, createSession, sessionCookie } from "../../../../lib/paidAccess";

export const runtime = "nodejs";

// Very small in-memory rate limit (best-effort per server instance). Netlify/serverless instances are ephemeral,
// but this still helps against simple bursts. Primary protection is strong passwords + generic errors.
const attempts = new Map<string, { count: number; resetAt: number }>();
function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const cur = attempts.get(key);
  if (!cur || cur.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (cur.count >= limit) return false;
  cur.count += 1;
  return true;
}

function bad(status = 401) {
  return NextResponse.json({ ok: false, error: "Mã khách hàng hoặc mật khẩu không đúng." }, { status });
}

export async function POST(request: Request) {
  let body: any;
  try { body = await request.json(); } catch { return bad(400); }
  const customerId = String(body?.customerId || "").trim().toUpperCase();
  const password = String(body?.password || "");
  if (!customerId || !password) return bad(400);

  const ip = request.headers.get("x-nf-client-connection-ip") || request.headers.get("x-forwarded-for") || "unknown";
  if (!rateLimit(`login:${ip}`, 20, 10 * 60 * 1000) || !rateLimit(`loginid:${customerId}`, 10, 10 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Quá nhiều lần thử. Vui lòng thử lại sau." }, { status: 429 });
  }

  const account = await findAccountByCustomerId(customerId);
  if (!account) return bad();
  if (!isAccessAllowed(account.access_status)) return bad();
  if (!verifyPassword(password, account.password_hash)) return bad();

  const session = await createSession(account.id);
  const res = NextResponse.json({
    ok: true,
    customer: { customerId: account.customer_id, email: account.customer_email, accessStatus: account.access_status, productId: account.product_id },
  });
  res.headers.set("Set-Cookie", sessionCookie(session.token, session.expires));
  return res;
}
