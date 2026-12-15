-- OWNER-RUN MANUALLY in Neon SQL Editor (or your migration process).
-- Do NOT run automatically in app code. Review/backup first.
-- Purpose: paid website access accounts + sessions for VietQR manual-confirmation flow.

BEGIN;

CREATE TABLE IF NOT EXISTS paid_customer (
  id BIGSERIAL PRIMARY KEY,
  customer_id TEXT NOT NULL UNIQUE,          -- customer-facing login ID (e.g. NI123456)
  order_code TEXT NOT NULL UNIQUE,            -- VietQR order reference (e.g. DHxxxxxxxx)
  customer_email TEXT NOT NULL,
  product_id TEXT NOT NULL,
  amount_vnd INTEGER NOT NULL CHECK (amount_vnd > 0),
  password_hash TEXT NOT NULL,                -- scrypt hash; NEVER plaintext
  access_status TEXT NOT NULL DEFAULT 'PROVISIONAL'
    CHECK (access_status IN ('PROVISIONAL', 'ACTIVE', 'REVOKED')),
  credential_email_sent_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS paid_customer_email_idx ON paid_customer (customer_email);
CREATE INDEX IF NOT EXISTS paid_customer_status_idx ON paid_customer (access_status);

CREATE TABLE IF NOT EXISTS paid_session (
  id BIGSERIAL PRIMARY KEY,
  customer_id BIGINT NOT NULL REFERENCES paid_customer(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,            -- SHA-256 hash of session token; NEVER raw token
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS paid_session_customer_idx ON paid_session (customer_id);
CREATE INDEX IF NOT EXISTS paid_session_expires_idx ON paid_session (expires_at);

COMMIT;

-- Manual revocation example (run after confirming bank transfer did NOT arrive):
-- UPDATE paid_customer
-- SET access_status = 'REVOKED', revoked_at = now(), updated_at = now()
-- WHERE order_code = 'REPLACE_WITH_ORDER_CODE';
-- DELETE FROM paid_session WHERE customer_id = (SELECT id FROM paid_customer WHERE order_code = 'REPLACE_WITH_ORDER_CODE');

-- Manual activation example (optional, after confirming bank transfer arrived):
-- UPDATE paid_customer
-- SET access_status = 'ACTIVE', updated_at = now()
-- WHERE order_code = 'REPLACE_WITH_ORDER_CODE';
