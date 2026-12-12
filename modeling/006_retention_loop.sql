-- ============================================================================
-- WithĐứcĐào — Retention Loop (Study Streak + Review Queue)
-- Idempotent Migration (Asia/Ho_Chi_Minh timezone for daily streaks)
-- ============================================================================

-- 1. Extend public.profiles with streak columns
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS current_streak INT NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
    ADD COLUMN IF NOT EXISTS longest_streak INT NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
    ADD COLUMN IF NOT EXISTS last_active_date DATE,
    ADD COLUMN IF NOT EXISTS active_week_dates DATE[] NOT NULL DEFAULT '{}';

-- 2. Extend public.user_chapter_progress with review queues
ALTER TABLE public.user_chapter_progress
    ADD COLUMN IF NOT EXISTS wrong_question_ids TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS review_flashcard_ids TEXT[] NOT NULL DEFAULT '{}';

-- 3. Internal helper to touch daily study streak (Vietnam timezone)
CREATE OR REPLACE FUNCTION public.touch_study_streak(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_today DATE := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
    v_week_start DATE := date_trunc('week', v_today::timestamp)::date;
    v_last DATE;
    v_curr INT;
    v_long INT;
    v_week_dates DATE[];
BEGIN
    SELECT last_active_date, current_streak, longest_streak, active_week_dates
    INTO v_last, v_curr, v_long, v_week_dates
    FROM public.profiles
    WHERE id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    IF v_last IS NULL THEN
        v_curr := 1;
    ELSIF v_last = v_today THEN
        -- Already counted today
        v_curr := GREATEST(1, v_curr);
    ELSIF v_last = (v_today - 1) THEN
        v_curr := v_curr + 1;
    ELSE
        v_curr := 1;
    END IF;

    v_long := GREATEST(COALESCE(v_long, 0), v_curr);

    -- Keep only dates from current Monday..Sunday week + today
    v_week_dates := ARRAY(
        SELECT DISTINCT d
        FROM unnest(COALESCE(v_week_dates, '{}') || ARRAY[v_today]) AS d
        WHERE d >= v_week_start AND d <= v_today
        ORDER BY d
    );

    UPDATE public.profiles
    SET
        current_streak = v_curr,
        longest_streak = v_long,
        last_active_date = v_today,
        active_week_dates = v_week_dates,
        updated_at = now()
    WHERE id = p_user_id;
END;
$$;

-- 4. RPC: record_quiz_wrong_questions (add wrong IDs, remove resolved IDs, touch streak)
CREATE OR REPLACE FUNCTION public.record_quiz_wrong_questions(
    p_chapter_id UUID,
    p_wrong_ids TEXT[],
    p_resolved_ids TEXT[] DEFAULT '{}'
)
RETURNS public.user_chapter_progress
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_existing TEXT[] := '{}';
    v_next TEXT[] := '{}';
    v_result public.user_chapter_progress;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    SELECT wrong_question_ids INTO v_existing
    FROM public.user_chapter_progress
    WHERE user_id = v_uid AND chapter_id = p_chapter_id;

    v_next := ARRAY(
        SELECT DISTINCT elem
        FROM unnest(COALESCE(v_existing, '{}') || COALESCE(p_wrong_ids, '{}')) AS elem
        WHERE elem IS NOT NULL
          AND trim(elem) <> ''
          AND NOT (elem = ANY(COALESCE(p_resolved_ids, '{}')))
    );

    INSERT INTO public.user_chapter_progress (
        user_id, chapter_id, wrong_question_ids, last_studied_at
    )
    VALUES (
        v_uid, p_chapter_id, COALESCE(v_next, '{}'), now()
    )
    ON CONFLICT (user_id, chapter_id) DO UPDATE SET
        wrong_question_ids = COALESCE(v_next, '{}'),
        last_studied_at = now()
    RETURNING * INTO v_result;

    PERFORM public.touch_study_streak(v_uid);
    RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_quiz_wrong_questions(UUID, TEXT[], TEXT[]) TO authenticated;

-- 5. RPC: save_flashcard_states (mastered + review queue + touch streak if >= 1)
CREATE OR REPLACE FUNCTION public.save_flashcard_states(
    p_chapter_id UUID,
    p_mastered_ids TEXT[],
    p_review_ids TEXT[]
)
RETURNS public.user_chapter_progress
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_result public.user_chapter_progress;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    INSERT INTO public.user_chapter_progress (
        user_id, chapter_id, mastered_flashcard_ids, review_flashcard_ids, last_studied_at
    )
    VALUES (
        v_uid,
        p_chapter_id,
        COALESCE(p_mastered_ids, '{}'),
        COALESCE(p_review_ids, '{}'),
        now()
    )
    ON CONFLICT (user_id, chapter_id) DO UPDATE SET
        mastered_flashcard_ids = COALESCE(EXCLUDED.mastered_flashcard_ids, '{}'),
        review_flashcard_ids = COALESCE(EXCLUDED.review_flashcard_ids, '{}'),
        last_studied_at = now()
    RETURNING * INTO v_result;

    IF cardinality(COALESCE(p_mastered_ids, '{}')) + cardinality(COALESCE(p_review_ids, '{}')) >= 5 THEN
        PERFORM public.touch_study_streak(v_uid);
    END IF;

    RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.save_flashcard_states(UUID, TEXT[], TEXT[]) TO authenticated;

-- 6. RPC: get_my_retention_summary
CREATE OR REPLACE FUNCTION public.get_my_retention_summary()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_today DATE := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
    v_curr INT := 0;
    v_long INT := 0;
    v_last DATE;
    v_week DATE[] := '{}';
    v_rows JSONB := '[]'::jsonb;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    SELECT current_streak, longest_streak, last_active_date, active_week_dates
    INTO v_curr, v_long, v_last, v_week
    FROM public.profiles
    WHERE id = v_uid;

    -- Display effective streak (0 if missed yesterday and today)
    IF v_last IS NOT NULL AND v_last < (v_today - 1) THEN
        v_curr := 0;
    END IF;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'chapter_id', ucp.chapter_id,
        'best_score', ucp.best_score,
        'total_questions', ucp.total_questions,
        'attempts_count', ucp.attempts_count,
        'mastered_flashcard_ids', ucp.mastered_flashcard_ids,
        'wrong_question_ids', ucp.wrong_question_ids,
        'review_flashcard_ids', ucp.review_flashcard_ids,
        'last_studied_at', ucp.last_studied_at
    ) ORDER BY ucp.last_studied_at DESC), '[]'::jsonb)
    INTO v_rows
    FROM public.user_chapter_progress ucp
    WHERE ucp.user_id = v_uid;

    RETURN jsonb_build_object(
        'current_streak', COALESCE(v_curr, 0),
        'longest_streak', COALESCE(v_long, 0),
        'last_active_date', v_last,
        'today_date', v_today,
        'active_week_dates', COALESCE(v_week, '{}'),
        'progress_rows', v_rows
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_my_retention_summary() TO authenticated;
