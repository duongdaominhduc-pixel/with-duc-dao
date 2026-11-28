# Mã giả: Study Service (`src/services/studyService.ts`)

## 1. Hàm `getChapterContext(chapterId)`
- **Đầu vào:** `chapterId` (UUID chương)
- **Đầu ra:** `ChapterContext | null` gồm `{ id, chapter_number, slug, title, summary, book: { id, slug, title, domain: { slug, title } } }`
- **Các bước:**
  1. Truy vấn bảng `chapters` lọc theo `id = chapterId`, join `books(id, slug, title, domains(slug, title))` với `.maybeSingle()`.
  2. Nếu có lỗi hoặc không tìm thấy → trả về `null`.
  3. Chuẩn hóa object trả về `ChapterContext`.

## 2. Hàm `getQuestionsByChapter(chapterId)`
- **Đầu vào:** `chapterId` (UUID chương)
- **Đầu ra:** Danh sách `QuestionItem[]` sắp xếp tăng dần theo `order_index`
- **Các bước:**
  1. Truy vấn bảng `questions` (`id, question_type, prompt, options, correct_option_ids, explanation, order_index`) lọc `chapter_id = chapterId`, sắp xếp `order_index ASC`.
  2. Nếu lỗi hoặc rỗng → trả về `[]`.
  3. Trả về danh sách câu hỏi đã chuẩn hóa.

## 3. Hàm `evaluateAnswer(question, selectedIds)`
- **Đầu vào:** `question: QuestionItem`, `selectedIds: string[]`
- **Đầu ra:** `boolean` (`true` nếu chọn chính xác tuyệt đối tập đáp án đúng)
- **Các bước:**
  1. Tạo tập `expectedSet` từ `question.correct_option_ids` và tập `actualSet` từ `selectedIds`.
  2. Nếu `actualSet.size !== expectedSet.size` → trả về `false`.
  3. Duyệt từng `id` trong `expectedSet`: nếu `!actualSet.has(id)` → trả về `false`.
  4. Trả về `true`.

## 4. Hàm `submitChapterAttempt(chapterId, score, totalQuestions, durationSeconds)`
- **Đầu vào:** `chapterId`, `score`, `totalQuestions`, `durationSeconds`
- **Đầu ra:** `{ ok: boolean, errorMessage?: string }`
- **Các bước:**
  1. Gọi Supabase RPC `submit_chapter_attempt` với `{ p_chapter_id: chapterId, p_score: score, p_total_questions: totalQuestions, p_duration_seconds: durationSeconds }`.
  2. Nếu có lỗi → trả về `{ ok: false, errorMessage: error.message }`.
  3. Trả về `{ ok: true }`.

## 5. Hàm `getFlashcardsByChapter(chapterId, userId)`
- **Đầu vào:** `chapterId`, `userId`
- **Đầu ra:** `{ flashcards: FlashcardItem[], masteredIds: string[] }`
- **Các bước:**
  1. Gọi song song:
     - Truy vấn bảng `flashcards` lọc `chapter_id = chapterId`, sắp xếp `order_index ASC`.
     - Truy vấn bảng `user_chapter_progress` lọc `user_id = userId` và `chapter_id = chapterId` lấy `mastered_flashcard_ids` (`.maybeSingle()`).
  2. Trả về `{ flashcards: data || [], masteredIds: progress?.mastered_flashcard_ids || [] }`.

## 6. Hàm `saveFlashcardMastery(chapterId, masteredIds)`
- **Đầu vào:** `chapterId`, `masteredIds: string[]`
- **Đầu ra:** `{ ok: boolean, errorMessage?: string }`
- **Các bước:**
  1. Loại bỏ phần tử trùng trong `masteredIds`.
  2. Gọi Supabase RPC `save_flashcard_mastery` với `{ p_chapter_id: chapterId, p_mastered_ids: uniqueIds }`.
  3. Nếu có lỗi → trả về `{ ok: false, errorMessage: error.message }`.
  4. Trả về `{ ok: true }`.
