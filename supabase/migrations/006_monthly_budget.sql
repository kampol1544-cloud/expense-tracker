-- Add monthly_budget column to budgets table
-- Keeps daily_budget column (still used for food_budget context / backward compat)
-- monthly_budget is the new household tracking unit

ALTER TABLE budgets
  ADD COLUMN IF NOT EXISTS monthly_budget DECIMAL(12,2) DEFAULT NULL;
