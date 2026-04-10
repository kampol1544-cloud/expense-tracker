-- ============================================================
-- PWA Expense Tracker — Initial Schema
-- Run this in: Supabase Dashboard → SQL Editor → New query
-- ============================================================

-- Ensure UUID extension is enabled (already on by default in Supabase)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- TABLES
-- ============================================================

-- 1. categories
CREATE TABLE IF NOT EXISTS categories (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  icon          TEXT,                        -- emoji, e.g. "🛒"
  color         TEXT,                        -- hex, e.g. "#dbeafe"
  budget_daily  DECIMAL(12, 2),              -- optional per-category daily budget
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. household_expenses
CREATE TABLE IF NOT EXISTS household_expenses (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_id     UUID REFERENCES categories(id) ON DELETE SET NULL,
  amount          DECIMAL(12, 2) NOT NULL CHECK (amount >= 0),
  payment_method  TEXT NOT NULL CHECK (payment_method IN ('cash', 'credit_card', 'transfer')),
  note            TEXT,
  expense_date    DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. suppliers
CREATE TABLE IF NOT EXISTS suppliers (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  channel       TEXT NOT NULL CHECK (channel IN ('farmer', 'shopee', 'lazada', 'tiktok', 'supplier', 'other')),
  bank_account  TEXT,
  phone         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. business_expenses
CREATE TABLE IF NOT EXISTS business_expenses (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  supplier_id     UUID REFERENCES suppliers(id) ON DELETE SET NULL,
  item_name       TEXT NOT NULL,
  quantity        DECIMAL(12, 3) NOT NULL CHECK (quantity >= 0),
  unit_price      DECIMAL(12, 2) NOT NULL CHECK (unit_price >= 0),
  total_amount    DECIMAL(12, 2) NOT NULL CHECK (total_amount >= 0),
  payment_method  TEXT NOT NULL CHECK (payment_method IN ('cash', 'credit_card', 'transfer')),
  payment_status  TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid')),
  channel         TEXT NOT NULL CHECK (channel IN ('farmer', 'shopee', 'lazada', 'tiktok', 'supplier', 'other')),
  note            TEXT,
  receipt_number  TEXT,
  expense_date    DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. budgets (one row per user)
CREATE TABLE IF NOT EXISTS budgets (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  daily_budget  DECIMAL(12, 2) NOT NULL CHECK (daily_budget >= 0),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- INDEXES (for common query patterns)
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_household_expenses_user_date
  ON household_expenses (user_id, expense_date DESC);

CREATE INDEX IF NOT EXISTS idx_business_expenses_user_date
  ON business_expenses (user_id, expense_date DESC);

CREATE INDEX IF NOT EXISTS idx_business_expenses_payment_status
  ON business_expenses (user_id, payment_status);

CREATE INDEX IF NOT EXISTS idx_categories_user
  ON categories (user_id, is_active);

-- ============================================================
-- UPDATED_AT TRIGGER
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_household_expenses_updated_at
  BEFORE UPDATE ON household_expenses
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_business_expenses_updated_at
  BEFORE UPDATE ON business_expenses
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_budgets_updated_at
  BEFORE UPDATE ON budgets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE categories         ENABLE ROW LEVEL SECURITY;
ALTER TABLE household_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers          ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_expenses  ENABLE ROW LEVEL SECURITY;
ALTER TABLE budgets             ENABLE ROW LEVEL SECURITY;

-- categories: users can only see/modify their own
CREATE POLICY "categories_own" ON categories
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- household_expenses
CREATE POLICY "household_expenses_own" ON household_expenses
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- suppliers
CREATE POLICY "suppliers_own" ON suppliers
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- business_expenses
CREATE POLICY "business_expenses_own" ON business_expenses
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- budgets
CREATE POLICY "budgets_own" ON budgets
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- OPTIONAL: Seed a default "Uncategorised" category per user
-- (auto-creates via a trigger on first sign-up)
-- ============================================================
-- Uncomment if you want a welcome category for every new user:
--
-- CREATE OR REPLACE FUNCTION create_default_category()
-- RETURNS TRIGGER AS $$
-- BEGIN
--   INSERT INTO categories (user_id, name, icon, color)
--   VALUES (NEW.id, 'General', '🛒', '#dbeafe');
--   RETURN NEW;
-- END;
-- $$ LANGUAGE plpgsql SECURITY DEFINER;
--
-- CREATE TRIGGER trg_new_user_default_category
--   AFTER INSERT ON auth.users
--   FOR EACH ROW EXECUTE FUNCTION create_default_category();
