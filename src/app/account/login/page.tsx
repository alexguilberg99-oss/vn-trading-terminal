"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [customerId, setCustomerId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [next, setNext] = useState("/library");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const n = params.get("next");
    if (n && n.startsWith("/")) setNext(n);
    fetch("/api/auth/me", { cache: "no-store" }).then((r) => { if (r.ok) router.replace(n && n.startsWith("/") ? n : "/library"); }).catch(() => {});
  }, [router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setError(data?.error || "Đăng nhập không thành công.");
        return;
      }
      router.replace(next);
    } catch {
      setError("Không thể kết nối. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ minHeight: "100vh", background: "#f6f8f9", color: "#212327", fontFamily: "Roboto, Arial, sans-serif", padding: "40px 16px" }}>
      <div style={{ maxWidth: 460, margin: "0 auto" }}>
        <a href="/" style={{ display: "inline-flex", alignItems: "center", gap: 10, textDecoration: "none", color: "#212327", marginBottom: 24 }}>
          <img src="/logo/Gold-and-Navy-on-dark-symbol-128px.png" alt="" width={34} height={34} style={{ borderRadius: 10 }} />
          <span style={{ fontWeight: 700 }}>Nghĩa's Insight</span>
        </a>
        <div style={{ background: "#fff", border: "1px solid #e4e8eb", borderRadius: 12, padding: 28, boxShadow: "0 8px 28px #18232b0c" }}>
          <p style={{ margin: 0, color: "#2f7789", fontSize: 12, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase" }}>Khu vực thành viên</p>
          <h1 style={{ margin: "8px 0 8px", fontSize: 30, lineHeight: 1.2 }}>Đăng nhập Thư viện</h1>
          <p style={{ margin: "0 0 20px", color: "#69717a", fontSize: 14, lineHeight: 1.7 }}>
            Dùng mã khách hàng và mật khẩu đã được gửi qua email sau khi bạn xác nhận thanh toán.
          </p>
          <form onSubmit={onSubmit}>
            <label style={{ display: "block", fontSize: 14, fontWeight: 500, marginBottom: 6 }} htmlFor="customerId">Mã khách hàng</label>
            <input id="customerId" value={customerId} onChange={(e) => setCustomerId(e.target.value)} autoComplete="username" required
              placeholder="Ví dụ: NI123456"
              style={{ width: "100%", padding: "12px 13px", border: "1px solid #cfd5d9", borderRadius: 8, fontSize: 15, marginBottom: 14 }} />
            <label style={{ display: "block", fontSize: 14, fontWeight: 500, marginBottom: 6 }} htmlFor="password">Mật khẩu</label>
            <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required
              placeholder="Nhập mật khẩu"
              style={{ width: "100%", padding: "12px 13px", border: "1px solid #cfd5d9", borderRadius: 8, fontSize: 15, marginBottom: 14 }} />
            {error ? <div style={{ background: "#fff5f5", border: "1px solid #f2d6d6", color: "#a33a3a", padding: "10px 12px", borderRadius: 8, fontSize: 14, marginBottom: 14 }}>{error}</div> : null}
            <button type="submit" disabled={loading}
              style={{ width: "100%", padding: "13px 16px", border: 0, borderRadius: 8, background: "#2f7789", color: "#fff", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>
              {loading ? "Đang đăng nhập..." : "Đăng nhập"}
            </button>
          </form>
          <p style={{ margin: "16px 0 0", color: "#69717a", fontSize: 13, lineHeight: 1.7 }}>
            Chưa có tài khoản? <a href="/product-library.html" style={{ color: "#2f7789" }}>Đăng ký Thư viện chứng khoán</a>.
          </p>
          <p style={{ margin: "8px 0 0", color: "#69717a", fontSize: 13, lineHeight: 1.7 }}>
            Cần hỗ trợ? Liên hệ qua nút hỗ trợ trên trang sản phẩm hoặc phản hồi email xác nhận.
          </p>
        </div>
      </div>
    </main>
  );
}
