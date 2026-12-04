-- Add public book metadata and an atomic, service-role-only content importer.
ALTER TABLE public.books
    ADD COLUMN IF NOT EXISTS cover TEXT,
    ADD COLUMN IF NOT EXISTS official_url TEXT;

GRANT SELECT ON public.domains, public.books, public.chapters, public.questions, public.flashcards
    TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.import_book_content(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
    v_book JSONB := p_payload -> 'book';
    v_chapter JSONB;
    v_question_ids UUID[];
    v_flashcard_ids UUID[];
    v_domain_id UUID;
    v_chapter_id UUID;
    v_chapter_count INT := 0;
    v_question_count INT := 0;
    v_flashcard_count INT := 0;
BEGIN
    IF v_book IS NULL OR COALESCE(jsonb_typeof(p_payload -> 'chapters') <> 'array', TRUE) THEN
        RAISE EXCEPTION 'Payload must include a book and a chapters array.';
    END IF;

    SELECT id INTO v_domain_id
    FROM public.domains
    WHERE id = (v_book ->> 'domain_id')::UUID
      AND slug = v_book ->> 'domain_slug';
    IF v_domain_id IS NULL THEN
        RAISE EXCEPTION 'The specified domain does not exist or its ID/slug does not match.';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.books
        WHERE id = (v_book ->> 'id')::UUID
          AND (domain_id <> v_domain_id OR slug <> v_book ->> 'slug')
    ) OR EXISTS (
        SELECT 1 FROM public.books
        WHERE domain_id = v_domain_id
          AND slug = v_book ->> 'slug'
          AND id <> (v_book ->> 'id')::UUID
    ) THEN
        RAISE EXCEPTION 'Book ID/slug conflicts with an existing book.';
    END IF;

    INSERT INTO public.books (
        id, domain_id, slug, title, author, description, cover, cover_style, official_url, order_index
    )
    VALUES (
        (v_book ->> 'id')::UUID,
        v_domain_id,
        v_book ->> 'slug',
        v_book ->> 'title',
        COALESCE(v_book ->> 'author', ''),
        COALESCE(v_book ->> 'description', ''),
        v_book ->> 'cover',
        COALESCE(v_book ->> 'cover_style', 'editorial-slate'),
        v_book ->> 'official_url',
        (v_book ->> 'order_index')::INT
    )
    ON CONFLICT (id) DO UPDATE SET
        domain_id = EXCLUDED.domain_id,
        slug = EXCLUDED.slug,
        title = EXCLUDED.title,
        author = EXCLUDED.author,
        description = EXCLUDED.description,
        cover = EXCLUDED.cover,
        cover_style = EXCLUDED.cover_style,
        official_url = EXCLUDED.official_url,
        order_index = EXCLUDED.order_index;

    FOR v_chapter IN SELECT value FROM jsonb_array_elements(p_payload -> 'chapters')
    LOOP
        v_chapter_id := (v_chapter ->> 'id')::UUID;

        IF EXISTS (
            SELECT 1 FROM public.chapters
            WHERE id = v_chapter_id AND book_id <> (v_book ->> 'id')::UUID
        ) THEN
            RAISE EXCEPTION 'Chapter ID % already belongs to a different book.', v_chapter_id;
        END IF;
        IF EXISTS (
            SELECT 1 FROM public.chapters
            WHERE book_id = (v_book ->> 'id')::UUID
              AND (slug = v_chapter ->> 'slug' OR chapter_number = (v_chapter ->> 'chapter_number')::INT)
              AND id <> v_chapter_id
        ) THEN
            RAISE EXCEPTION 'Chapter slug/number conflicts within book %.', v_book ->> 'slug';
        END IF;

        INSERT INTO public.chapters (id, book_id, chapter_number, slug, title, summary)
        VALUES (
            v_chapter_id,
            (v_book ->> 'id')::UUID,
            (v_chapter ->> 'chapter_number')::INT,
            v_chapter ->> 'slug',
            v_chapter ->> 'title',
            COALESCE(v_chapter ->> 'summary', '')
        )
        ON CONFLICT (id) DO UPDATE SET
            book_id = EXCLUDED.book_id,
            chapter_number = EXCLUDED.chapter_number,
            slug = EXCLUDED.slug,
            title = EXCLUDED.title,
            summary = EXCLUDED.summary;
        v_chapter_count := v_chapter_count + 1;

        SELECT COALESCE(array_agg((item ->> 'id')::UUID), ARRAY[]::UUID[])
        INTO v_question_ids
        FROM jsonb_array_elements(COALESCE(v_chapter -> 'questions', '[]'::JSONB)) AS items(item);
        IF EXISTS (
            SELECT 1 FROM public.questions
            WHERE id = ANY(v_question_ids) AND chapter_id <> v_chapter_id
        ) THEN
            RAISE EXCEPTION 'A question ID in chapter % already belongs to a different chapter.', v_chapter_id;
        END IF;

        INSERT INTO public.questions (
            id, chapter_id, question_type, prompt, options, correct_option_ids, explanation, order_index
        )
        SELECT
            q.id,
            v_chapter_id,
            q.question_type::public.question_kind,
            q.prompt,
            q.options,
            ARRAY(SELECT jsonb_array_elements_text(q.correct_option_ids)),
            COALESCE(q.explanation, ''),
            q.order_index
        FROM jsonb_to_recordset(COALESCE(v_chapter -> 'questions', '[]'::JSONB)) AS q(
            id UUID,
            question_type TEXT,
            prompt TEXT,
            options JSONB,
            correct_option_ids JSONB,
            explanation TEXT,
            order_index INT
        )
        ON CONFLICT (id) DO UPDATE SET
            chapter_id = EXCLUDED.chapter_id,
            question_type = EXCLUDED.question_type,
            prompt = EXCLUDED.prompt,
            options = EXCLUDED.options,
            correct_option_ids = EXCLUDED.correct_option_ids,
            explanation = EXCLUDED.explanation,
            order_index = EXCLUDED.order_index;
        v_question_count := v_question_count + COALESCE(jsonb_array_length(v_chapter -> 'questions'), 0);

        SELECT COALESCE(array_agg((item ->> 'id')::UUID), ARRAY[]::UUID[])
        INTO v_flashcard_ids
        FROM jsonb_array_elements(COALESCE(v_chapter -> 'flashcards', '[]'::JSONB)) AS items(item);
        IF EXISTS (
            SELECT 1 FROM public.flashcards
            WHERE id = ANY(v_flashcard_ids) AND chapter_id <> v_chapter_id
        ) THEN
            RAISE EXCEPTION 'A flashcard ID in chapter % already belongs to a different chapter.', v_chapter_id;
        END IF;

        INSERT INTO public.flashcards (id, chapter_id, front_text, back_text, hint, order_index)
        SELECT
            f.id,
            v_chapter_id,
            f.front_text,
            f.back_text,
            COALESCE(f.hint, ''),
            f.order_index
        FROM jsonb_to_recordset(COALESCE(v_chapter -> 'flashcards', '[]'::JSONB)) AS f(
            id UUID,
            front_text TEXT,
            back_text TEXT,
            hint TEXT,
            order_index INT
        )
        ON CONFLICT (id) DO UPDATE SET
            chapter_id = EXCLUDED.chapter_id,
            front_text = EXCLUDED.front_text,
            back_text = EXCLUDED.back_text,
            hint = EXCLUDED.hint,
            order_index = EXCLUDED.order_index;
        v_flashcard_count := v_flashcard_count + COALESCE(jsonb_array_length(v_chapter -> 'flashcards'), 0);
    END LOOP;

    RETURN jsonb_build_object(
        'book_id', v_book ->> 'id',
        'chapters', v_chapter_count,
        'questions', v_question_count,
        'flashcards', v_flashcard_count
    );
END;
$$;

REVOKE ALL ON FUNCTION public.import_book_content(JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.import_book_content(JSONB) TO service_role;
