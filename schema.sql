-- Add checkout time to existing visitors for tracking overstays
ALTER TABLE visitors ADD COLUMN IF NOT EXISTS check_out_time TIMESTAMPTZ;

-- Enable UUID extension if not enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Societies Table
CREATE TABLE IF NOT EXISTS societies (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seed some initial societies
INSERT INTO societies (name, address) VALUES
('Prestige Palms', '123 Palm Avenue, Sector 5'),
('Green Meadows', '45 Parkside Lane, Sector 8'),
('Skyline Towers', '88 Highrise Boulevard, Sector 11')
ON CONFLICT (name) DO NOTHING;

-- 2. Flats / Properties Table (linked to a society)
CREATE TABLE IF NOT EXISTS flats (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  society_id UUID REFERENCES societies(id) ON DELETE CASCADE,
  flat_number TEXT NOT NULL,
  resident_name TEXT, -- kept for backward compatibility
  occupancy_type TEXT, -- kept for backward compatibility
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (society_id, flat_number)
);

-- 3. Flat Members (Family / Residents) Table linking Supabase Auth users to Flats
CREATE TABLE IF NOT EXISTS flat_members (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  flat_id UUID REFERENCES flats(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member', -- 'owner', 'tenant', 'family_member'
  occupancy_status TEXT NOT NULL DEFAULT 'Occupied', -- 'Occupied', 'Vacant', 'Rented', 'Under Maintenance'
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (flat_id, user_id)
);

-- 4. Pre-Approved Entries & Parcels Table
CREATE TABLE IF NOT EXISTS pre_approvals (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  flat_id UUID REFERENCES flats(id) ON DELETE CASCADE,
  flat_number TEXT NOT NULL,
  visitor_name TEXT NOT NULL,
  visitor_type TEXT NOT NULL, -- 'Delivery', 'Guest', 'Cab', 'Service', 'Daily helper'
  phone_number TEXT,
  vehicle_number TEXT,
  expected_time TIMESTAMPTZ,
  instructions TEXT,
  approval_type TEXT NOT NULL, -- 'Allow Direct Entry', 'Keep Parcel at Gate'
  otp TEXT, -- generated for verification
  delivery_status TEXT, -- 'Pending Pickup', 'Picked Up' (for parcels)
  is_used BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Complaint Management Table
CREATE TABLE IF NOT EXISTS complaints (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  flat_id UUID REFERENCES flats(id) ON DELETE CASCADE,
  flat_number TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL, -- 'Parking', 'Cleanliness', 'Lift issue', 'Water issue', 'Security issue', 'Trash collection', 'Electricity', 'Noise complaint', 'Other'
  description TEXT NOT NULL,
  image_url TEXT,
  status TEXT DEFAULT 'Open', -- 'Open', 'In Progress', 'Resolved', 'Closed'
  admin_response TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Historical Notices Table
CREATE TABLE IF NOT EXISTS notices (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  society_id UUID REFERENCES societies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT NOT NULL, -- 'Maintenance', 'Events', 'Security', 'Emergency', 'Society announcements'
  is_pinned BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seed an initial notice
INSERT INTO notices (title, content, category, is_pinned) VALUES
('Emergency Water Shutdown', 'Scheduled water maintenance this Saturday from 10 AM to 2 PM.', 'Emergency', TRUE),
('Annual Society General Meeting', 'Dear residents, the AGM will take place at the clubhouse on June 1st.', 'Society announcements', FALSE)
ON CONFLICT DO NOTHING;

-- 7. Notifications Feed Table
CREATE TABLE IF NOT EXISTS notifications (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  flat_id UUID REFERENCES flats(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL, -- 'visitor', 'parcel', 'complaint', 'notice', 'emergency', 'helper'
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add support columns to visitors table for compatibility with pre-approved entry & parcels
ALTER TABLE visitors ADD COLUMN IF NOT EXISTS pre_approval_id UUID REFERENCES pre_approvals(id) ON DELETE SET NULL;
ALTER TABLE visitors ADD COLUMN IF NOT EXISTS vehicle_number TEXT;
ALTER TABLE visitors ADD COLUMN IF NOT EXISTS expected_time TIMESTAMPTZ;
ALTER TABLE visitors ADD COLUMN IF NOT EXISTS approval_type TEXT DEFAULT 'Allow Direct Entry';
ALTER TABLE visitors ADD COLUMN IF NOT EXISTS otp TEXT;
ALTER TABLE visitors ADD COLUMN IF NOT EXISTS delivery_status TEXT;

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

-- Update tables for Dynamic Calling Feature
ALTER TABLE societies ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE flat_members ADD COLUMN IF NOT EXISTS phone TEXT;
