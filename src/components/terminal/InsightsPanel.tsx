"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Panel } from "./shared";

type Post = { id: number; title: string; body: string; publishedAt: string };
export default function InsightsPanel() {
  const [posts, setPosts] = useState<Post[]>([]);
  useEffect(() => { fetch("/api/insights").then((r) => r.ok ? r.json() : null).then((d) => { if (d?.posts) setPosts(d.posts); }).catch(() => {}); }, []);
  return <Panel title="Nhận định chuyên gia" actions={<Link href="/admin/insights" className="text-link">Quản trị bài viết</Link>}>
    {posts.length ? <div className="insight-list">{posts.slice(0, 4).map((p) => <article key={p.id}><p className="muted">{new Date(p.publishedAt).toLocaleDateString("vi-VN")}</p><h3>{p.title}</h3><p className="insight-copy">{p.body}</p></article>)}</div> : <p className="muted">Nhận định thị trường hằng ngày của Hoàng Trọng Nghĩa sẽ xuất hiện tại đây.</p>}
  </Panel>;
}
