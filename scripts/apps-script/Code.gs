/**
 * Nghia's Insight - VietQR order confirmation + credential email (OWNER-RUN in Google Apps Script).
 *
 * Paste this into Extensions -> Apps Script (Code.gs), replacing existing code.
 * Set Script Properties (Project Settings -> Script properties):
 *   - SHARED_SECRET = a long random secret (must match Netlify APPS_SCRIPT_SHARED_SECRET)
 *   - STORE_NAME = Nghia's Insight (optional; default used if missing)
 *
 * Deploy as Web App:
 *   Execute as: Me
 *   Who has access: Anyone
 * Then copy the Web App URL to Netlify env APPS_SCRIPT_WEBAPP_URL.
 *
 * IMPORTANT: Do not log secrets/passwords. Do not store passwords in the sheet.
 */

const CONFIG = {
  SHEET_NAME: 'Orders',
  STORE_NAME: (PropertiesService.getScriptProperties().getProperty('STORE_NAME') || "Nghia's Insight"),
  SHARED_SECRET: (PropertiesService.getScriptProperties().getProperty('SHARED_SECRET') || '')
};

function doPost(e) {
  try {
    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // Shared-secret check (protects public web app endpoint).
    const secret = String(payload.sharedSecret || '');
    if (!CONFIG.SHARED_SECRET || secret !== CONFIG.SHARED_SECRET) {
      return jsonResponse_({ ok: false, error: 'Unauthorized' });
    }

    const orderCode = String(payload.orderCode || '').trim().toUpperCase();
    const customerEmail = String(payload.email || '').trim();
    const amount = Number(payload.amount || 0);
    const productId = String(payload.productId || '').trim();
    const productName = String(payload.productName || 'Sản phẩm').trim();
    const accessCreated = payload.accessCreated === true;
    const customerId = String(payload.customerId || '').trim();
    const password = String(payload.password || ''); // one-time delivery only; never stored in sheet/logs
    const loginUrl = String(payload.loginUrl || '').trim();

    if (!orderCode || !customerEmail || customerEmail.indexOf('@') === -1 || amount <= 0) {
      return jsonResponse_({ ok: false, error: 'Missing or invalid orderCode, email, or amount.' });
    }
    if (accessCreated && (!customerId || !password)) {
      return jsonResponse_({ ok: false, error: 'Missing credentials for access-created order.' });
    }

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_NAME);
    if (!sheet) {
      return jsonResponse_({ ok: false, error: `Sheet "${CONFIG.SHEET_NAME}" not found.` });
    }

    // Idempotency guard: prevent duplicate rows/emails for the same order code.
    const existingData = sheet.getDataRange().getValues();
    for (let r = 1; r < existingData.length; r++) {
      if (String(existingData[r][0] || '').trim().toUpperCase() === orderCode) {
        return jsonResponse_({ ok: true, duplicate: true, orderCode: orderCode, status: existingData[r][3] || 'PENDING' });
      }
    }

    // 1) Log order as PENDING for manual bank reconciliation (no credentials stored).
    sheet.appendRow([
      orderCode,
      customerEmail,
      amount,
      'PENDING',
      new Date(),
      productName + (customerId ? ` | CustomerID: ${customerId}` : '') // StaffNotes: reference only, no password
    ]);

    // 2) Send email.
    if (accessCreated) {
      sendLibraryAccessEmail_(customerEmail, orderCode, amount, customerId, password, loginUrl);
    } else {
      sendProductEmail_(customerEmail, orderCode, amount, productId, productName);
    }

    return jsonResponse_({ ok: true, orderCode: orderCode, status: 'PENDING' });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message || err) });
  }
}

function sendLibraryAccessEmail_(toEmail, orderCode, amountVnd, customerId, password, loginUrl) {
  const formattedAmount = Number(amountVnd).toLocaleString('vi-VN') + ' VNĐ';
  const subject = `${CONFIG.STORE_NAME} - Thông tin truy cập Thư viện chứng khoán`;
  const body = [
    'Chào bạn,',
    '',
    `Cảm ơn bạn đã tin tưởng và lựa chọn ${CONFIG.STORE_NAME}!`,
    '',
    'Chúng tôi xác nhận bạn đã đăng ký sản phẩm **Thư viện chứng khoán** và đã bấm "Xác nhận thanh toán" trên website.',
    '',
    'THÔNG TIN ĐƠN HÀNG',
    `- Mã đơn hàng: ${orderCode}`,
    '- Sản phẩm: Thư viện chứng khoán',
    `- Phí sử dụng: ${formattedAmount}/tháng`,
    '- Trạng thái: Chờ xác nhận thanh toán thủ công',
    '',
    'THÔNG TIN ĐĂNG NHẬP',
    `- Mã khách hàng: ${customerId}`,
    `- Mật khẩu tạm thời: ${password}`,
    `- Link đăng nhập: ${loginUrl || '(điền link đăng nhập website)'}`,
    '',
    'HƯỚNG DẪN',
    '1. Truy cập trang đăng nhập.',
    '2. Nhập mã khách hàng và mật khẩu ở trên.',
    '3. Sau khi đăng nhập, bạn có thể sử dụng Thư viện chứng khoán.',
    '',
    'LƯU Ý QUAN TRỌNG',
    '- Quyền truy cập đang được cấp tạm thời trong khi chúng tôi kiểm tra chuyển khoản thủ công.',
    '- Nếu không khớp thanh toán, quyền truy cập có thể bị thu hồi.',
    '- Vui lòng giữ bí mật thông tin đăng nhập và không chia sẻ cho người khác.',
    '- Đây không phải email xác nhận đã nhận được tiền; đội ngũ sẽ đối soát thủ công.',
    '',
    'Nếu cần hỗ trợ, bạn có thể phản hồi email này.',
    '',
    'Trân trọng,',
    CONFIG.STORE_NAME
  ].join('\n');

  MailApp.sendEmail({ to: toEmail, subject: subject, body: body });
}

function sendProductEmail_(toEmail, orderCode, amountVnd, productId, productName) {
  const formattedAmount = Number(amountVnd).toLocaleString('vi-VN') + ' VNĐ';
  const subject = `${CONFIG.STORE_NAME} - Xác nhận đăng ký ${productName}`;
  const isCourse = productId === 'investment-course' || productId.indexOf('investment-course-') === 0;
  const isConsult = productId === 'investment-consulting';
  const lines = [
    'Chào bạn,',
    '',
    `Cảm ơn bạn đã lựa chọn ${productName} của ${CONFIG.STORE_NAME}!`,
    '',
    'THÔNG TIN ĐĂNG KÝ',
    `- Mã đơn hàng: ${orderCode}`,
    `- Sản phẩm: ${productName}`,
    `- Học phí/Phí: ${formattedAmount}`,
    '- Trạng thái: Chờ xác nhận thanh toán thủ công',
    '',
  ];

  if (isCourse) {
    lines.push(
      'BƯỚC TIẾP THEO',
      'Sau khi thanh toán được xác nhận, Hoàng Trọng Nghĩa sẽ liên hệ trực tiếp với bạn để:',
      '1. Xác nhận thông tin đăng ký.',
      '2. Trao đổi về nhu cầu và mục tiêu học tập.',
      '3. Thống nhất lịch học phù hợp.',
      '4. Hướng dẫn bạn tham gia khóa học online.',
      ''
    );
  } else if (isConsult) {
    lines.push(
      'BƯỚC TIẾP THEO',
      'Hoàng Trọng Nghĩa sẽ liên hệ trực tiếp với bạn để:',
      '1. Xác nhận nhu cầu tư vấn.',
      '2. Trao đổi về các vấn đề bạn đang quan tâm.',
      '3. Thống nhất thời gian tư vấn phù hợp.',
      '4. Gửi đường link tham gia buổi tư vấn online.',
      ''
    );
  } else {
    lines.push('Chúng tôi sẽ liên hệ với bạn sau khi xác nhận thanh toán thủ công.', '');
  }

  lines.push(
    'Lưu ý: Đây là email ghi nhận đăng ký/xác nhận bấm thanh toán, không phải xác nhận đã nhận được chuyển khoản. Đội ngũ sẽ đối soát thủ công.',
    '',
    'Trân trọng,',
    CONFIG.STORE_NAME
  );

  MailApp.sendEmail({ to: toEmail, subject: subject, body: lines.join('\n') });
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
