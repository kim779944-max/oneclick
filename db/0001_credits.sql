-- 731 회원·충전금 장부 (functions/api/_ledger.js DDL 과 같음 · 처음 쓸 때 저절로 만들어진다)
CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY, phone_hash TEXT NOT NULL UNIQUE, last4 TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, member_id TEXT NOT NULL, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS login_codes (id INTEGER PRIMARY KEY AUTOINCREMENT, phone_hash TEXT NOT NULL, ip_hash TEXT NOT NULL, code_hash TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0, used INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS credit_accounts (member_id TEXT NOT NULL, mode TEXT NOT NULL, balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0), PRIMARY KEY (member_id, mode));
CREATE TABLE IF NOT EXISTS credit_ledger (id INTEGER PRIMARY KEY AUTOINCREMENT, member_id TEXT NOT NULL, mode TEXT NOT NULL, delta INTEGER NOT NULL, kind TEXT NOT NULL, ref TEXT NOT NULL, balance_after INTEGER NOT NULL, memo TEXT NOT NULL, created_at INTEGER NOT NULL, UNIQUE (kind, ref));
CREATE TABLE IF NOT EXISTS credit_orders (order_id TEXT PRIMARY KEY, member_id TEXT NOT NULL, mode TEXT NOT NULL, supply INTEGER NOT NULL, vat INTEGER NOT NULL, total INTEGER NOT NULL, credit INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', payment_key TEXT, receipt_url TEXT, agreed_at INTEGER NOT NULL, created_at INTEGER NOT NULL, paid_at INTEGER);
CREATE TABLE IF NOT EXISTS issue_orders (id TEXT PRIMARY KEY, member_id TEXT NOT NULL, mode TEXT NOT NULL, client_key TEXT NOT NULL, total INTEGER NOT NULL, created_at INTEGER NOT NULL, UNIQUE (member_id, client_key));
CREATE TABLE IF NOT EXISTS issue_items (id TEXT PRIMARY KEY, order_id TEXT NOT NULL, member_id TEXT NOT NULL, pnu TEXT NOT NULL, addr TEXT NOT NULL, doc TEXT NOT NULL, price INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'queued', upstream_id TEXT, reason TEXT, started_at INTEGER, done_at INTEGER, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_ledger_member ON credit_ledger (member_id, mode, id);
CREATE INDEX IF NOT EXISTS idx_orders_member ON credit_orders (member_id, mode, created_at);
CREATE INDEX IF NOT EXISTS idx_items_order ON issue_items (order_id);
CREATE INDEX IF NOT EXISTS idx_items_member ON issue_items (member_id, status);
CREATE INDEX IF NOT EXISTS idx_codes_phone ON login_codes (phone_hash, created_at);
CREATE TRIGGER IF NOT EXISTS ledger_no_update BEFORE UPDATE ON credit_ledger BEGIN SELECT RAISE(ABORT, 'ledger_locked'); END;
CREATE TRIGGER IF NOT EXISTS ledger_no_delete BEFORE DELETE ON credit_ledger BEGIN SELECT RAISE(ABORT, 'ledger_locked'); END;
