-- DropX UPI — Rollback Script (Down Migration)
-- Reverts 001_dropx_upi.up.sql cleanly in reverse dependency order.
-- WARNING: Destructive! Drops all DropX UPI tables and data. Never run on production without verified backup & approval.

DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS refunds CASCADE;
DROP TABLE IF EXISTS manual_verification_logs CASCADE;
DROP TABLE IF EXISTS payment_webhooks CASCADE;
DROP TABLE IF EXISTS payment_transactions CASCADE;
DROP TABLE IF EXISTS payment_orders CASCADE;
DROP TABLE IF EXISTS payment_providers CASCADE;
DROP TABLE IF EXISTS csc_upi_configurations CASCADE;
DROP TABLE IF EXISTS user_sessions CASCADE;
DROP TABLE IF EXISTS csc_users CASCADE;
DROP TABLE IF EXISTS csc_centres CASCADE;
