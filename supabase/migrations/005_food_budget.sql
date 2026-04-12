-- Add food_budget column to budgets table
-- Nullable: NULL means "not configured"
-- UI enforces food_budget <= daily_budget (not a DB constraint to keep it flexible)

ALTER TABLE budgets
  ADD COLUMN IF NOT EXISTS food_budget DECIMAL(12,2) DEFAULT NULL;
