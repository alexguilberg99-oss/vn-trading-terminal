import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { isLibraryAuthed } from "../../lib/libraryAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!(await isLibraryAuthed())) {
    const url = new URL("/account/login", request.url);
    url.searchParams.set("next", "/library");
    return NextResponse.redirect(url, 303);
  }

  const filePath = path.join(process.cwd(), "src", "content", "LIBRARY.html");
  let html = await readFile(filePath, "utf8");

  // Rewrite local image refs through an authenticated asset route.
  html = html.replace(/src="(?!https?:|data:|\/)([^"]+)"/g, (_m, p1) =>
    `src="/library/asset?name=${encodeURIComponent(p1)}"`);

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
