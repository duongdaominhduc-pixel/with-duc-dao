# 04 — Software Requirements Specification (SRD)

> **Dự án:** WithĐứcĐào — Study & Chapter Quiz Hub  
> **Tech Stack:** Vue 3 (Composition API, `<script setup>`) + Vite + Tailwind CSS + Supabase (Auth & PostgreSQL) + GitHub Pages

---

## 1. Functional Requirements (FR)

### Phân hệ 1: Danh mục & Xác thực (Slice 01)
- **FR-01:** Hiển thị trang chủ **WithĐứcĐào** với danh sách các Lĩnh vực (`domains`) ưu tiên (ví dụ: SQL, Statistics, Product Sense, Power BI — khung sẵn sàng mở rộng cho 9 lĩnh vực).
- **FR-02:** Khi chọn một Lĩnh vực, hiển thị danh sách Sách (`books`) thuộc lĩnh vực đó kèm tác giả, mô tả ngắn, số chương và % hoàn thành.
- **FR-03:** Khi chọn một Sách, hiển thị danh sách Chương (`chapters`) theo thứ tự `chapter_order`, trạng thái đã hoàn thành và điểm cao nhất (`best_score`).
- **FR-04 (Auth-First & Invite Code 4 số):** Trang mặc định khi chưa đăng nhập là màn hình Đăng nhập (`/auth`). Tab "Tạo tài khoản" gồm 2 bước: (1) Nhập 4 ô số mã mời để xác thực qua RPC `verify_invite_code` và lấy `friend_group`; (2) Nhập Tên hiển thị, Email, Mật khẩu để đăng ký Supabase Auth.
- **FR-04b (Preload ngầm tại màn hình Auth):** Ngay khi người dùng ở trang Đăng nhập, trình duyệt tự động tải & giải mã ngầm (`decode()`) các asset hình ảnh của trang Home (Chibi, mây, bìa sách) để khi vào Home không bị khựng/lag.

### Phân hệ 2: Quiz & Flashcard theo Chương (Slice 02)
- **FR-05 (Quiz Mode):** Làm bài trắc nghiệm theo từng câu trong chương, hỗ trợ `single_choice` (radio) và `multi_select` (checkbox), thanh tiến trình câu hỏi (`1/N`), nút Kiểm tra và Tiếp theo.
- **FR-06 (Instant Feedback):** Sau khi bấm Kiểm tra, tô màu rõ ràng đáp án đúng/sai và hiển thị hộp giải thích (`explanation`).
- **FR-07 (Retry Wrong Answers):** Màn hình tổng kết hiển thị điểm số, tỷ lệ %, thời gian làm bài và nút **"Làm lại câu sai"** (nếu có câu sai).
- **FR-08 (Flashcard Mode):** Chuyển đổi mượt sang chế độ Flashcard của chương; hỗ trợ click/phím `Space` để lật thẻ, đánh dấu "Đã nhớ" / "Ôn lại" và lọc thẻ chưa nhớ.
- **FR-09 (Cloud Sync):** Lưu `quiz_attempts` và cập nhật `user_chapter_progress` lên Supabase ngay khi hoàn thành chương (nếu đã đăng nhập).

### Phân hệ 3: Học cùng Bạn bè & Deploy (Slice 03)
- **FR-10 (Study Together Leaderboard):** Tại trang chi tiết Sách hoặc Chương, xem được danh sách bạn bè đã học và điểm/tiến độ của họ qua RPC/View an toàn.
- **FR-11 (GitHub Pages CI/CD):** Workflow GitHub Actions tự động build và deploy bản static lên GitHub Pages khi push lên nhánh `main` (xử lý đúng `base` path và SPA routing fallback).

---

## 2. Non-Functional Requirements (5 Trụ cột NFR)

1. **Performance (Hiệu năng):**
   - Thời gian tải trang đầu (FCP) < 1.5s trên mạng 4G thông qua Vite code-splitting và tối ưu bundle Vue 3.
   - Chuyển câu hỏi / lật Flashcard phản hồi tức thì (< 50ms trên client).
2. **Security (Bảo mật):**
   - Bật **100% Row Level Security (RLS)** trên mọi bảng Supabase.
   - Chỉ sử dụng `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` (public anon key) ở frontend; tuyệt đối không chứa `service_role` key trong repo.
3. **Usability & Aesthetics (Trải nghiệm & Thẩm mỹ theo `taste-skill`):**
   - Giao diện hiện đại, phong cách editorial/studio học thuật tinh gọn, khoảng trắng thoáng, độ tương phản chữ đạt chuẩn WCAG AA.
   - Hỗ trợ bàn phím đầy đủ trong Quiz/Flashcard (`1-4` chọn đáp án, `Enter` kiểm tra/tiếp tục, `Space` lật thẻ) và đầy đủ `aria-label` cho Accessibility Tree.
   - Responsive hoàn chỉnh tại `1440px`, `1024px`, `768px`, `390px`.
4. **Maintainability (Khả năng bảo trì):**
   - Tách rõ tầng `services/` (giao tiếp Supabase & logic chấm điểm), `composables/` (quản lý state phiên học), `components/` (UI thuần).
   - Nội dung sách/quiz tách thành cấu trúc JSON/SQL rõ ràng để dễ thêm mới từ repo.
5. **Reliability (Độ tin cậy):**
   - Xử lý graceful fallback khi mất mạng hoặc chưa cấu hình Supabase env (hiển thị trạng thái rõ ràng, không trắng trang).
