-- Raw materials catalog
CREATE TABLE IF NOT EXISTS raw_materials (
  id            uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id       uuid REFERENCES auth.users NOT NULL,
  name          text NOT NULL,
  default_price numeric NOT NULL DEFAULT 0,
  unit          text,
  created_at    timestamptz DEFAULT now(),
  updated_at    timestamptz DEFAULT now()
);

ALTER TABLE raw_materials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users manage own raw_materials"
  ON raw_materials
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS raw_materials_user_name
  ON raw_materials (user_id, name);

-- Trigger for updated_at
CREATE TRIGGER set_raw_materials_updated_at
  BEFORE UPDATE ON raw_materials
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
