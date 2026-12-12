"use client";
import { useEffect, useState } from "react";
import { num, pct, tone } from "./shared";
import type { ProfitPeriod, RsPoint } from "./types";

function rsLabel(v: number | null) {
  if (v == null) return "—";
  const sign = v > 0 ? "+" : "";
  return `${sign}${num(v, 2)}%`;
}

function signalLabel(s: RsPoint["signal"]) {
  if (s === "Outperforming") return "Vượt trội";
  if (s === "Underperforming") return "Kém hơn";
  if (s === "Neutral") return "Trung tính";
  return "Chưa có dữ liệu";
}

function formatMoney(v: number | null) {
  if (v == null) return "—";
  const abs = Math.abs(v);
  const sign = v < 0 ? "-" : "";
  if (abs >= 1e12) return `${sign}${num(abs / 1e12, 2)} nghìn tỷ`;
  if (abs >= 1e9) return `${sign}${num(abs / 1e9, 1)} tỷ`;
  if (abs >= 1e6) return `${sign}${num(abs / 1e6, 1)} triệu`;
  return `${sign}${num(abs, 0)}`;
}

export function RsPanel({ symbol, rs }: { symbol: string; rs: RsPoint[] | null | undefined }) {
  const points = rs ?? [];
  return (
    <section className="panel quarterly-card">
      <header><h2>RS so với VNI</h2></header>
      <p className="quarterly-period">Sức mạnh tương đối theo {points.map((p) => `${p.sessions}` ).join(", ") || "5, 21, 60, 252"} phiên</p>
      {points.length === 0 ? (
        <div className="quarterly-placeholder">Chưa có dữ liệu giá để tính RS cho {symbol}.</div>
      ) : (
        <div className="rs-grid">
          {points.map((p) => (
            <div key={p.sessions} className="rs-item">
              <span className="rs-window">N = {p.sessions} phiên</span>
              <strong className={tone(p.value)}>{rsLabel(p.value)}</strong>
              <span className={`rs-signal ${p.signal === "Outperforming" ? "up" : p.signal === "Underperforming" ? "down" : "muted"}`}>
                {signalLabel(p.signal)}
              </span>
              {p.stockReturn != null && p.vniReturn != null ? (
                <span className="muted rs-note">{symbol} {pct(p.stockReturn)} · VNI {pct(p.vniReturn)}</span>
              ) : <span className="muted rs-note">Thiếu dữ liệu kỳ so sánh</span>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function ProfitHistoryPanel({ symbol }: { symbol: string }) {
  const [rows, setRows] = useState<ProfitPeriod[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let dead = false;
    setRows(null); setErr(null);
    fetch(`/api/financials/${encodeURIComponent(symbol)}`, { cache: "no-store" })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data?.error || `HTTP ${r.status}`);
        return data as ProfitPeriod[];
      })
      .then((data) => { if (!dead) setRows(data); })
      .catch((e) => { if (!dead) setErr(e instanceof Error ? e.message : "Lỗi tải dữ liệu"); });
    return () => { dead = true; };
  }, [symbol]);

  const max = Math.max(1, ...(rows ?? []).map((r) => Math.abs(r.netProfit ?? 0)));
  return (
    <section className="panel quarterly-card">
      <header><h2>Lịch sử lợi nhuận</h2></header>
      <p className="quarterly-period">Theo quý • 4 năm gần nhất</p>
      {err ? <p className="warnline">{err}</p> : null}
      {rows === null ? (
        <div className="quarterly-placeholder">Đang tải dữ liệu lợi nhuận...</div>
      ) : rows.length === 0 ? (
        <div className="quarterly-placeholder">Chưa có dữ liệu lợi nhuận theo quý cho {symbol}.</div>
      ) : (
        <div className="profit-chart" role="img" aria-label={`Lịch sử lợi nhuận theo quý của ${symbol}`}>
          <div className="profit-bars">
            {rows.map((r) => {
              const v = r.netProfit ?? 0;
              const h = Math.max(2, (Math.abs(v) / max) * 100);
              const positive = v >= 0;
              return (
                <div key={`${r.year}-Q${r.quarter}`} className="profit-col" title={`Q${r.quarter}/${r.year}: ${formatMoney(r.netProfit)}`}>
                  <div className="profit-pos">{positive && r.netProfit != null ? <i style={{ height: `${h}%`, background: "var(--up)" }} /> : null}</div>
                  <div className="profit-zero" />
                  <div className="profit-neg">{!positive && r.netProfit != null ? <i style={{ height: `${h}%`, background: "var(--down)" }} /> : null}</div>
                  <span className="profit-label">Q{r.quarter}/{String(r.year).slice(-2)}</span>
                </div>
              );
            })}
          </div>
          <div className="profit-legend muted">
            <span>Lợi nhuận sau thuế theo quý</span>
            <span>Mới nhất: {(() => { const last = rows[rows.length - 1]; return last ? `Q${last.quarter}/${last.year} ${formatMoney(last.netProfit)}` : "—"; })()}</span>
          </div>
        </div>
      )}
    </section>
  );
}
