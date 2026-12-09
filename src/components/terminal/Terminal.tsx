"use client";
import { useEffect, useState, type FormEvent } from "react";
import TopBar from "../layout/TopBar";
import BrokerHero from "../marketing/BrokerHero";
import ChartPanel from "./ChartPanel";
import ForeignFlowPanel from "./ForeignFlowPanel";
import Heatmap from "./Heatmap";
import IndexCard from "./IndexCard";
import IndexMovers from "./IndexMovers";
import SessionStats from "./SessionStats";
import TickerHealthCard from "./TickerHealthCard";
import TradingViewWidget from "./TradingViewWidget";
import InsightsPanel from "./InsightsPanel";
import { useApi } from "./shared";
import { INDEX_NAMES, type BoardData, type FlowData, type IndexCode } from "./types";

export default function Terminal() {
  const [index, setIndex] = useState<IndexCode>("VNINDEX");
  const [mode, setMode] = useState<"overview" | "stocks">("overview");
  const [vinOnly, setVinOnly] = useState(false);
  // The ticker tab stays open until closed; `onTicker` says which tab is in front.
  const [ticker, setTicker] = useState<string | null>(null);
  const [onTicker, setOnTicker] = useState(false);
  const [draft, setDraft] = useState("");
  const selected = onTicker ? ticker : null;

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("mode") === "stocks") setMode("stocks");
  }, []);

  const boards = { VNINDEX: useApi<BoardData>("/api/board?index=VNINDEX"), VN30: useApi<BoardData>("/api/board?index=VN30") };
  const board = boards[index];
  const flow = useApi<FlowData>(`/api/foreign-flow?index=${index}${selected ? `&symbol=${selected}` : ""}`);
  const symbols = useApi<{ symbol: string; name: string | null }[]>("/api/symbols");

  function open(symbol: string) {
    setTicker(symbol);
    setOnTicker(true);
    setMode("stocks");
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    const next = draft.trim().toUpperCase();
    if (/^[A-Z0-9]{3}$/.test(next)) open(next);
    setDraft("");
  }

  return (
    <>
      <TopBar active={mode === "stocks" ? "stocks" : "dashboard"} />
      <div className="market-toolbar">
        <label className="group-filter">Loại nhóm Vin
          <select aria-label="Loại nhóm Vin" value={vinOnly ? "vin" : "all"} onChange={(e) => setVinOnly(e.target.value === "vin")}><option value="all">Tất cả cổ phiếu</option><option value="vin">Nhóm Vingroup</option></select>
        </label>
        <form onSubmit={submit} className="command" role="search">
          <span aria-hidden="true">⌕</span>
          <input aria-label="Mã chứng khoán" placeholder="Nhập mã chứng khoán (ví dụ: FPT) rồi nhấn Enter" list="symbols" maxLength={3} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <datalist id="symbols">
            {symbols.data?.map((s) => <option key={s.symbol} value={s.symbol}>{s.name}</option>)}
          </datalist>
        </form>
      </div>

      <main>
        <div className="summary">
          {(Object.keys(INDEX_NAMES) as IndexCode[]).map((code) => (
            <IndexCard key={code} name={INDEX_NAMES[code]} data={boards[code].data} active={index === code}
              onSelect={() => { setIndex(code); setOnTicker(false); setMode("overview"); }} />
          ))}
          <BrokerHero />
        </div>
        {mode === "stocks" && selected ? (
          <div className="row half stock-workspace">
            <section className="panel stock-chart"><header><h2>{selected} · Biểu đồ nến</h2><span className="badge">TradingView</span></header><TradingViewWidget symbol={selected} /></section>
            <div className="stock-details"><ForeignFlowPanel index={index} symbol={selected} data={flow.data} error={flow.error} /><TickerHealthCard symbol={selected} /></div>
          </div>
        ) : mode === "stocks" ? (
          <section className="panel stock-empty"><h2>Cổ phiếu</h2><p>Nhập mã chứng khoán ở thanh tìm kiếm để xem biểu đồ nến và thông tin giao dịch.</p></section>
        ) : (
          <div className="row half">
            <ChartPanel index={index} board={board.data} />
            <Heatmap index={index} data={board.data ? { ...board.data, constituents: vinOnly ? board.data.constituents.filter((row) => ["VIC", "VHM", "VRE", "VPL"].includes(row.symbol)) : board.data.constituents } : undefined} error={board.error} onSelect={open} />
          </div>
        )}
        <div className="row third">
          <SessionStats index={index} data={board.data} error={board.error} flow={flow.data} />
          <IndexMovers index={index} onSelect={open} />
        </div>
        {mode !== "stocks" && <ForeignFlowPanel index={index} symbol={null} data={flow.data} error={flow.error} />}
        <InsightsPanel />
      </main>
    </>
  );
}


