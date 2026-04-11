-- Migration 004: เพิ่ม type column ให้ raw_materials
-- แยกประเภท: 'raw' = วัตถุดิบ, 'packaging' = บรรจุภัณฑ์
-- Run in: Supabase Dashboard → SQL Editor

ALTER TABLE raw_materials
  ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'raw'
  CHECK (type IN ('raw', 'packaging'));
