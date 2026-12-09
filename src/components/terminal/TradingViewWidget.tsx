/** TradingView's official chart script runs in a static iframe, outside React. */
export default function TradingViewWidget({ symbol }: { symbol: string }) {
  return <div className="tradingview-wrap"><iframe className="tradingview" title={`Biểu đồ ${symbol} trên TradingView`} src={`/tv-chart.html?symbol=${encodeURIComponent(`HOSE:${symbol}`)}`} loading="lazy" /><a className="tv-fallback" href={`https://www.tradingview.com/symbols/HOSE-${encodeURIComponent(symbol)}/`} target="_blank" rel="noreferrer">Mở biểu đồ {symbol} trên TradingView ↗</a></div>;
}
