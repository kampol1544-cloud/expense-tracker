-- Add bank_name column to suppliers table
ALTER TABLE suppliers
  ADD COLUMN IF NOT EXISTS bank_name TEXT DEFAULT NULL;
