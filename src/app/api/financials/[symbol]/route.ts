import { parseSymbol, respond } from "../../../../lib/api";
import { getProfitHistory } from "../../../../lib/queries";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ symbol: string }> }) {
  const symbol = parseSymbol((await params).symbol);
  if (!symbol) return Response.json({ error: "Mã chứng khoán không hợp lệ." }, { status: 400 });
  return respond(() => getProfitHistory(symbol), 300);
}
