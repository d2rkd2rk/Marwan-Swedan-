ALTER TABLE lessons ADD COLUMN IF NOT EXISTS duration_scan_status text NOT NULL DEFAULT '';
ALTER TABLE lessons ADD COLUMN IF NOT EXISTS duration_scan_url text;
ALTER TABLE lessons ADD COLUMN IF NOT EXISTS duration_scan_message text;
ALTER TABLE lessons ADD COLUMN IF NOT EXISTS duration_scanned_at timestamptz;
