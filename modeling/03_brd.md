# 03 — Business Requirements Document (BRD)

> **Dự án:** WithĐứcĐào — Study & Chapter Quiz Hub  
> **Phiên bản:** 1.0 (MVP)  
> **Cập nhật:** 2026-11-28

---

## 1. Business Objectives (BO)

- **BO-01:** Xây dựng không gian ôn tập kiến thức có cấu trúc 3 tầng rõ ràng (`Lĩnh vực → Sách → Chương`) giúp Đức Đào và bạn bè hệ thống hóa việc học từ sách chuyên ngành.
- **BO-02:** Hỗ trợ luyện tập chủ động qua 3 hình thức trong từng chương: Trắc nghiệm 1 đáp án, Trắc nghiệm nhiều đáp án và Flashcard lật thẻ.
- **BO-03:** Đồng bộ tiến độ và kết quả học tập đa thiết bị qua Supabase, cho phép bạn bè truy cập link GitHub Pages để học cùng và theo dõi tiến độ lẫn nhau.
- **BO-04:** Đảm bảo thẩm mỹ hiện đại, có gu (theo nguyên tắc `taste-skill`: anti-slop, typography sắc nét, micro-interactions tinh tế, giao diện tập trung không rối mắt).

---

## 2. Scope & Out-of-Scope

### Trong phạm vi (In-Scope — MVP)
1. **Trang chủ & Khám phá (`Catalog`):** Hiển thị danh sách Lĩnh vực → Sách → Chương kèm thanh tiến độ hoàn thành của người dùng hiện tại.
2. **Xác thực người dùng bắt buộc (`Supabase Auth + Invite Code 4 số`):** Bắt buộc đăng nhập mới được truy cập trang chủ & học tập. Khi đăng ký mới, người dùng phải nhập đúng **mã mời 4 chữ số** (mỗi mã gắn với một nhóm/category bạn bè) rồi mới mở form tạo tài khoản.
3. **Chế độ Quiz theo Chương:**
   - Câu hỏi 1 đáp án đúng (`single_choice`) và nhiều đáp án đúng (`multi_select`).
   - Hiển thị giải thích chi tiết (`explanation`) ngay sau khi xác nhận đáp án.
   - Tổng kết điểm số cuối chương và nút **"Làm lại các câu sai"**.
4. **Chế độ Flashcard theo Chương:** Lật thẻ mặt trước (Câu hỏi / Khái niệm) ↔ mặt sau (Đáp án / Giải thích), đánh dấu "Đã nhớ" / "Cần ôn lại".
5. **Học cùng bạn bè (`Study Together`):** Xem bảng tiến độ / điểm cao theo Sách hoặc Chương của những người dùng đã hoàn thành.
6. **Cập nhật nội dung qua Repo:** Dữ liệu Lĩnh vực / Sách / Chương / Câu hỏi được quản lý dưới dạng file JSON/SQL seed trong repo và đồng bộ lên Supabase.
7. **Deploy tĩnh:** Build Vue 3 + Vite và deploy tự động lên GitHub Pages.

### Ngoài phạm vi (Out-of-Scope — CẤM tự thêm)
- **KHÔNG** xây dựng trang Admin / CMS / Upload PDF / Form thêm-sửa-xóa câu hỏi trực tiếp trên web.
- **KHÔNG** tích hợp AI tự sinh câu hỏi realtime trên trình duyệt (tránh lộ API key trên GitHub Pages).
- **KHÔNG** xây dựng chat realtime, bình luận diễn đàn, hay hệ thống thanh toán/gói trả phí.
- **KHÔNG** làm ứng dụng mobile native (chỉ làm Responsive Web trên Desktop & Mobile).

---

## 3. Business Rules (BR & RULE)

- **RULE-01 (Cấu trúc 3 tầng bắt buộc):** Mọi câu hỏi và flashcard bắt buộc phải thuộc về một `Chapter`, mỗi `Chapter` thuộc một `Book`, mỗi `Book` thuộc một `Domain` (Lĩnh vực).
- **RULE-02 (Bắt buộc Đăng nhập & Mã mời 4 số theo Nhóm bạn bè):** Người dùng chưa đăng nhập bị chuyển hướng về màn hình Đăng nhập (`/auth`), không có chế độ Khách. Khi đăng ký, bắt buộc vượt qua bước xác thực **mã code gồm 4 chữ số** (`verify_invite_code`); mỗi mã ánh xạ tới một `friend_group` (category bạn bè) và được lưu vào hồ sơ (`profiles.friend_group`).
- **RULE-03 (Chấm điểm Multiple Select):** Với câu hỏi nhiều đáp án đúng (`multi_select`), người dùng chỉ được tính điểm đúng khi chọn **đúng toàn bộ** tập đáp án chuẩn (không thừa, không thiếu).
- **RULE-04 (Phản hồi tức thì):** Sau khi người dùng bấm "Kiểm tra" cho một câu hỏi, đáp án đúng/sai và phần `explanation` phải hiển thị ngay trước khi chuyển sang câu tiếp theo; không cho sửa lại đáp án của câu đã chốt trong cùng lượt làm.
- **RULE-05 (Làm lại câu sai):** Khi hoàn thành lượt Quiz có ít nhất 1 câu sai, hệ thống phải cung cấp chế độ tạo lượt ôn tập chỉ gồm các câu đã trả lời sai ở lượt vừa rồi.
- **RULE-06 (Bảo mật dữ liệu người dùng - RLS):** Người dùng chỉ được phép ghi/cập nhật `user_chapter_progress` và `quiz_attempts` của chính mình (`auth.uid() = user_id`). Dữ liệu bảng xếp hạng bạn bè chỉ hiển thị tên hiển thị (`display_name`) và điểm/tiến độ, tuyệt đối không lộ email hay thông tin nhạy cảm.
- **RULE-07 (Chuẩn nội dung cập nhật từ Repo):** Toàn bộ nội dung học tập (Domain, Book, Chapter, Question, Flashcard) được nạp thông qua script/SQL seed idempotent từ repo, không sửa đổi trực tiếp cấu trúc bảng từ phía client.
