-- COPY AND PASTE THIS INTO YOUR SUPABASE SQL EDITOR --
-- CLICK "RUN" TO ENABLE DYNAMIC CALLING AND PHONE registry --

-- 1. Update societies table to add the gatekeeper/admin station phone number
ALTER TABLE societies ADD COLUMN IF NOT EXISTS phone TEXT;

-- 2. Update flat_members table to add the resident's mobile number
ALTER TABLE flat_members ADD COLUMN IF NOT EXISTS phone TEXT;
