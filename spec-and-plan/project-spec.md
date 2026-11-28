# Project Spec — WithĐứcĐào

> **Tên dự án:** WithĐứcĐào  
> **Mục tiêu:** Website ôn tập kiến thức cá nhân & cùng bạn bè theo cấu trúc 3 tầng `Lĩnh vực → Sách → Quiz/Flashcard từng Chương`.  
> **Tech Stack:** Vue 3 (Composition API, `<script setup>`) + Vite + Tailwind CSS + Supabase (Auth + PostgreSQL) + GitHub Pages.  
> **Định hướng UI:** Hiện đại, nghệ thuật tinh gọn theo `taste-skill` (anti-slop, editorial typography, không nhồi widget, micro-interactions mượt).

---

## 1. Kiến trúc & Quy tắc Cốt lõi (`RULE`)

- **RULE-01:** Mọi nội dung học tuân thủ cây 3 tầng `Domain → Book → Chapter → (Question / Flashcard)`.
- **RULE-02:** Bắt buộc Đăng nhập mới được vào Home và học tập (không có chế độ Khách). Khi đăng ký mới, phải nhập đúng **mã mời 4 chữ số** (ứng với một nhóm bạn bè `friend_group`) qua RPC `verify_invite_code` trước khi tạo tài khoản Supabase Auth. Toàn bộ tiến độ lưu trực tiếp lên Supabase.
- **RULE-03:** Câu `multi_select` chỉ tính đúng khi chọn đúng **100%** tập đáp án chuẩn (không thừa, không thiếu).
- **RULE-04:** Hiển thị đáp án đúng/sai + `explanation` ngay sau khi bấm "Kiểm tra"; khóa đáp án câu đã kiểm tra trong lượt đó.
- **RULE-05:** Cuối bài Quiz có nút **"Làm lại câu sai"** nếu có ít nhất 1 câu sai; không làm giảm `best_score` đã đạt.
- **RULE-06:** 100% RLS trên Supabase: chỉ ghi được dữ liệu của `auth.uid()`; bảng xếp hạng bạn bè chỉ đọc `display_name` và điểm/tiến độ.
- **RULE-07:** Nội dung học tập được cập nhật qua file seed/JSON trong repo, không sửa schema DB từ client.

---

## 2. Out-of-Scope (CẤM tự thêm trong MVP)

- ❌ **Không** làm giao diện Admin / CMS / Form tạo-sửa-xóa sách & câu hỏi trên web.
- ❌ **Không** upload/parse PDF trực tiếp trên trình duyệt hay gọi AI API từ frontend.
- ❌ **Không** làm chat realtime, diễn đàn bình luận, thông báo push, thanh toán.
- ❌ **Không** làm mobile app native (chỉ Responsive Web).

---

## 3. Lộ trình MVP (3 Slices)

| Slice | Tên & Thư mục | Mục tiêu chính |
|---|---|---|
| **Slice 01** | `slice-01-catalog-auth` | Khung app WithĐứcĐào, Catalog 3 tầng (Lĩnh vực → Sách → Chương), Supabase Auth (Đăng nhập/Đăng ký/Guest) & hiển thị tiến độ cá nhân. |
| **Slice 02** | `slice-02-quiz-flashcard` | Chế độ Quiz (`single_choice` + `multi_select` + Giải thích ngay + Làm lại câu sai) & Chế độ Flashcard lật thẻ + Lưu tiến độ lên Supabase. |
| **Slice 03** | `slice-03-social-sync` | Bảng tiến độ bạn bè cùng học (`Study Together`), tối ưu Responsive/A11y & GitHub Actions auto-deploy lên GitHub Pages. |
