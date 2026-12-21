-- ============================================================================
-- FixMo Migration: Add age column to public.profiles for T-03C Onboarding
-- Allows Seekers and Workers to record their age during profile onboarding.
-- ============================================================================

BEGIN;

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS age integer;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'profiles_age_check'
          AND conrelid = 'public.profiles'::regclass
    ) THEN
        ALTER TABLE public.profiles
            ADD CONSTRAINT profiles_age_check
            CHECK (age IS NULL OR (age >= 15 AND age <= 120));
    END IF;
END $$;

COMMIT;
