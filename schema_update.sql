-- COPY AND PASTE THIS INTO YOUR SUPABASE SQL EDITOR --
-- CLICK "RUN" TO ENABLE STABLE STATION & MOBILE PHONE REGISTRATION --
-- AND NORMALIZE EXISTING FLAT NUMBERS TO RESOLVE LOG MISMATCHES --

-- 1. Update societies table to add the gatekeeper/admin station phone number
ALTER TABLE societies ADD COLUMN IF NOT EXISTS phone TEXT;

-- 2. Update flat_members table to add the resident's mobile number
ALTER TABLE flat_members ADD COLUMN IF NOT EXISTS phone TEXT;


-- =========================================================================
-- DATABASE CLEANUP: REMOVE SPACES & DASHES FROM EXISTING FLAT NUMBERS
-- =========================================================================

-- 1. Clean up existing flat numbers in flats table
UPDATE flats 
SET flat_number = UPPER(REGEXP_REPLACE(flat_number, '[\s-]', '', 'g'))
WHERE flat_number IS NOT NULL;

-- 2. Clean up existing flat numbers in visitors table
UPDATE visitors 
SET flat_number = UPPER(REGEXP_REPLACE(flat_number, '[\s-]', '', 'g'))
WHERE flat_number IS NOT NULL;

-- 3. Clean up existing flat numbers in vehicles table
UPDATE vehicles 
SET flat_number = UPPER(REGEXP_REPLACE(flat_number, '[\s-]', '', 'g'))
WHERE flat_number IS NOT NULL;

-- 4. Clean up existing flat numbers in pre_approvals table
UPDATE pre_approvals 
SET flat_number = UPPER(REGEXP_REPLACE(flat_number, '[\s-]', '', 'g'))
WHERE flat_number IS NOT NULL;

-- 5. Clean up existing flat numbers in service_personnel table
UPDATE service_personnel 
SET flat_number = UPPER(REGEXP_REPLACE(flat_number, '[\s-]', '', 'g'))
WHERE flat_number IS NOT NULL;
