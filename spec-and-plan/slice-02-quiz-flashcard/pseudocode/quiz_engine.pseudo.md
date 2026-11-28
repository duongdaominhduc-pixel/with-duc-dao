# Mã giả: Quiz & Flashcard State Engine (`QuizView.vue` & `FlashcardView.vue`)

## 1. Vòng đời Quiz (`QuizView.vue`)
- **Trạng thái:**
  - `allQuestions`: toàn bộ câu hỏi của chương
  - `activeQuestions`: danh sách câu hỏi đang làm (mặc định = `allQuestions`; nếu bấm "Làm lại các câu sai" = chỉ các câu sai)
  - `isRetryWrongMode`: `boolean` (cờ phân biệt lượt làm đủ chương với lượt ôn lại câu sai)
  - `currentIndex`, `selectedIds`, `isChecked`, `lastIsCorrect`, `score`, `wrongQuestionIds`, `isFinished`, `startedAt`
- **Luồng thao tác:**
  1. **Chọn đáp án (`toggleOption(optionId)`):**
     - Nếu `isChecked === true` → bỏ qua (`VAL-F02`: đã khóa lựa chọn).
     - Nếu `question_type === 'single_choice'` → gán `selectedIds = [optionId]`.
     - Nếu `question_type === 'multi_select'` → thêm hoặc bỏ `optionId` khỏi `selectedIds`.
  2. **Kiểm tra (`handleMainAction()` khi `!isChecked`):**
     - Nếu `selectedIds.length === 0` → bỏ qua (`VAL-F01`).
     - Gọi `evaluateAnswer(currentQuestion, selectedIds)` → cập nhật `lastIsCorrect`.
     - Nếu đúng → `score += 1`; nếu sai → thêm `currentQuestion.id` vào `wrongQuestionIds`.
     - Đặt `isChecked = true` để khóa lựa chọn và hiện hộp `explanation`.
  3. **Câu tiếp theo / Hoàn thành (`handleMainAction()` khi `isChecked`):**
     - Nếu `currentIndex + 1 < activeQuestions.length`: tăng `currentIndex`, reset `selectedIds = []`, `isChecked = false`.
     - Ngược lại: đặt `isFinished = true`. Nếu `!isRetryWrongMode`, tính `durationSeconds` và gọi `submitChapterAttempt(chapterId, score, allQuestions.length, durationSeconds)` để lưu lên Supabase.
  4. **Làm lại câu sai (`retryWrongQuestions()`):**
     - Lọc `activeQuestions` theo `wrongQuestionIds`, đặt `isRetryWrongMode = true`, reset `currentIndex = 0`, `score = 0`, `wrongQuestionIds = []`, `selectedIds = []`, `isChecked = false`, `isFinished = false`.

## 2. Vòng đời Flashcard (`FlashcardView.vue`)
- **Trạng thái:** `flashcards`, `currentIndex`, `isFlipped`, `masteredIds` (Set/Array), `isCompleted`, `isSaving`.
- **Luồng thao tác:**
  1. **Lật thẻ (`flipCard()`):** Đảo `isFlipped = !isFlipped` (kích hoạt bằng click hoặc phím `Space`).
  2. **Đánh dấu ("Cần ôn lại" / "Đã nhớ ✓"):**
     - Nếu chọn **Đã nhớ ✓**: thêm `currentCard.id` vào `masteredIds` (nếu chưa có) và gọi `saveFlashcardMastery(chapterId, masteredIds)` để đồng bộ Supabase ngay.
     - Nếu chọn **Cần ôn lại**: bỏ `currentCard.id` khỏi `masteredIds` (nếu có) và gọi `saveFlashcardMastery` nếu danh sách thay đổi.
     - Chuyển sang thẻ tiếp theo (`currentIndex + 1`), đặt lại `isFlipped = false`; nếu hết thẻ → đặt `isCompleted = true`.
