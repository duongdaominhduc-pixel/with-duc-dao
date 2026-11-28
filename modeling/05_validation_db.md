# 05 — Validation & Database Normalization (3NF)

> **Dự án:** WithĐứcĐào — Study & Chapter Quiz Hub

---

## 1. Validation Rules

### Data Validation (`VAL-D`)
- **VAL-D01 (Slug & Mã định danh):** `domain.slug`, `book.slug`, `chapter.slug` chỉ chứa chữ thường, số và dấu gạch ngang (`^[a-z0-9-]+$`), không rỗng.
- **VAL-D02 (Thứ tự hiển thị):** `order_index` / `chapter_number` phải là số nguyên dương (`>= 1`).
- **VAL-D03 (Loại câu hỏi & Đáp án):** `question_type` chỉ nhận `'single_choice' | 'multi_select'`. Mảng `options` phải có tối thiểu 2 lựa chọn; mỗi lựa chọn có `id` duy nhất và `text` không rỗng. `correct_option_ids` phải là tập con không rỗng của `options[].id`; nếu `single_choice` thì `correct_option_ids.length === 1`.
- **VAL-D04 (Điểm số & Tiến độ):** `score` và `total_questions` là số nguyên `>= 0`, `score <= total_questions`.
- **VAL-D05 (Display Name):** Tên hiển thị khi đăng ký dài từ `2` đến `40` ký tự, không chứa ký tự điều khiển.
- **VAL-D06 (Invite Code 4 chữ số):** Mã mời đăng ký bắt buộc gồm đúng 4 chữ số (`^\d{4}$`), tồn tại và đang `is_active = true` trong bảng `invite_codes`.

### Functional Validation (`VAL-F`)
- **VAL-F01 (Kiểm tra khi chưa chọn đáp án):** Nút "Kiểm tra" bị vô hiệu hóa hoặc báo nhắc nhẹ nếu người dùng chưa chọn ít nhất 1 đáp án.
- **VAL-F02 (Khóa đáp án sau khi kiểm tra):** Sau khi câu hỏi hiện tại đã chuyển sang trạng thái `checked`, không cho phép thay đổi lựa chọn của câu đó nữa.
- **VAL-F03 (Phiên làm lại câu sai):** Chỉ kích hoạt khi `wrongQuestionIds.length > 0`; khi làm lại chỉ nạp danh sách câu sai đó, không ghi đè mất `best_score` cao hơn trước đó trong DB.
- **VAL-F04 (Route Guard Auth-First):** Mọi route học tập (`/`, `/domain/*`, `/book/*`, `/quiz/*`, `/flashcard/*`) bắt buộc có `session !== null`; nếu chưa đăng nhập tự động điều hướng về `/auth`.

---

## 2. Thiết kế Cơ sở dữ liệu Chuẩn 3NF

1. **`profiles`** (`id` PK → `auth.users(id)`, `display_name`, `friend_group`, `avatar_color`, `created_at`)
   - Tách thông tin hiển thị công khai khỏi `auth.users`; lưu `friend_group` từ mã mời 4 số.
2. **`invite_codes`** (`code` PK 4 chữ số, `category_label`, `is_active`, `created_at`)
   - Bảng mã mời 4 số theo nhóm bạn bè (bật RLS, cấm SELECT trực tiếp từ client — chỉ kiểm tra qua RPC `verify_invite_code`).
2. **`domains`** (`id` PK, `slug` UNIQUE, `title`, `description`, `accent_color`, `order_index`, `is_active`)
   - Lưu các lĩnh vực học tập (SQL, Statistics, Product Sense, Power BI, v.v.).
3. **`books`** (`id` PK, `domain_id` FK → `domains(id)`, `slug`, `title`, `author`, `description`, `cover_style`, `order_index`)
   - Quan hệ `1-N` với `domains`. `UNIQUE(domain_id, slug)`.
4. **`chapters`** (`id` PK, `book_id` FK → `books(id)`, `chapter_number`, `slug`, `title`, `summary`)
   - Quan hệ `1-N` với `books`. `UNIQUE(book_id, slug)`.
5. **`questions`** (`id` PK, `chapter_id` FK → `chapters(id)`, `question_type`, `prompt`, `options` JSONB, `correct_option_ids` TEXT[], `explanation`, `order_index`)
   - Quan hệ `1-N` với `chapters`.
6. **`flashcards`** (`id` PK, `chapter_id` FK → `chapters(id)`, `front_text`, `back_text`, `hint`, `order_index`)
   - Quan hệ `1-N` với `chapters`.
7. **`quiz_attempts`** (`id` PK, `user_id` FK → `profiles(id)`, `chapter_id` FK → `chapters(id)`, `score`, `total_questions`, `duration_seconds`, `completed_at`)
   - Lưu lịch sử từng lần làm bài của người dùng.
8. **`user_chapter_progress`** (`user_id` FK, `chapter_id` FK, `best_score`, `total_questions`, `attempts_count`, `mastered_flashcard_ids` TEXT[], `last_studied_at`, PRIMARY KEY `(user_id, chapter_id)`)
   - Bảng tổng hợp tiến độ theo cặp `(user_id, chapter_id)` tránh phụ thuộc bắc cầu và tối ưu truy vấn dashboard.

> **Kiểm tra 3NF:** Mọi thuộc tính không khóa đều phụ thuộc đầy đủ vào khóa chính, không có phụ thuộc bắc cầu giữa `books → domains` hay `chapters → books` trong các bảng tiến độ.
