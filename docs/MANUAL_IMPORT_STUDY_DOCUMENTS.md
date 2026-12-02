# Hướng Dẫn Import Thủ Công Study Documents vào WithĐứcĐào

Tài liệu này hướng dẫn từng bước **làm hoàn toàn bằng tay** mỗi khi bạn có tài liệu học tập mới trong thư mục `study-documents/` (hoặc file `.zip` từng chương sinh ra theo [AI_CHAPTER_GENERATOR_FLOW.md](./AI_CHAPTER_GENERATOR_FLOW.md)) và muốn đưa lên web **WithĐứcĐào**.

---

## Tổng quan kiến trúc dữ liệu của WithĐứcĐào

Website đọc toàn bộ mục lục và nội dung ôn tập từ 2 nơi trong thư mục `public/data/`:

1. **`public/data/catalog.json`** — Chứa danh sách:
   - `"domains"`: Các lĩnh vực (`sql`, `statistics`, `product-sense`, `power-bi`, `testing`, `mongodb`, `cassandra`, `postgresql`, `oracle`).
   - `"books"`: Các đầu sách thuộc từng lĩnh vực.
   - `"chapters"`: Mục lục tất cả các chương của các sách (metadata: `id`, `book_id`, `book_slug`, `chapter_number`, `slug`, `title`, `summary`, `questionCount`, `flashcardCount`).
2. **`public/data/chapters/<chapter_id>.json`** — Chứa nội dung chi tiết (`questions` và `flashcards`) của từng chương, đặt tên file **đúng bằng UUID `chapter_id`**.
3. **Ảnh bìa sách (nếu là sách mới):** Lưu tại `public/assets/books/<book_slug>.jpg` (hoặc `.webp`) và khai báo đường dẫn trong `BOOK_COVER_MAP` của file `src/services/catalogService.ts`.

> **Nguyên tắc vàng:** Mỗi chương trong `catalog.json` (`chapters[]`) **bắt buộc** phải có đúng 1 file tương ứng tại `public/data/chapters/<chapter_id>.json` với `id` trùng khớp 100%.

---

## Trường hợp 1: Import 1 cuốn sách trọn bộ từ `study-documents/<ten-sach>-complete/`

Một thư mục sách chuẩn trong `study-documents/` thường có cấu trúc:

```text
study-documents/<book-slug>-complete/
├── book_manifest.json
└── chapters/
    ├── <uuid-chuong-1>.json
    ├── <uuid-chuong-2>.json
    └── ...
```

### Bước 1: Copy toàn bộ file JSON chương vào `public/data/chapters/`
1. Mở thư mục `study-documents/<book-slug>-complete/chapters/`.
2. Copy tất cả các file `<chapter_id>.json` bên trong.
3. Dán vào thư mục:
   ```text
   public/data/chapters/
   ```
   *(Nếu hệ thống hỏi ghi đè khi bạn đang cập nhật lại chương cũ, chọn Replace/Ghi đè).*

### Bước 2: Tra `book_id` và `book_slug` trong `public/data/catalog.json`
1. Mở file `public/data/catalog.json`.
2. Tìm tới mảng `"books"` (khoảng dòng 85–218) và tìm cuốn sách tương ứng để lấy `id` (`book_id`) và `slug` (`book_slug`).

   Ví dụ với sách **Trustworthy Online Controlled Experiments**:
   ```json
   {
     "id": "10000000-0000-4000-8000-000000000009",
     "domain_id": "00000000-0000-4000-8000-000000000005",
     "domain_slug": "testing",
     "slug": "trustworthy-experiments",
     "title": "Trustworthy Online Controlled Experiments",
     ...
   }
   ```
   → Vậy `book_id` là `"10000000-0000-4000-8000-000000000009"`, `book_slug` là `"trustworthy-experiments"`.

   *(Nếu sách chưa có trong `"books"`, làm thêm **Trường hợp 3** bên dưới trước khi qua Bước 3).*

### Bước 3: Mở `book_manifest.json` và chuyển sang `catalog.json`
1. Mở file `study-documents/<book-slug>-complete/book_manifest.json`.
2. Bên trong có mảng `"chapters": [ ... ]`, mỗi phần tử có dạng:
   ```json
   {
     "id": "6c956611-63f2-4e82-9b83-03f242f9ccad",
     "chapter_number": 1,
     "slug": "ch-01-retrieving-records",
     "title": "Chương 1: Retrieving Records (Truy vấn bản ghi cơ bản)",
     "summary": "Tóm tắt nội dung chương...",
     "questionCount": 24,
     "flashcardCount": 24
   }
   ```
3. Mở `public/data/catalog.json`, kéo xuống mảng `"chapters": [ ... ]`.
   - Nếu sách này trước đó **đã có chương cũ** và bạn muốn thay mới hoàn toàn: xóa các phần tử cũ có `"book_slug": "<book-slug>"` (hoặc cập nhật từng chương trùng `id`).
   - Nếu là sách **chưa có chương nào**: kéo xuống cuối mảng `"chapters"` (trước dấu `]`).
4. Copy các object chương từ `book_manifest.json` dán vào `"chapters"` của `catalog.json`, **bổ sung thêm 2 trường `book_id` và `book_slug`** vào đầu mỗi object chương:
   ```json
   {
     "id": "6c956611-63f2-4e82-9b83-03f242f9ccad",
     "book_id": "10000000-0000-4000-8000-000000000001",
     "book_slug": "sql-cookbook",
     "chapter_number": 1,
     "slug": "ch-01-retrieving-records",
     "title": "Chương 1: Retrieving Records (Truy vấn bản ghi cơ bản)",
     "summary": "Tóm tắt nội dung chương...",
     "questionCount": 24,
     "flashcardCount": 24
   }
   ```
5. Kiểm tra dấu phẩy `,` giữa các object trong mảng `"chapters"` (phần tử cuối cùng trước `]` **không** được có dấu phẩy thừa).

---

## Trường hợp 2: Import thủ công 1 chương lẻ (từ file `<chapter_slug>.zip`)

Khi bạn tạo từng chương theo flow trong [AI_CHAPTER_GENERATOR_FLOW.md](./AI_CHAPTER_GENERATOR_FLOW.md), AI trả về 1 file `.zip` chứa đúng 2 file:
- `meta.json`
- `<chapter_id>.json`

### Bước 1: Giải nén & đặt file nội dung chương
1. Giải nén `<chapter_slug>.zip`.
2. Kiểm tra bên trong file `<chapter_id>.json` xem có đủ 3 key gốc: `"chapter_id"`, `"questions"`, `"flashcards"` và không bị bọc trong markdown fence (````json`).
3. Copy file `<chapter_id>.json` vào:
   ```text
   public/data/chapters/<chapter_id>.json
   ```

### Bước 2: Cập nhật mục lục vào `public/data/catalog.json`
1. Mở file `meta.json` vừa giải nén. Cấu trúc mẫu:
   ```json
   {
     "domain_slug": "sql",
     "book_slug": "sql-cookbook",
     "chapter": {
       "id": "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx",
       "chapter_number": 7,
       "slug": "ch-07-working-with-numbers",
       "title": "Chương 7: Working with Numbers",
       "summary": "Tóm tắt...",
       "questionCount": 25,
       "flashcardCount": 28
     }
   }
   ```
2. Mở `public/data/catalog.json`:
   - Tìm `id` của cuốn sách có `"slug"` trùng với `book_slug` trong mảng `"books"`.
   - Kéo xuống mảng `"chapters"`, thêm object mới lấy từ `"chapter"` của `meta.json`, nhớ **thêm `book_id` và `book_slug`** vào:
     ```json
     {
       "id": "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx",
       "book_id": "10000000-0000-4000-8000-000000000001",
       "book_slug": "sql-cookbook",
       "chapter_number": 7,
       "slug": "ch-07-working-with-numbers",
       "title": "Chương 7: Working with Numbers",
       "summary": "Tóm tắt...",
       "questionCount": 25,
       "flashcardCount": 28
     }
     ```
3. Lưu file `public/data/catalog.json` (UTF-8).

---

## Trường hợp 3: Thêm một đầu sách mới chưa có trong `catalog.json`

Nếu bạn nhập tài liệu của 1 cuốn sách hoàn toàn mới:

### Bước 1: Khai báo sách mới trong `public/data/catalog.json`
1. Tìm `id` của lĩnh vực trong mảng `"domains"` (ví dụ `postgresql` có `id: "00000000-0000-4000-8000-000000000008"`).
2. Chọn 1 `id` mới cho sách theo format tiếp nối (ví dụ `"10000000-0000-4000-8000-000000000012"` hoặc UUID v4 bất kỳ không trùng).
3. Thêm vào mảng `"books"` của `public/data/catalog.json`:
   ```json
   {
     "id": "10000000-0000-4000-8000-000000000012",
     "domain_id": "00000000-0000-4000-8000-000000000008",
     "domain_slug": "postgresql",
     "slug": "postgresql-internals",
     "title": "PostgreSQL 14 Internals",
     "author": "Egor Rogov",
     "description": "Khám phá cơ chế MVCC, bộ nhớ đệm, khóa và tối ưu truy vấn trong PostgreSQL.",
     "cover_style": "editorial-blue",
     "order_index": 1,
     "official_url": "https://postgrespro.com/community/books/internals"
   }
   ```
   > **Lưu ý bản quyền:** Luôn điền `official_url` trỏ tới trang chính thức của tác giả / nhà xuất bản. Không copy nguyên văn bài tập hoặc trích đoạn dài từ sách gốc.

### Bước 2: Gắn ảnh bìa minh họa cho sách mới
1. Chuẩn bị 1 ảnh bìa minh họa tự vẽ / tự tạo phong cách màu nước (tỉ lệ dọc ~`2:3` hoặc `3:4`, không dùng ảnh chụp bìa bản quyền của NXB).
2. Lưu ảnh vào `public/assets/books/<book_slug>.jpg` (hoặc `.webp`).
3. Mở file `src/services/catalogService.ts`, tìm `BOOK_COVER_MAP` và thêm 1 dòng:
   ```ts
   'postgresql-internals': './assets/books/postgresql-internals.jpg',
   ```

---

## Kiểm tra & Đẩy lên Web (Verification & Deploy)

Sau khi chỉnh sửa xong, mở terminal tại thư mục `with-duc-dao` và chạy lần lượt các bước sau:

### 1. Kiểm tra cú pháp JSON của `catalog.json` (tránh lỗi thiếu dấu phẩy)
```powershell
Get-Content public/data/catalog.json -Raw | ConvertFrom-Json | Out-Null; Write-Output "catalog.json OK!"
```
Nếu muốn kiểm tra nhanh xem có chương nào trong `catalog.json` bị thiếu file trong `public/data/chapters/` không:
```powershell
$cat = Get-Content public/data/catalog.json -Raw | ConvertFrom-Json
$missing = $cat.chapters | Where-Object { -not (Test-Path "public/data/chapters/$($_.id).json") }
if ($missing) { $missing | Select-Object book_slug, chapter_number, id } else { "All chapter files exist!" }
```

### 2. Build & xem thử trên máy
```powershell
npm run build
npm run preview
```
Mở trình duyệt vào `http://localhost:4173`:
- Vào đúng **Lĩnh vực** → kiểm tra kệ sách 3D hiển thị đúng số chương, số câu hỏi, số flashcard.
- Bấm **Mở lộ trình XX chương** → mở thử 1 chương vừa import, kiểm tra cả tab **Quiz** và **Flashcards** xem hiển thị tiếng Việt, công thức/code và nút **Tham chiếu** có mượt không.

### 3. Commit & Push để tự động cập nhật lên GitHub Pages
```powershell
git add public/data/catalog.json public/data/chapters/ src/services/catalogService.ts public/assets/books/
git commit -m "content: import <ten-sach-hoac-chuong>"
git push origin main
```
*(Chờ khoảng 1–2 phút để GitHub Actions deploy xong là học viên/bạn bè có thể học ngay trên web).*
