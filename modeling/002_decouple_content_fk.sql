-- ============================================================================
-- Decouple study progress & quiz attempts from public.chapters FK
-- Allows study content (domains, books, chapters, questions, flashcards)
-- to live in static JSON on GitHub while Supabase stores auth & user progress.
-- ============================================================================

ALTER TABLE public.quiz_attempts
    DROP CONSTRAINT IF EXISTS quiz_attempts_chapter_id_fkey;

ALTER TABLE public.user_chapter_progress
    DROP CONSTRAINT IF EXISTS user_chapter_progress_chapter_id_fkey;
