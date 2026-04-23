-- Add checkout time to existing visitors for tracking overstays
ALTER TABLE visitors ADD COLUMN IF NOT EXISTS check_out_time TIMESTAMPTZ;

-- Helpers/Service Personnel
CREATE TABLE IF NOT EXISTS service_personnel (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL, -- Maid, Driver, etc.
  phone TEXT,
  flat_number TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS attendance_logs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  personnel_id UUID REFERENCES service_personnel(id),
  check_in TIMESTAMPTZ DEFAULT NOW(),
  check_out TIMESTAMPTZ,
  date DATE DEFAULT CURRENT_DATE
);

-- Vehicles
CREATE TABLE IF NOT EXISTS vehicles (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  vehicle_number TEXT NOT NULL UNIQUE,
  flat_number TEXT NOT NULL,
  type TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vehicle_logs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  vehicle_number TEXT REFERENCES vehicles(vehicle_number),
  check_in TIMESTAMPTZ DEFAULT NOW(),
  check_out TIMESTAMPTZ
);

-- Panic Alerts
CREATE TABLE IF NOT EXISTS panic_alerts (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  flat_number TEXT NOT NULL,
  latitude FLOAT NOT NULL,
  longitude FLOAT NOT NULL,
  status TEXT DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Note: Ensure Realtime is enabled for the `panic_alerts` table in the Supabase Dashboard
-- so that the gatekeeper can receive instant notifications.
