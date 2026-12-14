-- ============================================================================
-- FixMo Migration: Service Requests Lifecycle Update Privileges & RLS
-- Enables workers to accept/decline/advance assigned service_requests and
-- seekers to cancel their own pending requests, while keeping all other
-- columns immutable and enforcing valid state transitions at DB level.
-- ============================================================================

BEGIN;

-- 1. Grant minimal column-level UPDATE privilege on status only
GRANT UPDATE (status) ON public.service_requests TO authenticated;

-- 2. Enforce valid lifecycle transitions & column immutability
CREATE OR REPLACE FUNCTION private.enforce_service_request_lifecycle_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    caller_id uuid := auth.uid();
    caller_role text := auth.role();
BEGIN
    -- Allow privileged backend/service_role operations
    IF caller_role IS DISTINCT FROM 'authenticated' THEN
        RETURN NEW;
    END IF;

    -- Prevent mutating any non-status columns
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.seeker_id IS DISTINCT FROM OLD.seeker_id
       OR NEW.worker_id IS DISTINCT FROM OLD.worker_id
       OR NEW.category_id IS DISTINCT FROM OLD.category_id
       OR NEW.description IS DISTINCT FROM OLD.description
       OR NEW.image_path IS DISTINCT FROM OLD.image_path
       OR NEW.service_address IS DISTINCT FROM OLD.service_address
       OR NEW.preferred_schedule IS DISTINCT FROM OLD.preferred_schedule
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
        RAISE EXCEPTION 'Only service request status can be updated.';
    END IF;

    -- No-op if status did not change
    IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
        RETURN NEW;
    END IF;

    -- Seeker cancellation: pending -> cancelled only
    IF caller_id = OLD.seeker_id AND NEW.status = 'cancelled' THEN
        IF OLD.status = 'pending' THEN
            RETURN NEW;
        END IF;
        RAISE EXCEPTION 'Only pending requests can be cancelled by the seeker.';
    END IF;

    -- Worker lifecycle transitions
    IF caller_id = OLD.worker_id THEN
        IF OLD.status = 'pending' AND NEW.status IN ('accepted', 'rejected') THEN
            RETURN NEW;
        ELSIF OLD.status = 'accepted' AND NEW.status IN ('on_the_way', 'arrived', 'in_service', 'completed') THEN
            RETURN NEW;
        ELSIF OLD.status = 'on_the_way' AND NEW.status IN ('arrived', 'in_service', 'completed') THEN
            RETURN NEW;
        ELSIF OLD.status = 'arrived' AND NEW.status IN ('in_service', 'completed') THEN
            RETURN NEW;
        ELSIF OLD.status = 'in_service' AND NEW.status = 'completed' THEN
            RETURN NEW;
        END IF;

        RAISE EXCEPTION 'Invalid worker status transition from % to %.', OLD.status, NEW.status;
    END IF;

    RAISE EXCEPTION 'You are not authorized to update this service request.';
END;
$$;

ALTER FUNCTION private.enforce_service_request_lifecycle_update() OWNER TO postgres;

DROP TRIGGER IF EXISTS trg_enforce_service_request_lifecycle_update ON public.service_requests;
CREATE TRIGGER trg_enforce_service_request_lifecycle_update
    BEFORE UPDATE ON public.service_requests
    FOR EACH ROW
    EXECUTE FUNCTION private.enforce_service_request_lifecycle_update();

-- 3. RLS Policies for UPDATE on public.service_requests
DROP POLICY IF EXISTS "workers_update_assigned_service_requests" ON public.service_requests;
CREATE POLICY "workers_update_assigned_service_requests"
    ON public.service_requests
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = worker_id)
    WITH CHECK (auth.uid() = worker_id);

DROP POLICY IF EXISTS "seekers_cancel_own_service_requests" ON public.service_requests;
CREATE POLICY "seekers_cancel_own_service_requests"
    ON public.service_requests
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = seeker_id AND status = 'pending')
    WITH CHECK (auth.uid() = seeker_id AND status = 'cancelled');

COMMIT;
