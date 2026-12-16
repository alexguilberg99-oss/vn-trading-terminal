import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { query } from "../../lib/db";
import { CUSTOMER_COOKIE, hashToken, isAccessAllowed } from "../../lib/paidAccess";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function isAuthed() {
  const cookieStore = await cookies();
  const token = cookieStore.get(CUSTOMER_COOKIE)?.value;
  if (!token) return false;
  const tokenHash = hashToken(token);
  const rows = await query<any>(
    `SELECT c.access_status
     FROM paid_session s JOIN paid_customer c ON c.id = s.customer_id
     WHERE s.token_hash = $1 AND s.expires_at > now() LIMIT 1`,
    [tokenHash]
  );
  const row = rows[0];
  return !!row && isAccessAllowed(row.access_status);
}

export async function GET(request: Request) {
  const ok = await isAuthed();
  if (!ok) {
    const url = new URL("/account/login", request.url);
    url.searchParams.set("next", "/library");
    return NextResponse.redirect(url, 303);
  }

  const filePath = path.join(process.cwd(), "src", "content", "LIBRARY.html");
  let html = await readFile(filePath, "utf8");

  // Rewrite local image refs to /library-assets/...
  html = html.replace(/src="(?!https?:|data:|\/)([^"]+)"/g, (_m, p1) => 'src="/library-assets/' + encodeURI(p1) + '"');

  // Inject a small top bar with logout link (non-invasive)
  const logoutBar = `
  <div style="position:fixed;top:10px;right:12px;z-index:99999;font-family:Arial,sans-serif">
    <form action="/api/auth/logout" method="post" style="margin:0">
      <button type="submit" style="border:1px solid #d7dde1;background:#fff;color:#212327;padding:8px 12px;border-radius:8px;cursor:pointer;font-size:13px">Đăng xuất</button>
    </form>
  </div>`;
  html = html.replace("</body>", `${logoutBar}\n</body>`);

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
    },
  });
}
