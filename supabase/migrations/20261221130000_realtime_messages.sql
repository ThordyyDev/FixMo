-- ============================================================================
-- FixMo Migration: Real-Time Messaging (public.messages)
-- Scoped strictly to Seeker & Worker participants of each service_request.
-- Active sending allowed from 'accepted' through 'in_service';
-- 'completed' requests remain readable (read-only archive).
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.messages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id uuid NOT NULL REFERENCES public.service_requests(id) ON DELETE CASCADE,
    sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    body text NOT NULL CHECK (char_length(trim(body)) >= 1 AND char_length(body) <= 2000),
    created_at timestamptz NOT NULL DEFAULT now(),
    read_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_messages_request_created
    ON public.messages (request_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_messages_sender_id
    ON public.messages (sender_id);

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.messages FROM PUBLIC, anon;
GRANT SELECT, INSERT ON public.messages TO authenticated;
GRANT UPDATE (read_at) ON public.messages TO authenticated;

-- Participants (seeker or worker) of the service request can read its messages
DROP POLICY IF EXISTS "messages_select_participants" ON public.messages;
CREATE POLICY "messages_select_participants"
    ON public.messages
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.service_requests sr
            WHERE sr.id = messages.request_id
              AND (sr.seeker_id = auth.uid() OR sr.worker_id = auth.uid())
        )
    );

-- Participants can send messages while the job is active (accepted -> in_service)
DROP POLICY IF EXISTS "messages_insert_active_participants" ON public.messages;
CREATE POLICY "messages_insert_active_participants"
    ON public.messages
    FOR INSERT
    TO authenticated
    WITH CHECK (
        sender_id = auth.uid()
        AND EXISTS (
            SELECT 1
            FROM public.service_requests sr
            WHERE sr.id = messages.request_id
              AND (sr.seeker_id = auth.uid() OR sr.worker_id = auth.uid())
              AND sr.status IN ('accepted', 'on_the_way', 'arrived', 'in_service')
        )
    );

-- The receiving participant can mark incoming messages as read
DROP POLICY IF EXISTS "messages_update_read_at_recipient" ON public.messages;
CREATE POLICY "messages_update_read_at_recipient"
    ON public.messages
    FOR UPDATE
    TO authenticated
    USING (
        sender_id <> auth.uid()
        AND EXISTS (
            SELECT 1
            FROM public.service_requests sr
            WHERE sr.id = messages.request_id
              AND (sr.seeker_id = auth.uid() OR sr.worker_id = auth.uid())
        )
    )
    WITH CHECK (
        sender_id <> auth.uid()
        AND EXISTS (
            SELECT 1
            FROM public.service_requests sr
            WHERE sr.id = messages.request_id
              AND (sr.seeker_id = auth.uid() OR sr.worker_id = auth.uid())
        )
    );

-- Enable Supabase Realtime for public.messages
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'messages'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
    END IF;
END $$;

COMMIT;
