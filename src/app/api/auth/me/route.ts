import { NextResponse } from "next/server";
import { getSessionFromRequest, isAccessAllowed } from "../../../../lib/paidAccess";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await getSessionFromRequest(request);
  if (!session || !isAccessAllowed(session.access_status)) {
    return NextResponse.json({ ok: false, authenticated: false }, { status: 401 });
  }
  return NextResponse.json({
    ok: true,
    authenticated: true,
    customer: {
      customerId: session.customer_id,
      email: session.customer_email,
      accessStatus: session.access_status,
      productId: session.product_id,
    },
  });
}
