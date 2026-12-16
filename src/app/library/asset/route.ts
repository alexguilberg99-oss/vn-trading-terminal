import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { isLibraryAuthed } from "../../../lib/libraryAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

export async function GET(request: Request) {
  if (!(await isLibraryAuthed())) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const url = new URL(request.url);
  const raw = url.searchParams.get("name") || "";
  const name = path.basename(raw);
  if (!name || name !== raw || !/^[\w.\- ()]+\.(png|jpe?g|webp|gif|svg)$/i.test(name)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const file = path.join(process.cwd(), "src", "content", "library-assets", name);
  let bytes: Buffer;
  try {
    bytes = await readFile(file);
  } catch {
    return NextResponse.json({ ok: false }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": MIME[path.extname(name).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "private, no-store",
    },
  });
}
