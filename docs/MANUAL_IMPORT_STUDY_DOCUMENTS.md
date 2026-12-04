# Hướng Dẫn Import Thủ Công Study Documents vào WithĐứcĐào

Tài liệu này hướng dẫn từng bước **cực kỳ đơn giản và có hệ thống** mỗi khi bạn có tài liệu học tập mới và muốn đưa lên web **WithĐứcĐào**.

---

## Kiến trúc thư mục dữ liệu (Gom theo từng Sách)

```text
public/
├── assets/books/                     # Ảnh bìa sách (<book_slug>.jpg hoặc .webp)
└── data/
    ├── domains.json                  # Danh sách 9 lĩnh vực
    ├── catalog.json                  # File tổng hợp tự động sinh bởi `npm run sync-data`
    └── books/
        ├── sql-cookbook/
        │   ├── book.json             # Thông tin sách (tên, tác giả, ảnh bìa, link NXB...)
        │   └── chapters/
        │       ├── ch-01-retrieving-records.json
        │       ├── ch-02-sorting-query-results.json
        │       └── ...
        ├── english-grammar-in-use/
        │   ├── book.json             # Thêm language_slug: "english"
        │   └── chapters/
        │       └── ...
        ├── trustworthy-experiments/
        │   ├── book.json
        │   └── chapters/
        │       └── ...
        └── ...
```

**Điểm tiện lợi:**
- Mỗi sách nằm gọn trong **1 thư mục riêng** (`public/data/books/<book_slug>/`).
- Mỗi chương đặt tên theo **`<chapter_slug>.json`** (ví dụ `ch-01-retrieving-records.json`), dễ nhìn, dễ sửa, không còn chuỗi UUID rối mắt.
- Không cần đụng vào code TypeScript hay sửa tay file `catalog.json` dài hàng trăm dòng: chỉ cần bỏ file vào đúng thư mục và chạy **`npm run sync-data`**.

---

## Trường hợp 1: Import 1 hoặc nhiều chương vào sách đã có sẵn

1. Chuẩn bị file `<chapter_slug>.json` (ví dụ `ch-07-working-with-numbers.json`) theo chuẩn ở [AI_CHAPTER_GENERATOR_FLOW.md](./AI_CHAPTER_GENERATOR_FLOW.md) (có `chapter_id`, `chapter_number`, `slug`, `title`, `summary`, `questions`, `flashcards`).
2. Chép file đó vào đúng thư mục của sách:
   ```text
   public/data/books/<book_slug>/chapters/<chapter_slug>.json
   ```
   *(Nếu là trọn bộ sách mới từ `study-documents/<book>-complete/chapters/`, chỉ cần bỏ các file chương vào đây và đảm bảo mỗi file có `chapter_number`, `slug`, `title`, `summary`).*
3. Mở terminal tại `with-duc-dao` và chạy:
   ```powershell
   npm run sync-data
   ```
   Script sẽ tự kiểm tra lỗi JSON, UUID, đáp án đúng, tự đếm `questionCount` / `flashcardCount` và cập nhật lại `public/data/catalog.json`.

---

## Trường hợp 2: Thêm một đầu sách mới hoàn toàn

1. **Chuẩn bị ảnh bìa minh họa:** Lưu ảnh bìa tự tạo (tỉ lệ ~`2:3` hoặc `3:4`) vào:
   ```text
   public/assets/books/<book_slug>.jpg
   ```
2. **Tạo thư mục sách:** Tạo folder `public/data/books/<book_slug>/chapters/`.
3. **Tạo file `public/data/books/<book_slug>/book.json`:**
   ```json
   {
     "id": "10000000-0000-4000-8000-000000000012",
     "domain_slug": "postgresql",
     "slug": "postgresql-internals",
     "title": "PostgreSQL 14 Internals",
     "author": "Egor Rogov",
     "description": "Khám phá cơ chế MVCC, bộ nhớ đệm, khóa và tối ưu truy vấn trong PostgreSQL.",
     "cover": "./assets/books/postgresql-internals.jpg",
     "cover_style": "editorial-blue",
     "order_index": 1,
     "official_url": "https://postgrespro.com/community/books/internals"
   }
   ```
   *(Không cần sửa bất kỳ file `.ts` nào — `cover` trong `book.json` được web đọc tự động).*
4. Bỏ các file `<chapter_slug>.json` vào `public/data/books/<book_slug>/chapters/`.
5. Chạy `npm run sync-data`.

## Trường hợp 3: Thêm sách vào mục Ngôn ngữ

1. Tạo nội dung theo [AI_LANGUAGE_BOOK_GENERATOR_FLOW.md](./AI_LANGUAGE_BOOK_GENERATOR_FLOW.md), rồi giải nén `<book_slug>-complete.zip` vào `public/data/books/`.
2. Trong `book.json`, đặt `language_slug` thành `english`, `german` hoặc `japanese`; không đặt `domain_slug`. Các sách này được phân loại riêng và không xuất hiện lẫn trong kệ Lĩnh vực.
3. Chạy kiểm tra và tạo lại catalog:
   ```powershell
   npm run sync-data
   ```
4. Chạy web, mở mục Ngôn ngữ và kiểm tra sách cùng từng chương. Tài liệu ngôn ngữ hiện được nạp từ catalog tĩnh; flow này không yêu cầu import Supabase.

---

## Đồng bộ bộ sách lên Supabase

`npm run sync-data` chỉ kiểm tra dữ liệu cục bộ và sinh `public/data/catalog.json`; lệnh đó **không ghi vào Supabase**. Với bộ BI có `book_manifest.json`, metadata chương được ghép theo UUID từ manifest và các file nội dung.

1. Kiểm tra `book.json` và manifest, rồi sinh lại catalog:
   ```powershell
   npm run sync-data
   ```
2. Chạy dry-run để xác nhận số lượng trước khi ghi:
   ```powershell
   npm run import-book-db
   ```
   Với `bi-with-power-bi-and-tableau`, kết quả mong đợi là **8 chapters, 209 questions, 246 flashcards**.
3. Áp dụng migration [004_book_content_import.sql](../modeling/004_book_content_import.sql) một lần vào Supabase SQL Editor. Migration cấp quyền đọc catalog cho khách chưa đăng nhập và tạo RPC import trong transaction.
4. Cấp `SUPABASE_URL` và `SUPABASE_SERVICE_ROLE_KEY` trong terminal/CI an toàn, sau đó chạy:
   ```powershell
   npm run import-book-db -- --commit
   ```
   Không dùng anon key để import và không đưa service-role key vào `VITE_*` hoặc client bundle. Script upsert theo UUID và không xóa bản ghi cũ.
5. Build/deploy web. Web ưu tiên dữ liệu DB, ghép catalog DB với catalog tĩnh để các sách chưa chuyển vẫn hiển thị, và fallback về JSON khi DB chưa sẵn sàng.

Thông tin tác giả của bộ BI chưa có trong manifest nên `book.json` để trống `author`; cập nhật metadata ở đó nếu có thông tin chính xác. Chạy lại `npm run sync-data` sau khi sửa dữ liệu tĩnh.

---

## Kiểm tra & Đẩy lên Web (Deploy)

1. **Đồng bộ & kiểm tra dữ liệu:**
   ```powershell
   npm run sync-data
   ```
   Thành công sẽ hiện: `✓ Synced catalog.json: X domains, Y books, Z chapters`.
2. **Build & test thử trên máy:**
   ```powershell
   npm run build
   npm run preview
   ```
   Mở `http://localhost:4173`, vào thử Lĩnh vực → Sách → Quiz & Flashcards.
3. **Push lên GitHub Pages:**
   ```powershell
   git add public/data/ public/assets/books/
   git commit -m "content: import <ten-sach-hoac-chuong>"
   git push origin main
   ```
