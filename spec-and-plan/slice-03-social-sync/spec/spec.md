# Slice 03 Spec — Học cùng Bạn bè & Deploy GitHub Pages

## 1. User Stories
- **US-07:** Là bạn của Đức Đào, tôi muốn mở link GitHub Pages, tạo tài khoản nhanh và xem bảng tiến độ/điểm cao của mọi người trong từng Sách hoặc Chương để có động lực học cùng.
- **US-08:** Là chủ dự án, tôi muốn mỗi lần push code hoặc cập nhật câu hỏi lên nhánh `main` thì GitHub Actions tự động build và deploy lên GitHub Pages.

## 2. Use Cases & Ngoại lệ
- **UC-05: Xem bảng tiến độ bạn bè (`RULE-06`)**
  - *Luồng chính:* Tại trang Sách hoặc Chương, mở tab/bảng "Học cùng bạn bè" → Gọi RPC `get_chapter_leaderboard` / `get_book_progress_board` → Hiển thị `display_name`, % hoàn thành hoặc `best_score`, `last_studied_at`.
  - *Ngoại lệ:* Chưa có ai làm chương này → Hiển thị *"Chưa có lượt hoàn thành nào — hãy là người đầu tiên!"*.
