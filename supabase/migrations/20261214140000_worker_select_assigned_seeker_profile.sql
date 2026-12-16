-- ============================================================================
-- FixMo Migration: Worker Read Access to Assigned Seeker Profiles
-- Allows an authenticated worker to SELECT basic profile contact details
-- ONLY for seekers who have a service_requests row assigned to that worker.
-- Prevents global profile enumeration and avoids RLS recursion via SECURITY DEFINER.
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION private.worker_has_request_with_seeker(target_seeker_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF target_seeker_id IS NULL OR auth.uid() IS NULL THEN
        RETURN false;
    END IF;

    RETURN EXISTS (
        SELECT 1
        FROM public.service_requests sr
        WHERE sr.worker_id = auth.uid()
          AND sr.seeker_id = target_seeker_id
    );
END;
$$;

ALTER FUNCTION private.worker_has_request_with_seeker(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.worker_has_request_with_seeker(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.worker_has_request_with_seeker(uuid) TO authenticated;

DROP POLICY IF EXISTS "workers_select_assigned_seeker_profiles" ON public.profiles;
CREATE POLICY "workers_select_assigned_seeker_profiles"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (private.worker_has_request_with_seeker(id));

COMMIT;
