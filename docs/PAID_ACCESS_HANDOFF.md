# Paid access + VietQR confirmation — implementation handoff

## 1) Repository findings & architecture chosen

- Framework: Next.js 16 App Router (TypeScript), React 19.
- DB: Neon via `@neondatabase/serverless`, single `DATABASE_URL`, helper `src/lib/db.ts`. No migration runner in repo; SQL files are the convention.
- Existing product/profile pages are static HTML under `/public` (`product-library.html`, `investment-course.html`, `investment-consulting.html`, `profile-reference.html`, `product-showcase.html`).
- No existing customer auth/session library. Existing admin session helper exists (`src/lib/adminAuth.ts`) but is unrelated; not reused.
- No existing VietQR/email implementation in the source. Product pages had placeholder QR + placeholder payment button. This implementation replaces those placeholders with a real client-side QR flow + server-side confirmation endpoint.

Chosen architecture:
- Browser displays VietQR and collects email/order code (untrusted).
- Server (`/api/checkout/confirm`) validates product + price, provisions an account for the library product, hashes the password with scrypt, stores account in Neon as `PROVISIONAL`, then calls Apps Script to log the `Orders` row and send the credential email.
- Apps Script remains the only email sender and the Google Sheet remains the payment-reconciliation log. A shared secret protects the Apps Script webhook.
- Sessions: opaque random token in HttpOnly cookie; only SHA-256 hash stored in Neon. Every protected request rechecks account status (so revocation is immediate).

## 2) Changed / added source files

Changed:
- `public/profile-reference.html` — nav brand, hero rewrite, "Phần tạo nên khác biệt" wording.
- `public/product-showcase.html`, `public/product-library.html`, `public/investment-course.html`, `public/investment-consulting.html` — nav brand; individual product pages now include Tawk.to support script wired to the "Bạn cần hỗ trợ?" button.
- `public/product-library.html`, `public/investment-course.html`, `public/investment-consulting.html` — placeholder checkout replaced with working VietQR + Confirm payment flow.

Added:
- `src/lib/paidAccess.ts` — product config, ID/password/session generation, hashing, DB helpers.
- `src/app/api/checkout/confirm/route.ts` — server-side confirm endpoint.
- `src/app/api/auth/login/route.ts`, `src/app/api/auth/logout/route.ts`, `src/app/api/auth/me/route.ts`.
- `src/app/account/login/page.tsx` — member login page.
- `src/app/library/page.tsx` — protected library area (server-side session + status check).
- `db/migrations/001_paid_access.sql` — owner-run Neon migration.
- `scripts/apps-script/Code.gs` — complete revised Apps Script.
- `docs/PAID_ACCESS_HANDOFF.md` — this file.

## 3) Customer journey

1. On a product page, customer enters email and clicks "Tiếp tục đăng ký".
2. Browser generates a cryptographically random order code `DHxxxxxxxx` and displays a VietQR image for the configured bank account with the exact server-configured price and order code as transfer note.
3. Customer transfers funds and clicks "Tôi đã chuyển khoản" (Confirm payment).
4. Browser POSTs to `/api/checkout/confirm`. Server validates inputs/price, creates the order/account once, and calls Apps Script.
5. For Thư viện chứng khoán: a `PROVISIONAL` account + random 16-char password is created, only its scrypt hash is stored, and the plaintext credentials are emailed once. For course/consulting: only order log + email (no website account).
6. UI shows the order reference, customer ID (if access product), and clear "chờ xác nhận thanh toán thủ công" status. It never says payment was verified.
7. Customer logs in at `/account/login` to access `/library`. Access works while status is `PROVISIONAL` or `ACTIVE`; `REVOKED` is denied and existing sessions are deleted.

## 4) Owner-run Neon migration

File: `db/migrations/001_paid_access.sql`

Steps:
1. Open the correct Neon project/database.
2. Review/backup as appropriate.
3. Paste and run the SQL in the Neon SQL Editor.
4. Confirm `paid_customer` and `paid_session` tables and indexes exist.
5. Do NOT expect the app to create tables automatically.

Manual revoke (when a `PENDING` order cannot be matched):
```sql
UPDATE paid_customer
SET access_status = 'REVOKED', revoked_at = now(), updated_at = now()
WHERE order_code = 'REPLACE_WITH_ORDER_CODE';
DELETE FROM paid_session
WHERE customer_id = (SELECT id FROM paid_customer WHERE order_code = 'REPLACE_WITH_ORDER_CODE');
```

Optional activation after bank reconciliation:
```sql
UPDATE paid_customer
SET access_status = 'ACTIVE', updated_at = now()
WHERE order_code = 'REPLACE_WITH_ORDER_CODE';
```
(Activation is optional; `PROVISIONAL` already allows access.)

## 5) Netlify environment variables (owner-run)

Add in Netlify: Site configuration -> Environment variables, then redeploy.

| Variable | Purpose | Where it comes from | Required |
|---|---|---|---|
| `DATABASE_URL` | Neon connection string (existing repo variable; reused) | Neon dashboard connection string | Production + local dev |
| `APPS_SCRIPT_WEBAPP_URL` | Apps Script Web App `/exec` URL | After owner deploys `scripts/apps-script/Code.gs` as Web App | Production + local dev |
| `APPS_SCRIPT_SHARED_SECRET` | Protects the webhook | Owner generates a long random string; must match Apps Script Script Property `SHARED_SECRET` | Production + local dev |
| `ADMIN_PASSWORD` | Existing admin area password (unchanged) | Owner existing config | Only if using admin area |

Generate a shared secret example (owner runs locally, not in GitHub):
```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Never commit the secret, DB URL, or other production credentials.

## 6) Apps Script owner instructions

1. Open the `VietQR Orders Tracker` Google Sheet.
2. Extensions -> Apps Script.
3. Replace `Code.gs` with `scripts/apps-script/Code.gs` from this repo.
4. Project Settings -> Script properties:
   - `SHARED_SECRET` = same value as Netlify `APPS_SCRIPT_SHARED_SECRET`
   - `STORE_NAME` = `Nghia's Insight` (optional)
5. Deploy -> Manage deployments -> Edit -> Version: New version -> Deploy.
   - Execute as: Me
   - Who has access: Anyone
6. Copy the Web App URL into Netlify `APPS_SCRIPT_WEBAPP_URL`.
7. Keep the existing `Orders` headers and dropdown: `OrderCode | CustomerEmail | Amount | Status | SubmittedAt | StaffNotes`; `PENDING | PAID | NOT PAID`.

Duplicate-email behavior: Apps Script returns early for an existing order code and does not resend credentials. If Neon account creation succeeded but the email failed, the customer is told (in the UI) to contact support with the order code. Owner can resend manually from Apps Script or use a controlled password reissue workflow. Do NOT click confirm repeatedly to recover.

## 7) Local development setup

1. Copy `.env.example` (or create `.env.local`) with the variables above, using a Neon dev database (or PGlite is NOT used by these routes; they use `DATABASE_URL` via `src/lib/db.ts`).
2. Run the migration on that dev database.
3. Set `APPS_SCRIPT_WEBAPP_URL` + secret to a dev Apps Script deployment, or mock the endpoint if not available.
4. `npm run dev`, then visit:
   - `/product-library.html`, `/investment-course.html`, `/investment-consulting.html`
   - `/account/login`
   - `/library`

## 8) Manual test checklist (owner)

1. New library confirm creates exactly one `paid_customer` row with `PROVISIONAL` status.
2. Password hash in Neon starts with `scrypt$`; plaintext password is never stored in Neon/Sheet/logs.
3. Credential email contains the correct customer ID + temporary password and says access is provisional pending manual verification.
4. Repeating the same confirm click returns a duplicate response and does not generate a new password/email.
5. Correct credentials log in for `PROVISIONAL` and `ACTIVE` accounts.
6. Wrong credentials fail with a generic message.
7. `REVOKED` account cannot log in, and an already-logged-in session is denied after revocation.
8. Direct `/library` access without login redirects to `/account/login?next=/library`.
9. Logout invalidates the session.
10. Course/consulting confirm logs a `PENDING` sheet row and sends the appropriate email without creating a website login.
11. Google Sheet contains no passwords/passwords hashes/session tokens.
12. Tawk support button opens the chat widget on all individual product pages.
13. No UI copy claims payment has been verified.

## 9) Known limitations / not implemented

- Owner must set real bank account number/name in the three product page HTML `data-account` / `data-account-name` attributes (currently placeholders `0000000000` / `HOANG TRONG NGHIA`, bank `MB`). These are public QR details, not secrets.
- No automatic bank transfer verification, Gmail polling, scraping, or scheduled reconciliation (intentionally excluded).
- No password-change/reset self-service UI yet. Recovery is owner-assisted.
- In-memory login rate limiting is best-effort per server instance; serverless instances are ephemeral. Consider a durable rate-limit table/IP service for production abuse resistance.
- Apps Script duplicate guard means a failed credential email after successful account creation needs manual owner recovery; no plaintext password is stored to enable automatic resend.
- The protected `/library` page currently shows the four knowledge-area cards as a member area placeholder. Real paid documents/media must be added through server-authorized pages/routes; do not place protected files directly in `/public` and claim they are protected.

## 10) Production changes

No Neon, Netlify, Google Sheet, or Apps Script production changes were made by this agent. Only repository source files were edited/added. Owner must complete manual setup above and run end-to-end tests before treating the system live.
