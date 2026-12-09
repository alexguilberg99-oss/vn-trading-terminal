import Link from "next/link";
import type { ReactNode } from "react";

export default function TopBar({ active, children }: { active: "dashboard" | "stocks" | "about" | "products" | "product-detail"; children?: ReactNode }) {
  return (
    <header className="topbar">
      <Link href="/" className="logo" aria-label="Trang chủ VN Terminal">VN</Link>
      <nav>
        {active === "dashboard" || active === "stocks" ? <>
          <Link href="/" aria-current={active === "dashboard" ? "page" : undefined}>Tổng quan</Link>
          <Link href="/?mode=stocks" aria-current={active === "stocks" ? "page" : undefined}>Cổ phiếu</Link>
        </> : null}
        {active === "about" || active === "products" || active === "product-detail" ? <Link href="/">Terminal</Link> : null}
        <Link href="/about" aria-current={active === "about" ? "page" : undefined}>Profile</Link>
        <Link href="/products" aria-current={active === "products" || active === "product-detail" ? "page" : undefined}>{active === "product-detail" ? "Sản phẩm & Dịch vụ" : "Sản phẩm"}</Link>
      </nav>
      {children}
    </header>
  );
}
