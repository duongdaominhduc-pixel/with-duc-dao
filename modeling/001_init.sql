-- ============================================================================
-- WithĐứcĐào — Initial Database Schema (PostgreSQL / Supabase)
-- 3NF Normalized, Idempotent, 100% RLS Enabled
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. INVITE CODES & PROFILES (Invite-Only 4-Digit Friend Group + Public Display)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.invite_codes (
    code CHAR(4) PRIMARY KEY CHECK (code ~ '^\d{4}$'),
    category_label TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    display_name TEXT NOT NULL CHECK (char_length(trim(display_name)) BETWEEN 2 AND 40),
    friend_group TEXT NOT NULL DEFAULT 'Bạn bè',
    avatar_color TEXT NOT NULL DEFAULT '#3B66A8',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS friend_group TEXT NOT NULL DEFAULT 'Bạn bè';

-- Auto-create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_name TEXT;
    v_group TEXT;
BEGIN
    v_name := COALESCE(
        NULLIF(trim(NEW.raw_user_meta_data ->> 'display_name'), ''),
        split_part(NEW.email, '@', 1),
        'Học viên'
    );
    v_group := COALESCE(
        NULLIF(trim(NEW.raw_user_meta_data ->> 'friend_group'), ''),
        'Bạn bè'
    );
    INSERT INTO public.profiles (id, display_name, friend_group)
    VALUES (NEW.id, left(v_name, 40), left(v_group, 40))
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. CONTENT HIERARCHY: DOMAINS -> BOOKS -> CHAPTERS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.domains (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    accent_color TEXT NOT NULL DEFAULT '#1D4ED8',
    order_index INT NOT NULL CHECK (order_index >= 1),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.books (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    domain_id UUID NOT NULL REFERENCES public.domains(id) ON DELETE CASCADE,
    slug TEXT NOT NULL CHECK (slug ~ '^[a-z0-9-]+$'),
    title TEXT NOT NULL,
    author TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    cover_style TEXT NOT NULL DEFAULT 'editorial-slate',
    order_index INT NOT NULL CHECK (order_index >= 1),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (domain_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_books_domain_order ON public.books (domain_id, order_index);

CREATE TABLE IF NOT EXISTS public.chapters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
    chapter_number INT NOT NULL CHECK (chapter_number >= 1),
    slug TEXT NOT NULL CHECK (slug ~ '^[a-z0-9-]+$'),
    title TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (book_id, slug),
    UNIQUE (book_id, chapter_number)
);

CREATE INDEX IF NOT EXISTS idx_chapters_book_num ON public.chapters (book_id, chapter_number);

-- ----------------------------------------------------------------------------
-- 3. STUDY ITEMS: QUESTIONS & FLASHCARDS
-- ----------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'question_kind') THEN
        CREATE TYPE public.question_kind AS ENUM ('single_choice', 'multi_select');
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    chapter_id UUID NOT NULL REFERENCES public.chapters(id) ON DELETE CASCADE,
    question_type public.question_kind NOT NULL DEFAULT 'single_choice',
    prompt TEXT NOT NULL,
    options JSONB NOT NULL,
    correct_option_ids TEXT[] NOT NULL CHECK (cardinality(correct_option_ids) >= 1),
    explanation TEXT NOT NULL DEFAULT '',
    order_index INT NOT NULL CHECK (order_index >= 1),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_questions_chapter_order ON public.questions (chapter_id, order_index);

CREATE TABLE IF NOT EXISTS public.flashcards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    chapter_id UUID NOT NULL REFERENCES public.chapters(id) ON DELETE CASCADE,
    front_text TEXT NOT NULL,
    back_text TEXT NOT NULL,
    hint TEXT NOT NULL DEFAULT '',
    order_index INT NOT NULL CHECK (order_index >= 1),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_flashcards_chapter_order ON public.flashcards (chapter_id, order_index);

-- ----------------------------------------------------------------------------
-- 4. USER PROGRESS & QUIZ ATTEMPTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.quiz_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    chapter_id UUID NOT NULL REFERENCES public.chapters(id) ON DELETE CASCADE,
    score INT NOT NULL CHECK (score >= 0),
    total_questions INT NOT NULL CHECK (total_questions >= 0 AND score <= total_questions),
    duration_seconds INT NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
    completed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_attempts_user_chapter ON public.quiz_attempts (user_id, chapter_id, completed_at DESC);

CREATE TABLE IF NOT EXISTS public.user_chapter_progress (
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    chapter_id UUID NOT NULL REFERENCES public.chapters(id) ON DELETE CASCADE,
    best_score INT NOT NULL DEFAULT 0 CHECK (best_score >= 0),
    total_questions INT NOT NULL DEFAULT 0 CHECK (total_questions >= 0),
    attempts_count INT NOT NULL DEFAULT 0 CHECK (attempts_count >= 0),
    mastered_flashcard_ids TEXT[] NOT NULL DEFAULT '{}',
    last_studied_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, chapter_id)
);

CREATE INDEX IF NOT EXISTS idx_progress_chapter_score ON public.user_chapter_progress (chapter_id, best_score DESC);

-- ----------------------------------------------------------------------------
-- 4.5. SCHEMA & TABLE GRANTS FOR POSTGREST
-- ----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.domains, public.books, public.chapters, public.questions, public.flashcards TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT ON public.quiz_attempts TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.user_chapter_progress TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_invite_code(TEXT) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (100% RLS)
-- ----------------------------------------------------------------------------
ALTER TABLE public.invite_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_chapter_progress ENABLE ROW LEVEL SECURITY;

-- Public read for catalog & study content
DROP POLICY IF EXISTS "Public read domains" ON public.domains;
CREATE POLICY "Public read domains" ON public.domains FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read books" ON public.books;
CREATE POLICY "Public read books" ON public.books FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read chapters" ON public.chapters;
CREATE POLICY "Public read chapters" ON public.chapters FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read questions" ON public.questions;
CREATE POLICY "Public read questions" ON public.questions FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read flashcards" ON public.flashcards;
CREATE POLICY "Public read flashcards" ON public.flashcards FOR SELECT USING (true);

-- Profiles: users can read own profile and update own display_name
DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Quiz attempts & progress: strictly own rows
DROP POLICY IF EXISTS "Users read own attempts" ON public.quiz_attempts;
CREATE POLICY "Users read own attempts" ON public.quiz_attempts FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users insert own attempts" ON public.quiz_attempts;
CREATE POLICY "Users insert own attempts" ON public.quiz_attempts FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users read own progress" ON public.user_chapter_progress;
CREATE POLICY "Users read own progress" ON public.user_chapter_progress FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users upsert own progress" ON public.user_chapter_progress;
CREATE POLICY "Users upsert own progress" ON public.user_chapter_progress FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own progress" ON public.user_chapter_progress;
CREATE POLICY "Users update own progress" ON public.user_chapter_progress FOR UPDATE USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 6. RPC FUNCTIONS (Invite Verify, Atomic Progress Sync & Friends Leaderboard)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.verify_invite_code(p_code TEXT)
RETURNS TABLE (
    valid BOOLEAN,
    category_label TEXT
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT true AS valid, ic.category_label
    FROM public.invite_codes ic
    WHERE ic.code = trim(p_code)
      AND ic.is_active = true
    LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.submit_chapter_attempt(
    p_chapter_id UUID,
    p_score INT,
    p_total_questions INT,
    p_duration_seconds INT DEFAULT 0
)
RETURNS public.user_chapter_progress
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_result public.user_chapter_progress;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    INSERT INTO public.quiz_attempts (user_id, chapter_id, score, total_questions, duration_seconds)
    VALUES (v_user_id, p_chapter_id, p_score, p_total_questions, GREATEST(0, p_duration_seconds));

    INSERT INTO public.user_chapter_progress (
        user_id, chapter_id, best_score, total_questions, attempts_count, last_studied_at
    )
    VALUES (
        v_user_id, p_chapter_id, p_score, p_total_questions, 1, now()
    )
    ON CONFLICT (user_id, chapter_id) DO UPDATE SET
        best_score = GREATEST(public.user_chapter_progress.best_score, EXCLUDED.best_score),
        total_questions = EXCLUDED.total_questions,
        attempts_count = public.user_chapter_progress.attempts_count + 1,
        last_studied_at = now()
    RETURNING * INTO v_result;

    RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.save_flashcard_mastery(
    p_chapter_id UUID,
    p_mastered_ids TEXT[]
)
RETURNS public.user_chapter_progress
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_result public.user_chapter_progress;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    INSERT INTO public.user_chapter_progress (
        user_id, chapter_id, mastered_flashcard_ids, last_studied_at
    )
    VALUES (
        v_user_id, p_chapter_id, COALESCE(p_mastered_ids, '{}'), now()
    )
    ON CONFLICT (user_id, chapter_id) DO UPDATE SET
        mastered_flashcard_ids = COALESCE(EXCLUDED.mastered_flashcard_ids, '{}'),
        last_studied_at = now()
    RETURNING * INTO v_result;

    RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_chapter_leaderboard(p_chapter_id UUID)
RETURNS TABLE (
    display_name TEXT,
    avatar_color TEXT,
    best_score INT,
    total_questions INT,
    attempts_count INT,
    last_studied_at TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        p.display_name,
        p.avatar_color,
        ucp.best_score,
        ucp.total_questions,
        ucp.attempts_count,
        ucp.last_studied_at
    FROM public.user_chapter_progress ucp
    JOIN public.profiles p ON p.id = ucp.user_id
    WHERE ucp.chapter_id = p_chapter_id
      AND ucp.attempts_count > 0
    ORDER BY ucp.best_score DESC, ucp.last_studied_at DESC
    LIMIT 20;
$$;

-- ----------------------------------------------------------------------------
-- 7. SEED SKELETON DATA (Invite Codes + 4 Priority Domains + Books + Sample Chapter)
-- ----------------------------------------------------------------------------
INSERT INTO public.invite_codes (code, category_label, is_active) VALUES
    ('2026', 'Bạn thân', true),
    ('1905', 'UEL & Học tập', true),
    ('0101', 'Data & BI', true)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.domains (slug, title, description, accent_color, order_index, is_active) VALUES
    ('sql', 'SQL & Querying', 'Kỹ thuật truy vấn, tối ưu hóa và xử lý dữ liệu quan hệ.', '#3B66A8', 1, true),
    ('statistics', 'Statistics', 'Xác suất thống kê nền tảng và ứng dụng cho Data Science.', '#4B745D', 2, true),
    ('product-sense', 'Product Sense', 'Tư duy sản phẩm, phân tích tăng trưởng và vòng đời sản phẩm.', '#B45309', 3, true),
    ('power-bi', 'Power BI', 'Mô hình hóa dữ liệu, DAX và thiết kế báo cáo phân tích.', '#0E7490', 4, true),
    ('testing', 'Testing & Experiments', 'Thiết kế A/B Testing, kiểm thử trực tuyến đáng tin cậy.', '#9F1239', 5, true),
    ('mongodb', 'MongoDB', 'Cơ sở dữ liệu tài liệu NoSQL, aggregation và sharding.', '#15803D', 6, true),
    ('cassandra', 'Cassandra', 'Cơ sở dữ liệu phân tán hiệu năng cao và mô hình hóa ER.', '#4338CA', 7, true),
    ('postgresql', 'PostgreSQL', 'Quản trị, indexing và tính năng nâng cao trong PostgreSQL.', '#1D4ED8', 8, true),
    ('oracle', 'Oracle Database', 'Kiến trúc, PL/SQL và tối ưu hệ quản trị Oracle.', '#B91C1C', 9, true)
ON CONFLICT (slug) DO NOTHING;

-- Books skeleton from user's workspace (all 9 folders)
INSERT INTO public.books (domain_id, slug, title, author, description, order_index)
SELECT d.id, b.slug, b.title, b.author, b.description, b.order_index
FROM public.domains d
JOIN (VALUES
    ('sql', 'sql-cookbook', 'SQL Cookbook (2nd Edition)', 'Anthony Molinaro & Robert de Graaf', 'Giải pháp truy vấn thực chiến cho các bài toán SQL.', 1),
    ('statistics', 'openintro-statistics', 'OpenIntro Statistics', 'Diez, Cetinkaya-Rundel, Barr', 'Giáo trình thống kê nền tảng rõ ràng và trực quan.', 1),
    ('statistics', 'practical-statistics-ds', 'Practical Statistics for Data Scientists (3rd Ed)', 'Peter Bruce, Andrew Bruce, Peter Gedeck', 'Thống kê ứng dụng trực tiếp vào khoa học dữ liệu.', 2),
    ('product-sense', 'inspired', 'INSPIRED: How to Create Tech Products Customers Love', 'Marty Cagan', 'Tư duy xây dựng sản phẩm công nghệ lấy khách hàng làm trung tâm.', 1),
    ('product-sense', 'lean-analytics', 'Lean Analytics', 'Alistair Croll & Benjamin Yoskovitz', 'Đo lường đúng chỉ số để tăng trưởng sản phẩm tinh gọn.', 2),
    ('product-sense', 'lean-product-lifecycle', 'The Lean Product Lifecycle', 'Tendayi Viki, Sonja Kresojevic, Craig Strong', 'Playbook quản trị vòng đời sản phẩm tinh gọn.', 3),
    ('power-bi', 'mastering-power-bi', 'Mastering Microsoft Power BI (2nd Ed)', 'Greg Deckler, Brett Powell, Leon Gordon', 'Kỹ thuật nâng cao về Power BI, DAX và kiến trúc BI.', 1),
    ('power-bi', 'power-bi-study-guide', 'Microsoft Power BI Data Analyst Associate Study Guide', 'Paul Turley', 'Tài liệu ôn thi chứng chỉ PL-300 Power BI Data Analyst.', 2),
    ('testing', 'trustworthy-experiments', 'Trustworthy Online Controlled Experiments', 'Ron Kohavi, Diane Tang, Ya Xu', 'Cẩm nang thực chiến về A/B Testing và thí nghiệm có kiểm soát.', 1),
    ('mongodb', 'mongodb-definitive-guide', 'MongoDB: The Definitive Guide', 'Kristina Chodorow', 'Kiến trúc, truy vấn và vận hành MongoDB toàn diện.', 1),
    ('cassandra', 'cassandra-er', 'Cassandra ER & Data Modeling', 'Workspace Reference PDF', 'Tài liệu mô hình hóa dữ liệu và sơ đồ ER trong Cassandra.', 1)
) AS b(domain_slug, slug, title, author, description, order_index)
ON d.slug = b.domain_slug
ON CONFLICT (domain_id, slug) DO NOTHING;

-- Sample Chapter 1 for SQL Cookbook so the flow can be tested immediately
INSERT INTO public.chapters (book_id, chapter_number, slug, title, summary)
SELECT bk.id, 1, 'ch-01-retrieving-records', 'Chương 1: Retrieving Records (Truy vấn cơ bản)', 'Khung chương mẫu để kiểm thử luồng Quiz & Flashcard.'
FROM public.books bk
WHERE bk.slug = 'sql-cookbook'
ON CONFLICT (book_id, slug) DO NOTHING;

-- Sample Questions (1 single_choice + 1 multi_select) & 2 Flashcards for Chapter 1
DO $$
DECLARE
    v_ch_id UUID;
BEGIN
    SELECT id INTO v_ch_id FROM public.chapters WHERE slug = 'ch-01-retrieving-records' LIMIT 1;
    IF v_ch_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.questions WHERE chapter_id = v_ch_id) THEN
        INSERT INTO public.questions (chapter_id, question_type, prompt, options, correct_option_ids, explanation, order_index) VALUES
        (
            v_ch_id,
            'single_choice',
            'Trong SQL, mệnh đề nào dùng để lọc các dòng thỏa mãn điều kiện trước khi nhóm (GROUP BY)?',
            '[{"id":"a","text":"HAVING"},{"id":"b","text":"WHERE"},{"id":"c","text":"ORDER BY"},{"id":"d","text":"DISTINCT"}]'::jsonb,
            ARRAY['b'],
            'WHERE lọc dữ liệu ở mức từng dòng trước khi GROUP BY thực hiện gom nhóm; HAVING dùng để lọc sau khi đã gom nhóm.',
            1
        ),
        (
            v_ch_id,
            'multi_select',
            'Những mệnh đề nào có thể xuất hiện trong một câu lệnh SELECT chuẩn để sắp xếp và giới hạn kết quả?',
            '[{"id":"a","text":"ORDER BY"},{"id":"b","text":"LIMIT"},{"id":"c","text":"INSERT INTO"},{"id":"d","text":"OFFSET"}]'::jsonb,
            ARRAY['a','b','d'],
            'ORDER BY dùng để sắp xếp, còn LIMIT và OFFSET dùng để phân trang/giới hạn số dòng trả về.',
            2
        );
    END IF;

    IF v_ch_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.flashcards WHERE chapter_id = v_ch_id) THEN
        INSERT INTO public.flashcards (chapter_id, front_text, back_text, hint, order_index) VALUES
        (
            v_ch_id,
            'COALESCE(col, default_val)',
            'Trả về giá trị không NULL đầu tiên trong danh sách tham số — thường dùng để thay thế NULL bằng giá trị mặc định.',
            'Xử lý giá trị NULL',
            1
        ),
        (
            v_ch_id,
            'WHERE vs. HAVING',
            'WHERE lọc từng dòng trước khi GROUP BY; HAVING lọc các nhóm sau khi GROUP BY.',
            'Thứ tự thực thi SQL',
            2
        );
    END IF;
END $$;
