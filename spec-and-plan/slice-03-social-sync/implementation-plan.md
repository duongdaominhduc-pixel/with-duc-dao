# Implementation Plan — Slice 03 (`slice-03-social-sync`)

## 1. Mục tiêu Slice 03
- **Bảng tiến độ Học cùng Bạn bè (`US-07`, `UC-05`, `RULE-06`):** Gọi Supabase RPC `get_chapter_leaderboard(p_chapter_id)` (SECURITY DEFINER, chỉ trả về `display_name`, `avatar_color`, `best_score`, `total_questions`, `attempts_count`, `last_studied_at` — không lộ email). Hiển thị empty state khi chưa có lượt làm.
- **Tích hợp vào luồng học:** Thay thế placeholder trong `FlashcardView.vue` bằng `<FriendsBoard />` và hiển thị `<FriendsBoard />` ngay trên màn hình tổng kết của `QuizView.vue` (tự động refresh sau khi `submitChapterAttempt` hoàn tất).
- **CI/CD GitHub Pages (`US-08`):** Tạo `.github/workflows/deploy.yml` tự động `npm ci && npm run build` và deploy `dist/` lên GitHub Pages mỗi khi push lên `main`.

## 2. Files sẽ tạo mới / cập nhật
- `src/services/socialService.ts` *(Tạo mới)* — `getChapterLeaderboard(chapterId)` + helper `formatRelativeStudyDate(isoDate)`.
- `src/components/FriendsBoard.vue` *(Tạo mới)* — Port 1-1 `#friends-board` từ `ui design/flashcard-social.html`.
- `src/views/FlashcardView.vue` *(Cập nhật)* — Gắn `<FriendsBoard />`.
- `src/views/QuizView.vue` *(Cập nhật)* — Gắn `<FriendsBoard />` tại `#summary-stage` với `refreshKey` tăng sau khi sync điểm xong.
- `.github/workflows/deploy.yml` *(Tạo mới)* — Workflow build & deploy GitHub Pages.
