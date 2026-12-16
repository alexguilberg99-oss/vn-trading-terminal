"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";

type Post = { id: number; title: string; body: string; publishedAt: string };

export default function InsightsPanel() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loaded, setLoaded] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    fetch("/api/insights", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d?.posts) setPosts(d.posts); })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const latest = posts[0];

  return (
    <>
      <section className="panel">
        <header>
          <h2>
            <button
              className="insights-tab"
              id="insights-open"
              type="button"
              aria-haspopup="dialog"
              aria-controls="insights-dialog"
              onClick={() => dialogRef.current?.showModal()}
            >
              Nhận định chuyên gia <span aria-hidden="true">↗</span>
            </button>
          </h2>
        </header>
        {latest ? (
          <div className="insight-teaser">
            <p><b>{latest.title}</b><br />{latest.body.slice(0, 140)}{latest.body.length > 140 ? "…" : ""}</p>
            <span>{posts.length} bài viết</span>
          </div>
        ) : (
          <p className="muted">{loaded ? "Nhận định thị trường hàng ngày của Hoàng Trương Nghĩa sẽ xuất hiện tại đây." : "Đang tải nhận định..."}</p>
        )}
      </section>

      <dialog className="overview-insights-dialog" id="insights-dialog" ref={dialogRef} aria-modal="true" aria-labelledby="insights-dialog-title">
        <header className="overview-dialog-head">
          <h2 id="insights-dialog-title">Nhận định chuyên gia</h2>
          <button className="overview-dialog-close" type="button" aria-label="Đóng nhận định" onClick={() => dialogRef.current?.close()}>×</button>
        </header>
        <div className="overview-dialog-content" id="insight-modal-content">
          {posts.length ? (
            <div className="insight-list">
              {posts.map((p) => (
                <article key={p.id}>
                  <p className="muted">{new Date(p.publishedAt).toLocaleDateString("vi-VN")}</p>
                  <h3>{p.title}</h3>
                  <p className="insight-copy">{p.body}</p>
                </article>
              ))}
            </div>
          ) : (
            <p className="muted">Chưa có bài nhận định nào.</p>
          )}
          <Link href="/admin/insights" className="text-link">Quản trị bài viết</Link>
        </div>
      </dialog>
    </>
  );
}
