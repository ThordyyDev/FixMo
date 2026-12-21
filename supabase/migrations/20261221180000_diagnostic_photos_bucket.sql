-- ============================================================================
-- FixMo Migration: Diagnostic Photos Storage Bucket (AI Scan)
-- Stores seeker-captured household damage photos uploaded during AI Scan or
-- Request Service so both the Seeker and assigned Worker can inspect them.
-- ============================================================================

BEGIN;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'diagnostic-photos',
    'diagnostic-photos',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "diagnostic_photos_public_read" ON storage.objects;
CREATE POLICY "diagnostic_photos_public_read"
    ON storage.objects
    FOR SELECT
    TO authenticated, anon
    USING (bucket_id = 'diagnostic-photos');

DROP POLICY IF EXISTS "diagnostic_photos_owner_insert" ON storage.objects;
CREATE POLICY "diagnostic_photos_owner_insert"
    ON storage.objects
    FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'diagnostic-photos'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "diagnostic_photos_owner_update" ON storage.objects;
CREATE POLICY "diagnostic_photos_owner_update"
    ON storage.objects
    FOR UPDATE
    TO authenticated
    USING (
        bucket_id = 'diagnostic-photos'
        AND (storage.foldername(name))[1] = auth.uid()::text
    )
    WITH CHECK (
        bucket_id = 'diagnostic-photos'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "diagnostic_photos_owner_delete" ON storage.objects;
CREATE POLICY "diagnostic_photos_owner_delete"
    ON storage.objects
    FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'diagnostic-photos'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

COMMIT;
