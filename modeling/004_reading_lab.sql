-- ============================================================================
-- WithĐứcĐào — Reading Lab Progress & Attempts (Decoupled from chapters FK)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.reading_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    chapter_id UUID NOT NULL,
    score INT NOT NULL CHECK (score >= 0),
    total_questions INT NOT NULL CHECK (total_questions >= 0 AND score <= total_questions),
    duration_seconds INT NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
    answers_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    completed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reading_attempts_user_chapter
    ON public.reading_attempts (user_id, chapter_id, completed_at DESC);

CREATE TABLE IF NOT EXISTS public.user_reading_progress (
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    chapter_id UUID NOT NULL,
    best_score INT NOT NULL DEFAULT 0 CHECK (best_score >= 0),
    total_questions INT NOT NULL DEFAULT 0 CHECK (total_questions >= 0),
    attempts_count INT NOT NULL DEFAULT 0 CHECK (attempts_count >= 0),
    highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
    last_read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, chapter_id)
);

GRANT SELECT, INSERT ON public.reading_attempts TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.user_reading_progress TO authenticated;

ALTER TABLE public.reading_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_reading_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own reading attempts" ON public.reading_attempts;
CREATE POLICY "Users read own reading attempts"
    ON public.reading_attempts FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users insert own reading attempts" ON public.reading_attempts;
CREATE POLICY "Users insert own reading attempts"
    ON public.reading_attempts FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users read own reading progress" ON public.user_reading_progress;
CREATE POLICY "Users read own reading progress"
    ON public.user_reading_progress FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users upsert own reading progress" ON public.user_reading_progress;
CREATE POLICY "Users upsert own reading progress"
    ON public.user_reading_progress FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own reading progress" ON public.user_reading_progress;
CREATE POLICY "Users update own reading progress"
    ON public.user_reading_progress FOR UPDATE USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.submit_reading_attempt(
    p_chapter_id UUID,
    p_score INT,
    p_total_questions INT,
    p_duration_seconds INT DEFAULT 0,
    p_answers_snapshot JSONB DEFAULT '{}'::jsonb
)
RETURNS public.user_reading_progress
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_result public.user_reading_progress;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    INSERT INTO public.reading_attempts (
        user_id, chapter_id, score, total_questions, duration_seconds, answers_snapshot
    )
    VALUES (
        v_user_id, p_chapter_id, p_score, p_total_questions,
        GREATEST(0, p_duration_seconds), COALESCE(p_answers_snapshot, '{}'::jsonb)
    );

    INSERT INTO public.user_reading_progress (
        user_id, chapter_id, best_score, total_questions, attempts_count, last_read_at
    )
    VALUES (
        v_user_id, p_chapter_id, p_score, p_total_questions, 1, now()
    )
    ON CONFLICT (user_id, chapter_id) DO UPDATE SET
        best_score = GREATEST(public.user_reading_progress.best_score, EXCLUDED.best_score),
        total_questions = EXCLUDED.total_questions,
        attempts_count = public.user_reading_progress.attempts_count + 1,
        last_read_at = now()
    RETURNING * INTO v_result;

    RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.save_reading_highlights(
    p_chapter_id UUID,
    p_highlights JSONB
)
RETURNS public.user_reading_progress
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_result public.user_reading_progress;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    INSERT INTO public.user_reading_progress (
        user_id, chapter_id, highlights, last_read_at
    )
    VALUES (
        v_user_id, p_chapter_id, COALESCE(p_highlights, '[]'::jsonb), now()
    )
    ON CONFLICT (user_id, chapter_id) DO UPDATE SET
        highlights = COALESCE(EXCLUDED.highlights, '[]'::jsonb),
        last_read_at = now()
    RETURNING * INTO v_result;

    RETURN v_result;
END;
$$;
