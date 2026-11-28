# Implementation Plan — Slice 02 (`slice-02-quiz-flashcard`)

## 1. Mục tiêu Slice 02
Hiện thực hóa trọn vẹn luồng học tập cốt lõi theo từng chương:
- **Quiz Mode (`/quiz/:chapterId`):** Hỗ trợ `single_choice` & `multi_select`, khóa nút "Kiểm tra" khi chưa chọn đáp án (`VAL-F01`), khóa lựa chọn sau khi chấm (`VAL-F02`), hiển thị giải thích tức thì, màn hình tổng kết điểm, **"Làm lại các câu sai"** (`US-05`), và đồng bộ Supabase qua RPC `submit_chapter_attempt`.
- **Flashcard Mode (`/flashcards/:chapterId`):** Lật thẻ 3D bằng click hoặc phím `Space`, đánh dấu **"Cần ôn lại"** / **"Đã nhớ ✓"**, hiển thị tiến độ ghi nhớ trong chương, và đồng bộ `mastered_flashcard_ids` lên Supabase qua RPC `save_flashcard_mastery`.
- **Mở khóa điều hướng từ Book Detail:** Thay thế 2 nút disabled `(Slice 02)` trong `BookDetailView.vue` bằng `<RouterLink>` tới `/quiz/:chapterId` và `/flashcards/:chapterId`.

## 2. Files sẽ tạo mới / cập nhật
- `src/services/studyService.ts` *(Tạo mới)* — Tầng dữ liệu Quiz & Flashcards:
  - `getChapterContext(chapterId)`: nạp thông tin `chapter`, `book`, `domain` phục vụ header & nút quay lại.
  - `getQuestionsByChapter(chapterId)`: nạp danh sách `questions` theo `order_index`.
  - `evaluateAnswer(question, selectedIds)`: hàm thuần (pure function) chấm `single_choice` & `multi_select` chính xác theo tập `correct_option_ids`.
  - `submitChapterAttempt(chapterId, score, totalQuestions, durationSeconds)`: gọi Supabase RPC `submit_chapter_attempt`.
  - `getFlashcardsByChapter(chapterId, userId)`: nạp `flashcards` + `mastered_flashcard_ids` hiện tại từ `user_chapter_progress`.
  - `saveFlashcardMastery(chapterId, masteredIds)`: gọi Supabase RPC `save_flashcard_mastery`.
- `src/views/QuizView.vue` *(Tạo mới)* — Port 1-1 từ `ui design/quiz-mode.html`:
  - Header dusty blue `#4E6E96 → #5C7FA8` + thanh tiến độ `01 / N`, `ParallaxSky`, thẻ câu hỏi & `.option-card` (`is-selected`, `is-correct`, `is-wrong`), hộp giải thích `explanation`, màn hình tổng kết + nút **"Làm lại các câu sai"** (chỉ sync RPC `submit_chapter_attempt` khi hoàn thành lượt làm đủ toàn bộ chương để không ghi đè `total_questions`).
- `src/views/FlashcardView.vue` *(Tạo mới)* — Port 1-1 phần Flashcard từ `ui design/flashcard-social.html`:
  - Header dusty blue + bộ đếm `01 / N`, thẻ lật 3D (`perspective: 1200px`, `rotateY(180deg)`, click + phím `Space`), badge trạng thái "Đã nhớ", nút **"Cần ôn lại"** & **"Đã nhớ ✓"**, màn hình hoàn thành deck + gọi RPC `save_flashcard_mastery`.
- `src/views/BookDetailView.vue` *(Cập nhật)* — Mở khóa 2 nút `Flashcard` và `Làm Quiz` trỏ tới `/flashcards/:chapterId` và `/quiz/:chapterId` (disable nếu chương chưa có câu hỏi/thẻ).
- `src/router/index.ts` *(Cập nhật)* — Đăng ký 2 route `requiresAuth: true`: `/quiz/:chapterId` và `/flashcards/:chapterId`.

## 3. Kế hoạch kiểm thử (Verification)
1. `npm run build` (`vue-tsc -b && vite build`) exit code `0`.
2. Playwright E2E trên `http://localhost:5173` với tài khoản test Supabase:
   - Mở `SQL Cookbook` (`/book/sql-cookbook`) → bấm **Làm Quiz** vào Chương 1 (`/quiz/:chapterId`).
   - Kiểm tra `VAL-F01` (nút `Kiểm tra` disabled khi chưa chọn), làm câu 1 (`single_choice`) & câu 2 (`multi_select`), kiểm tra giải thích hiện ra và lựa chọn bị khóa (`VAL-F02`).
   - Kiểm tra màn hình tổng kết, nút **Làm lại các câu sai** (nếu cố tình chọn sai 1 câu), và kiểm tra `Best: ...` cập nhật trên `BookDetailView` sau khi sync Supabase.
   - Mở **Flashcard** (`/flashcards/:chapterId`), lật thẻ bằng click / `Space`, bấm **Đã nhớ ✓**, kiểm tra `0` console errors.
