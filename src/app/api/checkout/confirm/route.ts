import { NextResponse } from "next/server";
import {
  PRODUCTS, isProductId, normalizeEmail, isValidEmail, makeOrderCode, makeCustomerId, makePassword,
  hashPassword, findAccountByOrderCode, createPaidCustomer, markCredentialEmailSent,
} from "../../../../lib/paidAccess";

export const runtime = "nodejs";

type Body = { orderCode?: string; email?: string; productId?: string; amount?: number };

function bad(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

async function notifyAppsScript(payload: Record<string, unknown>) {
  const url = process.env.APPS_SCRIPT_WEBAPP_URL;
  const secret = process.env.APPS_SCRIPT_SHARED_SECRET;
  if (!url) throw new Error("APPS_SCRIPT_WEBAPP_URL is not configured");
  if (!secret) throw new Error("APPS_SCRIPT_SHARED_SECRET is not configured");

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ ...payload, sharedSecret: secret }),
    redirect: "follow",
  });
  const text = await res.text();
  let data: any = null;
  try { data = JSON.parse(text); } catch { /* Apps Script sometimes returns HTML on error */ }
  if (!res.ok || !data?.ok) {
    const msg = data?.error || `Apps Script error (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

export async function POST(request: Request) {
  let body: Body;
  try { body = await request.json(); } catch { return bad("Invalid JSON body."); }

  const email = normalizeEmail(body.email);
  if (!isValidEmail(email)) return bad("Email không hợp lệ.");

  if (!isProductId(body.productId)) return bad("Sản phẩm không hợp lệ.");
  const product = PRODUCTS[body.productId];

  // Server-side price validation (never trust client amount)
  const amount = product.amount;

  // Order code: accept client-provided code only if it matches expected format; otherwise generate server-side.
  let orderCode = String(body.orderCode || "").trim().toUpperCase();
  if (!/^DH[A-Z0-9]{6,20}$/.test(orderCode)) {
    orderCode = makeOrderCode();
  }

  // Idempotency: if this order already exists, return safe response without creating a new password.
  const existing = await findAccountByOrderCode(orderCode);
  if (existing) {
    // Same order+email+product is a safe duplicate confirm click.
    if (existing.customer_email === email && existing.product_id === body.productId) {
      return NextResponse.json({
        ok: true,
        duplicate: true,
        orderCode,
        status: "PENDING",
        productId: body.productId,
        accessCreated: product.grantsAccess,
        customerId: product.grantsAccess ? existing.customer_id : undefined,
        message: product.grantsAccess
          ? "Đơn hàng này đã được ghi nhận. Nếu bạn chưa nhận được email thông tin đăng nhập, vui lòng liên hệ hỗ trợ và cung cấp mã đơn hàng."
          : "Đơn hàng này đã được ghi nhận. Vui lòng kiểm tra email hoặc liên hệ hỗ trợ nếu cần.",
      });
    }
    // Order code collision with different payload - reject.
    return bad("Mã đơn hàng không hợp lệ. Vui lòng tải lại trang và thử lại.", 409);
  }

  if (!product.grantsAccess) {
    // No website account; just log + email via Apps Script.
    try {
      await notifyAppsScript({
        orderCode,
        email,
        amount,
        productId: body.productId,
        productName: product.name,
        accessCreated: false,
      });
    } catch (err: any) {
      return NextResponse.json({ ok: false, error: "Không thể ghi nhận đơn hàng lúc này. Vui lòng thử lại hoặc liên hệ hỗ trợ." }, { status: 502 });
    }
    return NextResponse.json({
      ok: true,
      orderCode,
      status: "PENDING",
      productId: body.productId,
      accessCreated: false,
      message: "Đã ghi nhận đăng ký. Chúng tôi sẽ liên hệ với bạn qua email sau khi xác nhận thanh toán thủ công.",
    });
  }

  // Paid access product: create provisional account, then send credentials email.
  const password = makePassword();
  const passwordHash = hashPassword(password);

  // Retry a few times in the unlikely event of customer_id collision.
  let account: any = null;
  let customerId = "";
  for (let attempt = 0; attempt < 5; attempt++) {
    customerId = makeCustomerId();
    try {
      account = await createPaidCustomer({
        customerId,
        orderCode,
        email,
        productId: body.productId,
        amount,
        passwordHash,
      });
      if (account) break;
      // order_code conflict (race): re-read and treat as duplicate
      const raced = await findAccountByOrderCode(orderCode);
      if (raced) {
        return NextResponse.json({
          ok: true,
          duplicate: true,
          orderCode,
          status: "PENDING",
          productId: body.productId,
          accessCreated: true,
          customerId: raced.customer_id,
          message: "Đơn hàng này đã được ghi nhận. Nếu bạn chưa nhận được email thông tin đăng nhập, vui lòng liên hệ hỗ trợ và cung cấp mã đơn hàng.",
        });
      }
    } catch (err: any) {
      // unique violation on customer_id -> retry; other errors -> bail
      const msg = String(err?.message || "");
      if (msg.toLowerCase().includes("customer_id") || msg.toLowerCase().includes("unique")) continue;
      console.error("createPaidCustomer failed", { orderCode, productId: body.productId, err: msg });
      return NextResponse.json({ ok: false, error: "Không thể tạo tài khoản lúc này. Vui lòng thử lại." }, { status: 500 });
    }
  }
  if (!account) {
    return NextResponse.json({ ok: false, error: "Không thể tạo mã khách hàng. Vui lòng thử lại." }, { status: 500 });
  }

  // Send credential email via Apps Script (server-to-server). The plaintext password is sent only here.
  try {
    await notifyAppsScript({
      orderCode,
      email,
      amount,
      productId: body.productId,
      productName: product.name,
      accessCreated: true,
      customerId,
      password,
      loginUrl: new URL("/account/login", request.url).toString(),
    });
    await markCredentialEmailSent(account.id);
  } catch (err: any) {
    console.error("Credential email failed", { orderCode, customerId, productId: body.productId });
    // Account exists but email failed. Do NOT create a new password on retry.
    // The duplicate path will tell the customer to contact support; owner can use manual recovery SQL/workflow.
    return NextResponse.json({
      ok: false,
      orderCode,
      customerId,
      error: "Tài khoản đã được tạo nhưng gửi email thất bại. Vui lòng liên hệ hỗ trợ và cung cấp mã đơn hàng để được cấp lại thông tin đăng nhập. Đừng bấm xác nhận lại nhiều lần.",
    }, { status: 502 });
  }

  return NextResponse.json({
    ok: true,
    orderCode,
    status: "PENDING",
    productId: body.productId,
    accessCreated: true,
    customerId,
    message: "Thông tin đăng nhập đã được gửi vào email của bạn. Quyền truy cập đang ở trạng thái chờ xác nhận thanh toán thủ công.",
  });
}
