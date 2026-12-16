import { NextResponse } from "next/server";
import { clearSessionCookie, deleteSessionByRequest } from "../../../../lib/paidAccess";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try { await deleteSessionByRequest(request); } catch { /* ignore */ }
  const accept = request.headers.get("accept") || "";
  if (accept.includes("text/html")) {
    const res = NextResponse.redirect(new URL("/account/login", request.url), 303);
    res.headers.set("Set-Cookie", clearSessionCookie());
    return res;
  }
  const res = NextResponse.json({ ok: true });
  res.headers.set("Set-Cookie", clearSessionCookie());
  return res;
}
