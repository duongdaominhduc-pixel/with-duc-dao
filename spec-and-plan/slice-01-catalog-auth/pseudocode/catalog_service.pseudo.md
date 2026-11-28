# Mã giả: Dịch vụ Danh mục 3 tầng (`catalogService`)

- **Mục tiêu:** Truy vấn danh sách Lĩnh vực (`domains`), Sách (`books`) và Chương (`chapters`) kèm tiến độ của người dùng hiện tại (`user_chapter_progress`).
- **Đầu vào:** `domain_slug`, `book_slug`, `user_id`.
- **Đầu ra:** Danh sách dữ liệu đã ghép tiến độ hoặc trạng thái trống.

---

```text
HÀM lấy_danh_sách_lĩnh_vực()
BẮT ĐẦU
    THỬ THỰC HIỆN
        GỌI Supabase SELECT trên "domains" (lọc is_active = true, sắp xếp order_index tăng dần)
        GỌI Supabase SELECT trên "books" (chỉ lấy id, domain_id)
        LẶP VỚI MỖI lĩnh_vực trong danh_sách_lĩnh_vực
            Đếm số_sách thuộc lĩnh_vực dựa trên domain_id
        KẾT THÚC
        TRẢ VỀ danh_sách_lĩnh_vực_kèm_số_sách
    NẾU GẶP LỖI lỗi
        // RULE-01: Không tự tạo dữ liệu giả nếu lỗi mạng, ném lỗi để UI báo rõ
        NÉM lỗi "Không tải được danh sách lĩnh vực."
    KẾT THÚC
HẾT HÀM

HÀM lấy_sách_theo_lĩnh_vực(domain_slug)
BẮT ĐẦU
    // VAL-D01: Slug chỉ chứa chữ thường, số và dấu gạch ngang
    NẾU domain_slug rỗng THÌ
        TRẢ VỀ { lĩnh_vực: NULL, danh_sách_sách: [] }
    KẾT THÚC

    GỌI Supabase SELECT "domains" theo slug = domain_slug
    NẾU không tìm thấy lĩnh_vực THÌ
        TRẢ VỀ { lĩnh_vực: NULL, danh_sách_sách: [] }
    KẾT THÚC

    GỌI Supabase SELECT "books" theo domain_id = lĩnh_vực.id (sắp xếp order_index tăng dần)
    TRẢ VỀ { lĩnh_vực, danh_sách_sách }
HẾT HÀM

HÀM lấy_chi_tiết_sách_và_chương(book_slug, user_id)
BẮT ĐẦU
    GỌI Supabase SELECT "books" kèm thông tin "domains(slug, title)" theo slug = book_slug
    NẾU không tìm thấy sách THÌ
        TRẢ VỀ NULL
    KẾT THÚC

    GỌI Supabase SELECT "chapters" theo book_id = sách.id (sắp xếp chapter_number tăng dần)
    GỌI Supabase SELECT "questions(id, chapter_id)" và "flashcards(id, chapter_id)" theo danh sách chapter_id

    Khởi tạo bản_đồ_tiến_độ = {}
    // RULE-06: Chỉ đọc tiến độ của chính user_id đang đăng nhập (auth.uid)
    NẾU user_id khác NULL VÀ danh_sách_chương không rỗng THÌ
        GỌI Supabase SELECT "user_chapter_progress" theo user_id và danh sách chapter_id
        Đưa kết quả vào bản_đồ_tiến_độ theo khóa chapter_id
    KẾT THÚC

    LẶP VỚI MỖI chương trong danh_sách_chương
        Gắn question_count, flashcard_count và progress (từ bản_đồ_tiến_độ)
    KẾT THÚC

    TRẢ VỀ { sách, danh_sách_chương }
HẾT HÀM
```
