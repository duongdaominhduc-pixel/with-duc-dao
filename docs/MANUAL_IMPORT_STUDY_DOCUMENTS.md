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
