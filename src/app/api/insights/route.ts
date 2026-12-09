import { NextResponse } from "next/server";
import { hasDb, query } from "../../../lib/db";
import { isAdminRequest } from "../../../lib/adminAuth";

export const dynamic = "force-dynamic";
export async function GET() {
  if (!hasDb()) return NextResponse.json({ posts: [], configured: false });
  try {
    const posts = await query<{ id: number; title: string; body: string; publishedAt: string }>("SELECT id, title, body, published_at AS \"publishedAt\" FROM expert_insight ORDER BY published_at DESC LIMIT 30");
    return NextResponse.json({ posts, configured: true });
  } catch (error) {
    console.error("Unable to load expert insights", error);
    return NextResponse.json({ posts: [], configured: true, error: "Chưa tạo bảng expert_insight trong cơ sở dữ liệu." }, { status: 503 });
  }
}
export async function POST(request: Request) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Bạn cần đăng nhập quyền quản trị." }, { status: 401 });
  if (!hasDb()) return NextResponse.json({ error: "Chưa cấu hình DATABASE_URL." }, { status: 503 });
  const input = await request.json().catch(() => ({}));
  const title = typeof input.title === "string" ? input.title.trim().slice(0, 180) : "";
  const body = typeof input.body === "string" ? input.body.trim().slice(0, 12000) : "";
  if (!title || !body) return NextResponse.json({ error: "Vui lòng nhập tiêu đề và nội dung." }, { status: 400 });
  const [post] = await query("INSERT INTO expert_insight (title, body) VALUES ($1, $2) RETURNING id, title, body, published_at AS \"publishedAt\"", [title, body]);
  return NextResponse.json({ post }, { status: 201 });
}
