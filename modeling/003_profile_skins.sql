-- ============================================================================
-- Slice 04: User Profile Customization & Full-Set Chibi Skin System
-- Idempotent migration for public.profiles + RPCs
-- ============================================================================

-- 1. Extend public.profiles with bio, equipped_skin_id, updated_at
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS equipped_skin_id TEXT NOT NULL DEFAULT 'dai-hoc',
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- Add/refresh CHECK constraints idempotently
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_bio_length_chk;
ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_bio_length_chk CHECK (char_length(bio) <= 160);

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_equipped_skin_chk;
ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_equipped_skin_chk CHECK (
        equipped_skin_id IN ('dai-hoc', 'doan-vien', 'cap-3', 'quan-su', 'va-meo')
    );

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_avatar_color_chk;
ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_avatar_color_chk CHECK (avatar_color ~ '^#[0-9A-Fa-f]{6}$');

-- 2. RPC: update_my_profile (authenticated user updates own profile & skin atomically)
CREATE OR REPLACE FUNCTION public.update_my_profile(
    p_display_name TEXT,
    p_bio TEXT,
    p_avatar_color TEXT,
    p_equipped_skin_id TEXT
)
RETURNS TABLE (
    id UUID,
    display_name TEXT,
    friend_group TEXT,
    avatar_color TEXT,
    bio TEXT,
    equipped_skin_id TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_name TEXT := trim(COALESCE(p_display_name, ''));
    v_bio TEXT := trim(COALESCE(p_bio, ''));
    v_color TEXT := trim(COALESCE(p_avatar_color, '#3B66A8'));
    v_skin TEXT := trim(COALESCE(p_equipped_skin_id, 'dai-hoc'));
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    IF char_length(v_name) < 2 OR char_length(v_name) > 40 THEN
        RAISE EXCEPTION 'Tên hiển thị phải từ 2 đến 40 ký tự.';
    END IF;

    IF char_length(v_bio) > 160 THEN
        RAISE EXCEPTION 'Giới thiệu tối đa 160 ký tự.';
    END IF;

    IF v_color !~ '^#[0-9A-Fa-f]{6}$' THEN
        RAISE EXCEPTION 'Mã màu không hợp lệ.';
    END IF;

    IF v_skin NOT IN ('dai-hoc', 'doan-vien', 'cap-3', 'quan-su', 'va-meo') THEN
        RAISE EXCEPTION 'Skin không hợp lệ.';
    END IF;

    UPDATE public.profiles p
    SET
        display_name = v_name,
        bio = v_bio,
        avatar_color = v_color,
        equipped_skin_id = v_skin,
        updated_at = now()
    WHERE p.id = v_uid;

    RETURN QUERY
    SELECT p.id, p.display_name, p.friend_group, p.avatar_color, p.bio, p.equipped_skin_id
    FROM public.profiles p
    WHERE p.id = v_uid;
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_my_profile(TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- 3. RPC: get_my_study_stats (aggregated stats from user_chapter_progress & quiz_attempts)
CREATE OR REPLACE FUNCTION public.get_my_study_stats()
RETURNS TABLE (
    chapters_completed INT,
    total_attempts INT,
    total_best_score INT,
    total_questions_scored INT,
    total_mastered_flashcards INT
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        COALESCE(COUNT(*) FILTER (WHERE attempts_count > 0), 0)::INT AS chapters_completed,
        COALESCE(SUM(attempts_count), 0)::INT AS total_attempts,
        COALESCE(SUM(best_score), 0)::INT AS total_best_score,
        COALESCE(SUM(total_questions), 0)::INT AS total_questions_scored,
        COALESCE(SUM(cardinality(mastered_flashcard_ids)), 0)::INT AS total_mastered_flashcards
    FROM public.user_chapter_progress
    WHERE user_id = auth.uid();
$$;

GRANT EXECUTE ON FUNCTION public.get_my_study_stats() TO authenticated;
