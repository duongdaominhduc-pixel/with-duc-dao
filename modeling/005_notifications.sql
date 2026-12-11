-- ============================================================================
-- WithĐứcĐào — Notification Bell & Changelog Read-State Migration
-- ============================================================================

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS last_seen_version TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS read_notification_ids TEXT[] NOT NULL DEFAULT '{}';

-- Mark a specific changelog version as seen
CREATE OR REPLACE FUNCTION public.mark_changelog_seen(p_version TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_ver TEXT := trim(COALESCE(p_version, ''));
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    UPDATE public.profiles
    SET last_seen_version = v_ver,
        updated_at = now()
    WHERE id = v_uid;

    RETURN v_ver;
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_changelog_seen(TEXT) TO authenticated;

-- Atomically append notification IDs to read_notification_ids without duplicates
CREATE OR REPLACE FUNCTION public.mark_notifications_read(p_ids TEXT[])
RETURNS TEXT[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_updated TEXT[];
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    UPDATE public.profiles
    SET read_notification_ids = ARRAY(
            SELECT DISTINCT elem
            FROM unnest(COALESCE(read_notification_ids, '{}') || COALESCE(p_ids, '{}')) AS elem
            WHERE elem IS NOT NULL AND trim(elem) <> ''
        ),
        updated_at = now()
    WHERE id = v_uid
    RETURNING read_notification_ids INTO v_updated;

    RETURN COALESCE(v_updated, '{}');
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_notifications_read(TEXT[]) TO authenticated;
