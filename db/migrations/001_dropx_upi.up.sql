-- DropX UPI — Initial Multi-Tenant PostgreSQL Schema (Up Migration)
-- Target: Neon PostgreSQL (branch: dropx-upi-dev)
-- Notes:
--   - Zero secrets, UPI PINs, OTPs, card numbers, or banking passwords are stored.
--   - All monetary values use integer paise (amount_paise > 0) to prevent float drift.
--   - Every tenant-owned table enforces csc_id foreign keys and tenant-leading indexes.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Registered CSC Centres (Tenants)
CREATE TABLE IF NOT EXISTS csc_centres (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  csc_code VARCHAR(32) NOT NULL UNIQUE,
  centre_name VARCHAR(120) NOT NULL,
  owner_name VARCHAR(100) NOT NULL,
  mobile VARCHAR(20) NOT NULL,
  email VARCHAR(160) NOT NULL,
  address VARCHAR(280) NOT NULL DEFAULT '',
  state VARCHAR(80) NOT NULL DEFAULT '',
  district VARCHAR(80) NOT NULL DEFAULT '',
  status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('PENDING', 'ACTIVE', 'SUSPENDED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_csc_centres_status ON csc_centres (status);
CREATE INDEX IF NOT EXISTS idx_csc_centres_state_district ON csc_centres (state, district);

-- 2. Users (CSC Operators & Separate Super-Admins)
CREATE TABLE IF NOT EXISTS csc_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  csc_id UUID REFERENCES csc_centres(id) ON DELETE CASCADE,
  username VARCHAR(80) NOT NULL UNIQUE,
  email VARCHAR(160) NOT NULL UNIQUE,
  full_name VARCHAR(100) NOT NULL,
  password_salt VARCHAR(64) NOT NULL,
  password_hash VARCHAR(128) NOT NULL,
  role VARCHAR(24) NOT NULL
    CHECK (role IN ('CSC_OPERATOR', 'SUPER_ADMIN')),
  status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'SUSPENDED')),
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_user_tenant_role CHECK (
    (role = 'CSC_OPERATOR' AND csc_id IS NOT NULL)
    OR (role = 'SUPER_ADMIN' AND csc_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_csc_users_csc_id ON csc_users (csc_id);
CREATE INDEX IF NOT EXISTS idx_csc_users_role ON csc_users (role);

-- 3. Opaque Hashed Sessions (DB-backed bearer auth; never stores raw tokens)
CREATE TABLE IF NOT EXISTS user_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash VARCHAR(64) NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES csc_users(id) ON DELETE CASCADE,
  csc_id UUID REFERENCES csc_centres(id) ON DELETE CASCADE,
  role VARCHAR(24) NOT NULL
    CHECK (role IN ('CSC_OPERATOR', 'SUPER_ADMIN')),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions (expires_at);

-- 4. Individual CSC UPI Configurations (Non-sensitive display info only)
CREATE TABLE IF NOT EXISTS csc_upi_configurations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  csc_id UUID NOT NULL UNIQUE REFERENCES csc_centres(id) ON DELETE CASCADE,
  upi_id VARCHAR(120) NOT NULL DEFAULT '',
  merchant_display_name VARCHAR(120) NOT NULL DEFAULT '',
  bank_display_label VARCHAR(120) NOT NULL DEFAULT '',
  qr_mode VARCHAR(32) NOT NULL DEFAULT 'STATIC_UPI'
    CHECK (qr_mode IN ('DYNAMIC_PROVIDER', 'STATIC_UPI')),
  payment_instructions VARCHAR(400) NOT NULL DEFAULT '',
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(24) NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'ACTIVE', 'PAUSED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Payment Providers Registry (Metadata & flags only — NEVER secrets)
CREATE TABLE IF NOT EXISTS payment_providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_key VARCHAR(40) NOT NULL UNIQUE,
  display_name VARCHAR(100) NOT NULL,
  mode VARCHAR(16) NOT NULL DEFAULT 'TEST'
    CHECK (mode IN ('TEST', 'LIVE')),
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  supports_dynamic_qr BOOLEAN NOT NULL DEFAULT FALSE,
  supports_refunds BOOLEAN NOT NULL DEFAULT FALSE,
  config_ready BOOLEAN NOT NULL DEFAULT FALSE,
  notes VARCHAR(280) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed non-sensitive default provider metadata rows
INSERT INTO payment_providers (provider_key, display_name, mode, is_enabled, supports_dynamic_qr, supports_refunds, config_ready, notes)
VALUES
  ('test_mode', 'TEST MODE (Simulation Only)', 'TEST', TRUE, TRUE, TRUE, TRUE, 'Active only when no live provider credentials are configured. No real money moves.'),
  ('razorpay', 'Razorpay UPI / Dynamic QR', 'LIVE', FALSE, TRUE, TRUE, FALSE, 'Requires merchant KYC onboarding and server-side RAZORPAY_* environment variables.'),
  ('cashfree', 'Cashfree Payments UPI', 'LIVE', FALSE, TRUE, TRUE, FALSE, 'Requires merchant KYC onboarding and server-side CASHFREE_* environment variables.')
ON CONFLICT (provider_key) DO NOTHING;

-- 6. Payment Orders
CREATE TABLE IF NOT EXISTS payment_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  csc_id UUID NOT NULL REFERENCES csc_centres(id) ON DELETE RESTRICT,
  order_number VARCHAR(48) NOT NULL UNIQUE,
  idempotency_key VARCHAR(96) NOT NULL,
  print_job_ref VARCHAR(64),
  service_type VARCHAR(80) NOT NULL DEFAULT 'CSC_SERVICE',
  service_description VARCHAR(240) NOT NULL DEFAULT '',
  customer_name VARCHAR(100) NOT NULL DEFAULT 'Walk-in Customer',
  customer_mobile VARCHAR(20) NOT NULL DEFAULT '',
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  currency VARCHAR(3) NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  status VARCHAR(24) NOT NULL DEFAULT 'CREATED'
    CHECK (status IN (
      'CREATED',
      'PENDING',
      'PROCESSING',
      'PAID',
      'FAILED',
      'EXPIRED',
      'MANUAL_REVIEW',
      'REFUNDED'
    )),
  verification_mode VARCHAR(24) NOT NULL DEFAULT 'NONE'
    CHECK (verification_mode IN ('NONE', 'AUTO_PROVIDER', 'MANUAL_OPERATOR', 'TEST_SIMULATED')),
  provider_key VARCHAR(40) NOT NULL DEFAULT 'test_mode' REFERENCES payment_providers(provider_key),
  provider_order_id VARCHAR(120),
  qr_payload TEXT NOT NULL DEFAULT '',
  status_token_hash VARCHAR(64) NOT NULL,
  failure_reason VARCHAR(280) NOT NULL DEFAULT '',
  expires_at TIMESTAMPTZ NOT NULL,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_payment_orders_csc_idempotency UNIQUE (csc_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_payment_orders_csc_created ON payment_orders (csc_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_orders_csc_status ON payment_orders (csc_id, status);
CREATE INDEX IF NOT EXISTS idx_payment_orders_provider_order ON payment_orders (provider_key, provider_order_id)
  WHERE provider_order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payment_orders_expires_at ON payment_orders (expires_at)
  WHERE status IN ('CREATED', 'PENDING', 'PROCESSING');

-- 7. Payment Transactions
CREATE TABLE IF NOT EXISTS payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  csc_id UUID NOT NULL REFERENCES csc_centres(id) ON DELETE RESTRICT,
  order_id UUID NOT NULL REFERENCES payment_orders(id) ON DELETE RESTRICT,
  provider_key VARCHAR(40) NOT NULL REFERENCES payment_providers(provider_key),
  provider_transaction_id VARCHAR(120),
  utr_reference VARCHAR(80),
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  currency VARCHAR(3) NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  status VARCHAR(24) NOT NULL
    CHECK (status IN ('PENDING', 'PROCESSING', 'PAID', 'FAILED', 'REFUNDED')),
  source VARCHAR(24) NOT NULL
    CHECK (source IN ('WEBHOOK', 'STATUS_POLL', 'MANUAL_REVIEW', 'TEST_MODE')),
  sanitized_payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_tx_provider_tx
  ON payment_transactions (provider_key, provider_transaction_id)
  WHERE provider_transaction_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payment_tx_csc_created ON payment_transactions (csc_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_tx_order_id ON payment_transactions (order_id);
CREATE INDEX IF NOT EXISTS idx_payment_tx_utr_lookup ON payment_transactions (utr_reference)
  WHERE utr_reference IS NOT NULL;

-- 8. Payment Webhooks (Idempotency & Audit)
CREATE TABLE IF NOT EXISTS payment_webhooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_key VARCHAR(40) NOT NULL REFERENCES payment_providers(provider_key),
  event_id VARCHAR(160) NOT NULL,
  order_id UUID REFERENCES payment_orders(id) ON DELETE SET NULL,
  signature_valid BOOLEAN NOT NULL,
  processing_status VARCHAR(24) NOT NULL
    CHECK (processing_status IN ('RECEIVED', 'PROCESSED', 'DUPLICATE', 'REJECTED', 'FAILED')),
  failure_reason VARCHAR(280) NOT NULL DEFAULT '',
  sanitized_payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ,
  CONSTRAINT uq_payment_webhooks_provider_event UNIQUE (provider_key, event_id)
);

CREATE INDEX IF NOT EXISTS idx_payment_webhooks_received ON payment_webhooks (received_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_webhooks_order_id ON payment_webhooks (order_id)
  WHERE order_id IS NOT NULL;

-- 9. Manual Verification Logs
CREATE TABLE IF NOT EXISTS manual_verification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  csc_id UUID NOT NULL REFERENCES csc_centres(id) ON DELETE RESTRICT,
  order_id UUID NOT NULL REFERENCES payment_orders(id) ON DELETE RESTRICT,
  submitted_utr VARCHAR(80) NOT NULL DEFAULT '',
  duplicate_utr_detected BOOLEAN NOT NULL DEFAULT FALSE,
  decision VARCHAR(24) NOT NULL
    CHECK (decision IN ('SUBMITTED', 'APPROVED', 'REJECTED', 'INFO_REQUESTED')),
  operator_user_id UUID REFERENCES csc_users(id) ON DELETE SET NULL,
  reason VARCHAR(280) NOT NULL DEFAULT '',
  notes VARCHAR(400) NOT NULL DEFAULT '',
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_manual_verify_csc_created ON manual_verification_logs (csc_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_manual_verify_order_id ON manual_verification_logs (order_id);
CREATE INDEX IF NOT EXISTS idx_manual_verify_utr ON manual_verification_logs (submitted_utr)
  WHERE submitted_utr <> '';

-- 10. Refunds
CREATE TABLE IF NOT EXISTS refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  csc_id UUID NOT NULL REFERENCES csc_centres(id) ON DELETE RESTRICT,
  order_id UUID NOT NULL REFERENCES payment_orders(id) ON DELETE RESTRICT,
  transaction_id UUID REFERENCES payment_transactions(id) ON DELETE SET NULL,
  refund_amount_paise INTEGER NOT NULL CHECK (refund_amount_paise > 0),
  reason VARCHAR(280) NOT NULL,
  refund_mode VARCHAR(24) NOT NULL
    CHECK (refund_mode IN ('PROVIDER_API', 'MANUAL_COUNTER')),
  status VARCHAR(24) NOT NULL DEFAULT 'REQUESTED'
    CHECK (status IN ('REQUESTED', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED')),
  provider_refund_ref VARCHAR(120),
  requested_by_user_id UUID REFERENCES csc_users(id) ON DELETE SET NULL,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refunds_csc_created ON refunds (csc_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_refunds_order_id ON refunds (order_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_refunds_provider_ref
  ON refunds (provider_refund_ref)
  WHERE provider_refund_ref IS NOT NULL;

-- 11. System & Tenant Audit Logs (Redacted metadata only)
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  csc_id UUID REFERENCES csc_centres(id) ON DELETE SET NULL,
  actor_user_id UUID REFERENCES csc_users(id) ON DELETE SET NULL,
  actor_role VARCHAR(32) NOT NULL DEFAULT 'SYSTEM',
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(64) NOT NULL,
  entity_id VARCHAR(120) NOT NULL DEFAULT '',
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address VARCHAR(64) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_csc_created ON audit_logs (csc_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs (action);
