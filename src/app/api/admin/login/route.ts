import { NextResponse } from "next/server";
import { adminCookie, createAdminSession, matchesAdminPassword } from "../../../../lib/adminAuth";

export async function POST(request: Request) {
  if (!process.env.ADMIN_PASSWORD) return NextResponse.json({ error: "Chưa cấu hình quyền quản trị." }, { status: 503 });
  const { password } = await request.json().catch(() => ({}));
  if (!matchesAdminPassword(password)) return NextResponse.json({ error: "Mật khẩu không đúng." }, { status: 401 });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(adminCookie, createAdminSession(process.env.ADMIN_PASSWORD), { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 86400 });
  return response;
}
