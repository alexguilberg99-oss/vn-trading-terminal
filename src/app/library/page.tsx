import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { query } from "../../lib/db";
import { CUSTOMER_COOKIE, hashToken, isAccessAllowed } from "../../lib/paidAccess";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function getCustomer() {
  const cookieStore = await cookies();
  const token = cookieStore.get(CUSTOMER_COOKIE)?.value;
  if (!token) return null;
  const tokenHash = hashToken(token);
  const rows = await query<any>(
    `SELECT c.customer_id, c.customer_email, c.access_status, c.product_id
     FROM paid_session s JOIN paid_customer c ON c.id = s.customer_id
     WHERE s.token_hash = $1 AND s.expires_at > now() LIMIT 1`,
    [tokenHash]
  );
  const row = rows[0];
  if (!row || !isAccessAllowed(row.access_status)) return null;
  return row;
}

export default async function LibraryPage() {
  const customer = await getCustomer();
  if (!customer) redirect("/account/login?next=/library");

  return (
    <main style={{ minHeight: "100vh", background: "#f6f8f9", color: "#212327", fontFamily: "Roboto, Arial, sans-serif" }}>
      <header style={{ background: "#fff", borderBottom: "1px solid #e4e8eb", padding: "14px 20px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
        <a href="/" style={{ display: "inline-flex", alignItems: "center", gap: 10, textDecoration: "none", color: "#212327" }}>
          <img src="/logo/Gold-and-Navy-on-dark-symbol-128px.png" alt="" width={32} height={32} style={{ borderRadius: 10 }} />
          <span style={{ fontWeight: 700 }}>Nghĩa's Insight</span>
        </a>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 14 }}>
          <span style={{ color: "#69717a" }}>{customer.customer_id}</span>
          <form action="/api/auth/logout" method="post">
            <button type="submit" style={{ border: "1px solid #d7dde1", background: "#fff", color: "#212327", padding: "8px 12px", borderRadius: 8, cursor: "pointer" }}>Đăng xuất</button>
          </form>
        </div>
      </header>

      <div style={{ maxWidth: 980, margin: "0 auto", padding: "32px 20px 60px" }}>
        <p style={{ margin: 0, color: "#2f7789", fontSize: 12, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase" }}>Thư viện chứng khoán</p>
        <h1 style={{ margin: "8px 0 10px", fontSize: 36, lineHeight: 1.15 }}>Chào mừng bạn đến với thư viện</h1>
        <p style={{ margin: "0 0 24px", color: "#69717a", lineHeight: 1.75, maxWidth: 760 }}>
          Đây là khu vực dành cho thành viên đã đăng ký Thư viện chứng khoán. Quyền truy cập của bạn đang ở trạng thái <strong>{customer.access_status === "ACTIVE" ? "đã xác nhận" : "chờ xác nhận thanh toán thủ công"}</strong>.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 }}>
          {[
            { n: "01", title: "Căn bản về cổ phiếu và trái phiếu", desc: "Nền tảng về thị trường, cách đọc thông tin và hiểu bản chất sản phẩm." },
            { n: "02", title: "Chứng chỉ quỹ (CCQ), chứng quyền (CW) và phái sinh", desc: "Các sản phẩm phổ biến, rủi ro và tình huống sử dụng phù hợp." },
            { n: "03", title: "Các phương pháp phân tích phổ biến trên thị trường", desc: "Tổng quan các cách tiếp cận để bạn có khung đánh giá rõ ràng." },
            { n: "04", title: "Phương pháp độc quyền của Hoàng Trọng Nghĩa", desc: "Tư duy, nguyên tắc và cách áp dụng thực tế từ kinh nghiệm cá nhân." },
          ].map((m) => (
            <article key={m.n} style={{ background: "#fff", border: "1px solid #e4e8eb", borderRadius: 12, padding: 20 }}>
              <div style={{ width: 34, height: 34, borderRadius: 999, background: "#eaf2f3", color: "#2f7789", display: "grid", placeItems: "center", fontWeight: 700, fontSize: 13 }}>{m.n}</div>
              <h2 style={{ margin: "14px 0 8px", fontSize: 20, lineHeight: 1.35 }}>{m.title}</h2>
              <p style={{ margin: 0, color: "#69717a", lineHeight: 1.7, fontSize: 14 }}>{m.desc}</p>
              <p style={{ margin: "14px 0 0", color: "#8b9298", fontSize: 13 }}>Nội dung sẽ được cập nhật trong khu vực này.</p>
            </article>
          ))}
        </div>

        <div style={{ marginTop: 24, background: "#fff", border: "1px solid #e4e8eb", borderRadius: 12, padding: 20 }}>
          <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>Thông tin tài khoản</h2>
          <p style={{ margin: 0, color: "#69717a", lineHeight: 1.8, fontSize: 14 }}>
            Mã khách hàng: <strong style={{ color: "#212327" }}>{customer.customer_id}</strong><br />
            Email: <strong style={{ color: "#212327" }}>{customer.customer_email}</strong><br />
            Trạng thái truy cập: <strong style={{ color: "#212327" }}>{customer.access_status}</strong>
          </p>
        </div>
      </div>
    </main>
  );
}
