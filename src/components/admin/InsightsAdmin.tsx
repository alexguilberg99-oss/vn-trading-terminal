"use client";
import { useEffect, useState, type FormEvent } from "react";

type Post = { id: number; title: string; body: string; publishedAt: string };
export default function InsightsAdmin() {
  const [posts, setPosts] = useState<Post[]>([]); const [password, setPassword] = useState("");
  const [title, setTitle] = useState(""); const [body, setBody] = useState(""); const [message, setMessage] = useState("");
  async function load() { const r = await fetch("/api/insights"); const d = await r.json(); setPosts(d.posts ?? []); if (d.error) setMessage(d.error); }
  useEffect(() => { void load(); }, []);
  async function login(e: FormEvent) { e.preventDefault(); const r = await fetch("/api/admin/login", { method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({password}) }); const d=await r.json(); setMessage(r.ok ? "Đã đăng nhập quyền quản trị." : d.error); }
  async function publish(e: FormEvent) { e.preventDefault(); const r=await fetch("/api/insights",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({title,body})});const d=await r.json();setMessage(r.ok?"Đã đăng bài nhận định.":d.error);if(r.ok){setTitle("");setBody("");await load();} }
  return <main className="admin-page"><section className="panel admin-card"><p className="eyebrow">CẬP NHẬT HẰNG NGÀY</p><h1>Nhận định chuyên gia</h1><p className="muted">Bài viết được đăng công khai trên Terminal sau khi xuất bản.</p>
    <form className="admin-form" onSubmit={login}><label>Mật khẩu quản trị<input type="password" autoComplete="current-password" value={password} onChange={(e)=>setPassword(e.target.value)} /></label><button type="submit">Đăng nhập</button></form>
    <form className="admin-form" onSubmit={publish}><label>Tiêu đề<input value={title} maxLength={180} onChange={(e)=>setTitle(e.target.value)} placeholder="Nhận định thị trường hôm nay" /></label><label>Nội dung<textarea value={body} maxLength={12000} rows={8} onChange={(e)=>setBody(e.target.value)} /></label><button className="cta" type="submit">Đăng nhận định</button></form>
    {message && <p role="status" className="admin-message">{message}</p>}
    <h2>Bài đã đăng</h2>{posts.map((post)=><article key={post.id} className="admin-post"><h3>{post.title}</h3><p className="muted">{new Date(post.publishedAt).toLocaleString("vi-VN")}</p><p>{post.body}</p></article>)}
  </section></main>;
}
