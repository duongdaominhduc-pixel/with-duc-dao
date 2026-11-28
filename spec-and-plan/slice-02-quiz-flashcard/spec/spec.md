# Slice 02 Spec — Quiz & Flashcard theo Chương

## 1. User Stories
- **US-04:** Là người học, tôi muốn làm Quiz từng chương với cả câu hỏi 1 đáp án (`single_choice`) và nhiều đáp án (`multi_select`), xem giải thích ngay sau mỗi câu để hiểu sâu bản chất.
- **US-05:** Là người học, sau khi hoàn thành chương nếu có câu làm sai, tôi muốn bấm **"Làm lại các câu sai"** để ôn tập trung ngay phần mình chưa vững.
- **US-06:** Là người học, tôi muốn chuyển sang chế độ **Flashcard** trong cùng chương đó để lật thẻ ghi nhớ khái niệm nhanh và đánh dấu thẻ đã thuộc.

## 2. Use Cases & Ngoại lệ
- **UC-03: Làm Quiz Chương (`RULE-03`, `RULE-04`, `RULE-05`)**
  - *Luồng chính:* Nạp `questions` của Chapter → Chọn đáp án → Bấm "Kiểm tra" → Khóa lựa chọn (`VAL-F02`), tô màu đúng/sai, hiện `explanation` → Sang câu tiếp theo → Tổng kết điểm → Nếu đã đăng nhập, gọi RPC `submit_chapter_attempt` lưu `quiz_attempts` và cập nhật `user_chapter_progress`.
  - *Ngoại lệ:*
    - Chưa chọn đáp án (`VAL-F01`) → Nút "Kiểm tra" disabled.
    - Chưa đăng nhập (`VAL-F04`) → Route Guard tự động điều hướng về `/auth` trước khi vào Quiz/Flashcard.
- **UC-04: Ôn tập Flashcard**
  - *Luồng chính:* Nạp `flashcards` của Chapter → Bấm thẻ / `Space` để lật mặt sau → Chọn "Đã nhớ" hoặc "Cần ôn lại" → Nếu đã đăng nhập, lưu `mastered_flashcard_ids` vào `user_chapter_progress`.
