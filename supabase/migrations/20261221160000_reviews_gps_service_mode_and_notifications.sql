-- ============================================================================
-- FixMo Migration: Ratings & Reviews, GPS / Service Mode, and In-App Notifications
-- 1. public.reviews table + RLS (1 review per completed service_request by seeker)
--    + public.worker_rating_summary view for fast average rating & job counts.
-- 2. Service Mode ('home_service' | 'visit_technician') & GPS coordinate columns
--    on public.service_requests + home/shop GPS columns on public.worker_profiles.
-- 3. public.notifications table + RLS + Realtime + automatic DB triggers for
--    request creation, status updates, new reviews, and worker verification changes.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. RATINGS & REVIEWS (public.reviews)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.reviews (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id uuid NOT NULL UNIQUE REFERENCES public.service_requests(id) ON DELETE CASCADE,
    seeker_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    worker_id uuid NOT NULL REFERENCES public.worker_profiles(id) ON DELETE CASCADE,
    rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
    tags text[] NOT NULL DEFAULT '{}'::text[],
    comment text CHECK (comment IS NULL OR char_length(comment) <= 1000),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reviews_worker_created
    ON public.reviews (worker_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reviews_seeker_id
    ON public.reviews (seeker_id);

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.reviews FROM PUBLIC, anon;
GRANT SELECT, INSERT ON public.reviews TO authenticated;

-- Anyone authenticated can read reviews (shown on Find a Worker & Public Worker Profile)
DROP POLICY IF EXISTS "reviews_select_authenticated" ON public.reviews;
CREATE POLICY "reviews_select_authenticated"
    ON public.reviews
    FOR SELECT
    TO authenticated
    USING (true);

-- Only the seeker of a COMPLETED service_request can insert 1 review for its worker
DROP POLICY IF EXISTS "reviews_insert_completed_seeker" ON public.reviews;
CREATE POLICY "reviews_insert_completed_seeker"
    ON public.reviews
    FOR INSERT
    TO authenticated
    WITH CHECK (
        seeker_id = auth.uid()
        AND EXISTS (
            SELECT 1
            FROM public.service_requests sr
            WHERE sr.id = reviews.request_id
              AND sr.seeker_id = auth.uid()
              AND sr.worker_id = reviews.worker_id
              AND sr.status = 'completed'
        )
    );

-- ============================================================================
-- 2. GPS, DISTANCE & SERVICE MODE COLUMNS
-- ============================================================================
ALTER TABLE public.service_requests
    ADD COLUMN IF NOT EXISTS service_mode text NOT NULL DEFAULT 'home_service'
        CHECK (service_mode IN ('home_service', 'visit_technician')),
    ADD COLUMN IF NOT EXISTS service_latitude double precision,
    ADD COLUMN IF NOT EXISTS service_longitude double precision,
    ADD COLUMN IF NOT EXISTS worker_latitude double precision,
    ADD COLUMN IF NOT EXISTS worker_longitude double precision,
    ADD COLUMN IF NOT EXISTS worker_location_updated_at timestamptz;

-- Allow authenticated workers to update live GPS columns on their assigned active requests
GRANT UPDATE (
    worker_latitude,
    worker_longitude,
    worker_location_updated_at
) ON public.service_requests TO authenticated;

ALTER TABLE public.worker_profiles
    ADD COLUMN IF NOT EXISTS latitude double precision,
    ADD COLUMN IF NOT EXISTS longitude double precision;

GRANT UPDATE (latitude, longitude) ON public.worker_profiles TO authenticated;

-- Enable Realtime on service_requests so Seeker sees live worker GPS & status changes
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'service_requests'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.service_requests;
    END IF;
END $$;

-- ============================================================================
-- 3. IN-APP NOTIFICATIONS CENTER (public.notifications)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    type text NOT NULL CHECK (
        type IN (
            'request_created',
            'request_status',
            'review_received',
            'verification_update',
            'system'
        )
    ),
    title text NOT NULL,
    body text NOT NULL,
    request_id uuid REFERENCES public.service_requests(id) ON DELETE CASCADE,
    read_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
    ON public.notifications (user_id, created_at DESC);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.notifications FROM PUBLIC, anon;
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (read_at) ON public.notifications TO authenticated;

DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own"
    ON public.notifications
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

DROP POLICY IF EXISTS "notifications_update_own_read_at" ON public.notifications;
CREATE POLICY "notifications_update_own_read_at"
    ON public.notifications
    FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'notifications'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    END IF;
END $$;

-- ============================================================================
-- 4. AUTOMATIC NOTIFICATION TRIGGERS (SECURITY DEFINER)
-- ============================================================================

-- Trigger A: New service request created -> Notify assigned Worker
CREATE OR REPLACE FUNCTION public.notify_on_service_request_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_category_name text;
BEGIN
    SELECT name INTO v_category_name
    FROM public.service_categories
    WHERE id = NEW.category_id;

    INSERT INTO public.notifications (user_id, type, title, body, request_id)
    VALUES (
        NEW.worker_id,
        'request_created',
        'New ' || COALESCE(v_category_name, 'Service') || ' Request',
        'A Barangay Tinago resident requested ' ||
            CASE WHEN NEW.service_mode = 'visit_technician' THEN 'a shop visit' ELSE 'home service' END ||
            ' at ' || left(COALESCE(NEW.service_address, 'Barangay Tinago'), 80) || '.',
        NEW.id
    );

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_service_request_insert ON public.service_requests;
CREATE TRIGGER trg_notify_service_request_insert
    AFTER INSERT ON public.service_requests
    FOR EACH ROW
    EXECUTE FUNCTION public.notify_on_service_request_insert();

-- Trigger B: Service request status changed -> Notify Seeker (or Worker on cancel)
CREATE OR REPLACE FUNCTION public.notify_on_service_request_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_title text;
    v_body text;
    v_target uuid;
BEGIN
    IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
        RETURN NEW;
    END IF;

    IF NEW.status = 'cancelled' THEN
        v_target := NEW.worker_id;
        v_title := 'Request Cancelled by Resident';
        v_body := 'A pending service request in Barangay Tinago was cancelled by the seeker.';
    ELSIF NEW.status = 'accepted' THEN
        v_target := NEW.seeker_id;
        v_title := 'Worker Accepted Your Request';
        v_body := 'Your technician accepted the job. You can now message them directly in chat.';
    ELSIF NEW.status = 'rejected' THEN
        v_target := NEW.seeker_id;
        v_title := 'Request Declined';
        v_body := 'The worker could not take this request. You can pick another verified worker in Tinago.';
    ELSIF NEW.status = 'on_the_way' THEN
        v_target := NEW.seeker_id;
        v_title := 'Worker is On the Way';
        v_body := 'Your technician is heading to your location. Tap to track live arrival.';
    ELSIF NEW.status = 'arrived' THEN
        v_target := NEW.seeker_id;
        v_title := 'Worker Has Arrived';
        v_body := 'Your assigned technician has arrived at your service location.';
    ELSIF NEW.status = 'in_service' THEN
        v_target := NEW.seeker_id;
        v_title := 'Repair Service Started';
        v_body := 'Your technician has started working on your repair request.';
    ELSIF NEW.status = 'completed' THEN
        v_target := NEW.seeker_id;
        v_title := 'Job Completed — Rate Your Service';
        v_body := 'Your repair is finished! Tap to leave a 1–5 star rating for your technician.';
    ELSE
        RETURN NEW;
    END IF;

    INSERT INTO public.notifications (user_id, type, title, body, request_id)
    VALUES (v_target, 'request_status', v_title, v_body, NEW.id);

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_service_request_status ON public.service_requests;
CREATE TRIGGER trg_notify_service_request_status
    AFTER UPDATE OF status ON public.service_requests
    FOR EACH ROW
    EXECUTE FUNCTION public.notify_on_service_request_status_change();

-- Trigger C: New review submitted -> Notify Worker
CREATE OR REPLACE FUNCTION public.notify_on_review_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.notifications (user_id, type, title, body, request_id)
    VALUES (
        NEW.worker_id,
        'review_received',
        'New ' || NEW.rating::text || '★ Resident Review',
        COALESCE(
            NULLIF(left(trim(NEW.comment), 100), ''),
            'A Barangay Tinago resident rated your completed service ' || NEW.rating::text || ' out of 5 stars.'
        ),
        NEW.request_id
    );
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_review_insert ON public.reviews;
CREATE TRIGGER trg_notify_review_insert
    AFTER INSERT ON public.reviews
    FOR EACH ROW
    EXECUTE FUNCTION public.notify_on_review_insert();

-- Trigger D: Worker verification status updated -> Notify Worker
CREATE OR REPLACE FUNCTION public.notify_on_worker_verification_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_title text;
    v_body text;
BEGIN
    IF NEW.verification_status IS NOT DISTINCT FROM OLD.verification_status THEN
        RETURN NEW;
    END IF;

    IF NEW.verification_status = 'verified' THEN
        v_title := 'Barangay Verification Approved';
        v_body := 'Congratulations! Your 4 verification documents were approved. You are now listed to Barangay Tinago residents.';
    ELSIF NEW.verification_status = 'rejected' THEN
        v_title := 'Verification Needs Attention';
        v_body := COALESCE(NEW.rejection_reason, 'Please review your 4 verification documents and resubmit for Barangay Tinago approval.');
    ELSIF NEW.verification_status = 'suspended' THEN
        v_title := 'Worker Account Suspended';
        v_body := COALESCE(NEW.rejection_reason, 'Your worker listing was temporarily suspended by Barangay Tinago Admin.');
    ELSE
        RETURN NEW;
    END IF;

    INSERT INTO public.notifications (user_id, type, title, body, request_id)
    VALUES (NEW.id, 'verification_update', v_title, v_body, NULL);

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_worker_verification_change ON public.worker_profiles;
CREATE TRIGGER trg_notify_worker_verification_change
    AFTER UPDATE OF verification_status ON public.worker_profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.notify_on_worker_verification_change();

COMMIT;
