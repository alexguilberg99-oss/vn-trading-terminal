export type IndexCode = "VNINDEX" | "VN30";
export const INDEX_NAMES: Record<IndexCode, string> = { VNINDEX: "VN-Index", VN30: "VN30" };

export interface Tile { symbol: string; name: string | null; price: number | null; changePercent: number | null; weight: number | null }

export interface BoardData {
  board: null | {
    date: string; indexValue: number | null; change: number | null; changePercent: number | null;
    advancers: number | null; decliners: number | null; unchanged: number | null;
    volume: number | null; tradingValue: number | null; foreignNetValue: number | null;
  };
  returns: { label: string; value: number | null }[];
  history: number[];
  series: { date: string; close: number; volume: number | null }[];
  volumeAvg20: number | null;
  heatmapDate: string | null;
  /** The index rebuilt without the Vin stocks, latest session only. */
  exVin: null | { excluded: string[]; groupWeight: number; groupPoints: number; changePercent: number; points: number };
  constituents: Tile[];
}

export interface FlowSums { buy: number; sell: number; net: number }
export interface RsPoint {
  sessions: number;
  value: number | null;
  signal: "Outperforming" | "Neutral" | "Underperforming" | null;
  stockReturn: number | null;
  vniReturn: number | null;
  partial: boolean;
}

export interface FlowData {
  stockAsOf: string | null;
  indexAsOf: string | null;
  request: "queued" | "unknown" | null;
  windows: { sessions: number; partial: boolean; index: FlowSums | null; stock: FlowSums | null; shareOfVniNet: number | null; returnVsVni: number | null }[];
  rs?: RsPoint[] | null;
  daily: { date: string; net: number }[];
}

export interface ProfitPeriod {
  year: number;
  quarter: number;
  revenue: number | null;
  netProfit: number | null;
  eps: number | null;
}
