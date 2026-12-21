-- ============================================================================
-- FixMo Migration: Worker 4-Document Verification & Upgraded PC Admin Dashboard
-- 1. Adds 4 document path columns, rejection_reason, and documents_submitted_at
--    to public.worker_profiles.
-- 2. Grants workers column-level UPDATE on their 4 document paths only.
-- 3. Updates admin_update_worker_verification() to support rejection_reason.
-- 4. Adds worker_resubmit_verification() RPC for rejected workers to resubmit.
-- 5. Creates private Storage bucket 'worker-verification-docs' with strict
--    owner + admin RLS policies.
-- 6. Grants admins read access for Dashboard stats and toggle access on
--    public.service_categories.
-- ============================================================================

BEGIN;

-- 1. Add verification document columns & rejection reason to public.worker_profiles
ALTER TABLE public.worker_profiles
    ADD COLUMN IF NOT EXISTS police_clearance_path text,
    ADD COLUMN IF NOT EXISTS nbi_clearance_path text,
    ADD COLUMN IF NOT EXISTS residency_certificate_path text,
    ADD COLUMN IF NOT EXISTS valid_id_path text,
    ADD COLUMN IF NOT EXISTS rejection_reason text,
    ADD COLUMN IF NOT EXISTS documents_submitted_at timestamptz;

-- 2. Grant column-level UPDATE on the 4 document paths + submitted timestamp to authenticated workers
--    (rejection_reason, verification_status, verified_at remain locked to admin RPC only)
GRANT UPDATE (
    police_clearance_path,
    nbi_clearance_path,
    residency_certificate_path,
    valid_id_path,
    documents_submitted_at
) ON public.worker_profiles TO authenticated;

-- 3. Replace admin_update_worker_verification() with optional p_rejection_reason
DROP FUNCTION IF EXISTS public.admin_update_worker_verification(uuid, text);
DROP FUNCTION IF EXISTS public.admin_update_worker_verification(uuid, text, text);

CREATE FUNCTION public.admin_update_worker_verification(
    target_worker_id uuid,
    new_status text,
    p_rejection_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_existing_worker public.worker_profiles%ROWTYPE;
    v_updated_record public.worker_profiles%ROWTYPE;
    v_new_verified_at timestamptz;
    v_new_reason text;
BEGIN
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Unauthorized: caller is not an administrator'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    IF target_worker_id IS NULL THEN
        RAISE EXCEPTION 'Target worker ID cannot be null'
            USING ERRCODE = 'null_value_not_allowed';
    END IF;

    IF new_status IS NULL THEN
        RAISE EXCEPTION 'Verification status cannot be null'
            USING ERRCODE = 'null_value_not_allowed';
    END IF;

    IF new_status NOT IN ('pending', 'verified', 'rejected', 'suspended') THEN
        RAISE EXCEPTION 'Invalid verification status: % (must be pending, verified, rejected, or suspended)', new_status
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    SELECT * INTO v_existing_worker
    FROM public.worker_profiles
    WHERE id = target_worker_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Worker profile with ID % not found', target_worker_id
            USING ERRCODE = 'no_data_found';
    END IF;

    IF new_status = 'verified' THEN
        v_new_verified_at := COALESCE(v_existing_worker.verified_at, now());
        v_new_reason := NULL;
    ELSIF new_status IN ('rejected', 'suspended') THEN
        v_new_verified_at := NULL;
        v_new_reason := NULLIF(trim(COALESCE(p_rejection_reason, '')), '');
    ELSE
        v_new_verified_at := NULL;
        v_new_reason := NULL;
    END IF;

    UPDATE public.worker_profiles
    SET
        verification_status = new_status,
        verified_at = v_new_verified_at,
        rejection_reason = v_new_reason,
        updated_at = now()
    WHERE id = target_worker_id
    RETURNING * INTO v_updated_record;

    RETURN jsonb_build_object(
        'worker_id', v_updated_record.id,
        'verification_status', v_updated_record.verification_status,
        'verified_at', v_updated_record.verified_at,
        'rejection_reason', v_updated_record.rejection_reason,
        'updated_at', v_updated_record.updated_at
    );
END;
$$;

ALTER FUNCTION public.admin_update_worker_verification(uuid, text, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.admin_update_worker_verification(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_worker_verification(uuid, text, text) TO authenticated;

-- 3b. Allow vetted transaction-local resubmit flag inside enforce_worker_verification_guard()
CREATE OR REPLACE FUNCTION public.enforce_worker_verification_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF (NEW.verification_status IS DISTINCT FROM OLD.verification_status)
       OR (NEW.verified_at IS DISTINCT FROM OLD.verified_at) THEN
        -- Allow vetted worker_resubmit_verification() RPC to reset rejected -> pending
        IF current_setting('fixmo.allow_worker_resubmit', true) = 'true'
           AND OLD.verification_status = 'rejected'
           AND NEW.verification_status = 'pending'
           AND NEW.verified_at IS NULL THEN
            RETURN NEW;
        END IF;

        IF NOT public.is_admin() THEN
            RAISE EXCEPTION 'Only administrators can modify worker verification status'
                USING ERRCODE = 'insufficient_privilege';
        END IF;

        IF NEW.verification_status IS NULL OR NEW.verification_status NOT IN ('pending', 'verified', 'rejected', 'suspended') THEN
            RAISE EXCEPTION 'Invalid verification status: % (must be pending, verified, rejected, or suspended)', NEW.verification_status
                USING ERRCODE = 'check_violation';
        END IF;

        IF NEW.verification_status = 'verified' THEN
            IF NEW.verified_at IS NULL THEN
                NEW.verified_at := COALESCE(OLD.verified_at, now());
            END IF;
        ELSE
            NEW.verified_at := NULL;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

-- 4. Safe RPC for rejected workers to resubmit once all 4 documents are uploaded
CREATE OR REPLACE FUNCTION public.worker_resubmit_verification()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_worker public.worker_profiles%ROWTYPE;
    v_updated public.worker_profiles%ROWTYPE;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    SELECT * INTO v_worker
    FROM public.worker_profiles
    WHERE id = v_uid
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Worker profile not found'
            USING ERRCODE = 'no_data_found';
    END IF;

    IF v_worker.verification_status NOT IN ('rejected', 'pending') THEN
        RAISE EXCEPTION 'Only pending or rejected worker applications can be resubmitted'
            USING ERRCODE = 'check_violation';
    END IF;

    IF v_worker.police_clearance_path IS NULL
       OR v_worker.nbi_clearance_path IS NULL
       OR v_worker.residency_certificate_path IS NULL
       OR v_worker.valid_id_path IS NULL THEN
        RAISE EXCEPTION 'Please upload all 4 required documents before submitting for review'
            USING ERRCODE = 'check_violation';
    END IF;

    PERFORM set_config('fixmo.allow_worker_resubmit', 'true', true);

    UPDATE public.worker_profiles
    SET
        verification_status = 'pending',
        rejection_reason = NULL,
        documents_submitted_at = now(),
        updated_at = now()
    WHERE id = v_uid
    RETURNING * INTO v_updated;

    RETURN jsonb_build_object(
        'worker_id', v_updated.id,
        'verification_status', v_updated.verification_status,
        'documents_submitted_at', v_updated.documents_submitted_at,
        'updated_at', v_updated.updated_at
    );
END;
$$;

ALTER FUNCTION public.worker_resubmit_verification() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.worker_resubmit_verification() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.worker_resubmit_verification() TO authenticated;

-- 5. Private Supabase Storage bucket for the 4 worker verification documents
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'worker-verification-docs',
    'worker-verification-docs',
    false,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: Workers manage ONLY their own folder (<uid>/...), Admins read all
DROP POLICY IF EXISTS "worker_docs_owner_select" ON storage.objects;
CREATE POLICY "worker_docs_owner_select"
    ON storage.objects
    FOR SELECT
    TO authenticated
    USING (
        bucket_id = 'worker-verification-docs'
        AND (
            (storage.foldername(name))[1] = auth.uid()::text
            OR public.is_admin()
        )
    );

DROP POLICY IF EXISTS "worker_docs_owner_insert" ON storage.objects;
CREATE POLICY "worker_docs_owner_insert"
    ON storage.objects
    FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'worker-verification-docs'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "worker_docs_owner_update" ON storage.objects;
CREATE POLICY "worker_docs_owner_update"
    ON storage.objects
    FOR UPDATE
    TO authenticated
    USING (
        bucket_id = 'worker-verification-docs'
        AND (storage.foldername(name))[1] = auth.uid()::text
    )
    WITH CHECK (
        bucket_id = 'worker-verification-docs'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "worker_docs_owner_delete" ON storage.objects;
CREATE POLICY "worker_docs_owner_delete"
    ON storage.objects
    FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'worker-verification-docs'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

-- 6. Admin Dashboard policies: read all service_requests + manage service_categories
DROP POLICY IF EXISTS "admins_select_all_service_requests" ON public.service_requests;
CREATE POLICY "admins_select_all_service_requests"
    ON public.service_requests
    FOR SELECT
    TO authenticated
    USING (public.is_admin());

DROP POLICY IF EXISTS "admins_select_all_worker_services" ON public.worker_services;
CREATE POLICY "admins_select_all_worker_services"
    ON public.worker_services
    FOR SELECT
    TO authenticated
    USING (public.is_admin());

GRANT UPDATE (is_active, description, updated_at) ON public.service_categories TO authenticated;

DROP POLICY IF EXISTS "admins_select_all_service_categories" ON public.service_categories;
CREATE POLICY "admins_select_all_service_categories"
    ON public.service_categories
    FOR SELECT
    TO authenticated
    USING (public.is_admin());

DROP POLICY IF EXISTS "admins_update_service_categories" ON public.service_categories;
CREATE POLICY "admins_update_service_categories"
    ON public.service_categories
    FOR UPDATE
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

COMMIT;
