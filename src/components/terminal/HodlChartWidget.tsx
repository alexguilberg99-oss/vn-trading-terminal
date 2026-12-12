"use client";

export default function HodlChartWidget({ symbol }: { symbol: string }) {
  const src = `/hodl-chart.html?symbol=${encodeURIComponent(symbol)}`;
  return <iframe className="tradingview" title={`Biểu đồ ${symbol}`} src={src} loading="lazy" />;
}
