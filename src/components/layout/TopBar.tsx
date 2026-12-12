import Link from "next/link";
import type { ReactNode } from "react";

export default function TopBar({ active, children, onDashboardClick }: { active: "dashboard" | "stocks" | "about" | "products" | "product-detail"; children?: ReactNode; onDashboardClick?: () => void }) {
  const isTerminal = active === "dashboard" || active === "stocks";
  const logoSrc = isTerminal
    ? "/logo/White-and-Blue-on-light-symbol-128px.png"
    : "/logo/Gold-and-Navy-on-dark-symbol-128px.png";
  return (
    <header className="topbar">
      <Link href="/" className="logo" aria-label="Trang chủ VN Terminal" onClick={onDashboardClick}>
        <img src={logoSrc} alt="VN" width={30} height={30} />
      </Link>
      <nav>
        {active === "dashboard" || active === "stocks" ? <>
          <Link href="/" aria-current={active === "dashboard" ? "page" : undefined} onClick={onDashboardClick}>Tổng quan</Link>
          <Link href="/?mode=stocks" aria-current={active === "stocks" ? "page" : undefined}>Cổ phiếu</Link>
        </> : null}
        {active === "about" || active === "products" || active === "product-detail" ? <Link href="/">Terminal</Link> : null}
        <a href="/profile-reference.html" aria-current={active === "about" ? "page" : undefined}>Profile</a>
        <a href="/product-showcase.html" aria-current={active === "products" || active === "product-detail" ? "page" : undefined}>{active === "product-detail" ? "Sản phẩm & Dịch vụ" : "Sản phẩm"}</a>
      </nav>
      {children}
    </header>
  );
}
