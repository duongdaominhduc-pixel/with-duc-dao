# Flow tạo nội dung học 1 Chương (1 Chapter = 1 File ZIP)

Mỗi lần chạy flow này với AI (ChatGPT, Claude, Gemini...), bạn đính kèm **tài liệu nguồn của chương** (PDF, Markdown, ghi chú, hoặc ảnh chụp trang sách) cùng **Prompt chuẩn** bên dưới để AI tự phân tích toàn bộ kiến thức và xuất ra **1 file `.zip`**.

---

## 1. Prompt chuẩn (Bao phủ 100% kiến thức — AI tự quyết định số lượng)

```text
Hãy đóng vai Chuyên gia Thiết kế Học liệu & Khảo thí (Instructional Designer).
Nhiệm vụ của bạn là đọc toàn bộ tài liệu chương tôi đính kèm, trích xuất ĐẦY ĐỦ 100% kiến thức trọng tâm và chuyển hóa thành bộ Quiz + Flashcard bằng tiếng Việt (giữ nguyên các thuật ngữ chuyên ngành, tên hàm, câu lệnh, từ khóa tiếng Anh chuẩn), sau đó đóng gói thành ĐÚNG 1 file .zip để tôi tải về.

THÔNG TIN CHƯƠNG:
- domain_slug: [ví dụ: sql]
- book_slug: [ví dụ: sql-cookbook]
- chapter_number: [ví dụ: 2]
- chapter_slug: [chỉ gồm a-z, 0-9, dấu gạch ngang, ví dụ: ch-02-sorting-query-results]
- chapter_title: [ví dụ: Chương 2: Sorting Query Results (Sắp xếp kết quả)]

QUY TRÌNH BẮT BUỘC (LÀM LẦN LƯỢT TRƯỚC KHI XUẤT JSON):
Bước 1 — Lập bản đồ kiến thức (Coverage Audit):
- Đọc từ đầu đến cuối tài liệu chương, liệt kê TẤT CẢ các mục, bài toán/recipe, khái niệm, công thức, cú pháp, nguyên lý, ngoại lệ (edge cases), lưu ý quan trọng và so sánh (A vs B).
- Tự xác định số lượng câu hỏi Quiz và số lượng Flashcard cần thiết sao cho BAO PHỦ 100% bản đồ kiến thức trên (chương ngắn/ít ý thì ít câu nhưng cô đọng; chương dài/nhiều kỹ thuật thì phải đủ nhiều để KHÔNG bỏ sót bất kỳ mục nào; tuyệt đối không bịa thêm hay lặp ý chỉ để kéo dài).

Bước 2 — Thiết kế Quiz chất lượng cao (tối ưu cho hiểu sâu & nhớ lâu):
- Kết hợp hợp lý `single_choice` (~70-80%) và `multi_select` (~20-30%, chỉ dùng khi thực sự có từ 2 ý đúng độc lập trở lên).
- Phân bổ câu hỏi ở cả 3 mức độ:
  1. Hiểu bản chất / Khái niệm / Cú pháp chuẩn.
  2. Tình huống áp dụng thực tế (cho bối cảnh/đoạn code/dữ liệu ngắn → hỏi cách giải đúng hoặc kết quả trả về).
  3. Bẫy thường gặp & Edge cases (NULL, thứ tự thực thi, giới hạn, trade-off, lỗi sai kinh điển).
- Quy tắc viết 4 lựa chọn (`a`, `b`, `c`, `d`):
  - Các phương án nhiễu phải hợp lý, có tính phân biệt (những lỗi người học hay nhầm thật).
  - KHÔNG dùng các lựa chọn lười biếng kiểu "Tất cả các đáp án trên", "Cả A và B đều đúng", "Không có đáp án nào đúng".
  - Độ dài 4 lựa chọn tương đương nhau để không làm lộ đáp án đúng.
  - Đảo đều vị trí đáp án đúng (a, b, c, d), không dồn vào một chữ cái.
- Trường `explanation`: giải thích ngắn gọn, rõ ràng tại sao đáp án đúng là đúng VÀ vì sao các phương án nhiễu dễ nhầm lại sai.

Bước 3 — Thiết kế Flashcard chuẩn Active Recall:
- Mỗi thẻ chỉ tập trung vào ĐÚNG 1 đơn vị kiến thức (1 công thức, 1 cú pháp, 1 quy tắc, hoặc 1 cặp so sánh "X vs Y").
- `front_text`: Ngắn gọn, khơi gợi trí nhớ chủ động (ví dụ: tên khái niệm, cú pháp cần nhớ công dụng, hoặc câu hỏi ngắn "Khi nào dùng X thay vì Y?").
- `back_text`: Câu trả lời súc tích, chính xác, kèm 1 ví dụ siêu ngắn hoặc quy tắc nhớ nhanh nếu có.
- `hint`: Gợi ý 2–6 từ (không làm lộ đáp án).
- Đảm bảo Flashcard phủ hết các khái niệm/cú pháp/bẫy cốt lõi trong chương.

YÊU CẦU ĐỊNH DẠNG & ĐÓNG GÓI FILE .ZIP (BẮT BUỘC CHÍNH XÁC 100%):
1. Sinh 1 UUID v4 hợp lệ làm `chapter_id` (đúng format `xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx`, chữ thường).
2. Sinh UUID v4 riêng, không trùng nhau cho từng `question.id` và `flashcard.id`.
3. Tạo đúng 1 file `<chapter_slug>.zip` chứa 2 file JSON đặt trực tiếp ở thư mục gốc của zip:
   - `meta.json`
   - `<chapter_id>.json`

4. Schema `meta.json`:
{
  "domain_slug": "<domain_slug>",
  "book_slug": "<book_slug>",
  "chapter": {
    "id": "<chapter_id>",
    "chapter_number": <số nguyên>,
    "slug": "<chapter_slug>",
    "title": "<chapter_title>",
    "summary": "Tóm tắt súc tích 1-2 câu về toàn bộ nội dung trọng tâm của chương.",
    "questionCount": <đúng bằng questions.length>,
    "flashcardCount": <đúng bằng flashcards.length>
  }
}

5. Schema `<chapter_id>.json`:
{
  "chapter_id": "<chapter_id>",
  "questions": [
    {
      "id": "<uuid-v4>",
      "chapter_id": "<chapter_id>",
      "question_type": "single_choice",
      "prompt": "...",
      "options": [
        { "id": "a", "text": "..." },
        { "id": "b", "text": "..." },
        { "id": "c", "text": "..." },
        { "id": "d", "text": "..." }
      ],
      "correct_option_ids": ["b"],
      "explanation": "...",
      "order_index": 1
    }
  ],
  "flashcards": [
    {
      "id": "<uuid-v4>",
      "chapter_id": "<chapter_id>",
      "front_text": "...",
      "back_text": "...",
      "hint": "...",
      "order_index": 1
    }
  ]
}

6. Tự kiểm tra (Validation) trước khi xuất zip:
   - JSON hợp lệ 100% (UTF-8, không markdown fence bên trong file, không trailing comma).
   - Mọi `chapter_id` trong `meta.json`, `<chapter_id>.json`, từng question và từng flashcard phải giống hệt nhau.
   - `questionCount === questions.length`, `flashcardCount === flashcards.length`.
   - `single_choice` có đúng 1 phần tử trong `correct_option_ids`; `multi_select` có >= 2 phần tử.
   - `order_index` đánh số liên tục `1, 2, 3, ...`.
   - Không có kiến thức nào trong tài liệu chương bị bỏ sót.

ĐẦU RA CHO TÔI:
- Trình bày ngắn gọn bảng tổng kết: Số câu hỏi đã tạo, Số flashcard đã tạo, và danh sách các mục kiến thức trong chương đã được bao phủ.
- Cung cấp link tải trực tiếp file `<chapter_slug>.zip`.
```

---

## 2. Danh sách `domain_slug` và `book_slug` hiện có

| `domain_slug` | `book_slug` | Tên sách |
|---|---|---|
| `sql` | `sql-cookbook` | SQL Cookbook (2nd Edition) |
| `statistics` | `openintro-statistics` | OpenIntro Statistics |
| `statistics` | `practical-statistics-ds` | Practical Statistics for Data Scientists (3rd Ed) |
| `product-sense` | `inspired` | INSPIRED: How to Create Tech Products Customers Love |
| `product-sense` | `lean-analytics` | Lean Analytics |
| `product-sense` | `lean-product-lifecycle` | The Lean Product Lifecycle |
| `power-bi` | `mastering-power-bi` | Mastering Microsoft Power BI (2nd Ed) |
| `power-bi` | `power-bi-study-guide` | Microsoft Power BI Data Analyst Associate Study Guide |
| `testing` | `trustworthy-experiments` | Trustworthy Online Controlled Experiments |
| `mongodb` | `mongodb-definitive-guide` | MongoDB: The Definitive Guide |
| `cassandra` | `cassandra-er` | Cassandra ER & Data Modeling |

---

## 3. Flow xử lý nguyên PDF 1 cuốn sách (Orchestrator + Subagents)

Khi import nguyên cuốn sách PDF dày (200–600 trang), nếu bắt 1 AI làm hết trong 1 lượt sẽ bị **quá tải ngữ cảnh và bỏ sót kiến thức**. Giải pháp chuẩn là **chia 3 giai đoạn (Orchestrator + Subagent theo từng chương)**:

### Kiến trúc 3 giai đoạn
1. **Giai đoạn 1 — Orchestrator (Phân tích & Cắt chương)**:
   - Đọc Mục lục (TOC) của file PDF, xác định danh sách các chương và khoảng trang `[start_page, end_page]` của từng chương.
   - Cắt file PDF gốc thành từng file nhỏ (`ch-01.pdf`, `ch-02.pdf`, ...) bằng Python (`pypdf` / `pymupdf`) để mỗi Subagent chỉ đọc đúng chương của mình.
   - Cấp sẵn `chapter_id` (UUID v4) và `chapter_slug` cho từng chương.
2. **Giai đoạn 2 — Subagents song song (1 Subagent = 1 Chương)**:
   - Mỗi Subagent nhận đúng 1 file `ch-XX.pdf` + thông tin chương, chạy quy trình **Coverage Audit → Quiz 3 mức độ → Flashcard Active Recall**, rồi xuất `meta_XX.json` và `<chapter_id>.json`.
3. **Giai đoạn 3 — Orchestrator (Kiểm tra & Đóng gói 1 file `.zip` duy nhất)**:
   - Kiểm tra schema JSON, UUID, `questionCount === questions.length`, `flashcardCount === flashcards.length`.
   - Gộp toàn bộ `meta_XX.json` vào `book_manifest.json` và nén chung với thư mục `chapters/` thành **1 file `<book_slug>-complete.zip`**:

```text
<book_slug>-complete.zip
├── book_manifest.json
└── chapters/
    ├── <chapter_1_id>.json
    ├── <chapter_2_id>.json
    └── ...
```

---

### Prompt mẫu cho Orchestrator (Khi bạn đưa nguyên PDF 1 cuốn sách)

```text
Tôi đính kèm file PDF toàn bộ một cuốn sách. Hãy đóng vai Orchestrator điều phối quy trình trích xuất toàn bộ sách thành bộ Quiz + Flashcard cho web học tập, chia việc cho các Subagent (mỗi Subagent xử lý ĐÚNG 1 chương) và xuất ra 1 file .zip hoàn chỉnh duy nhất.

THÔNG TIN SÁCH:
- domain_slug: [ví dụ: sql]
- book_slug: [ví dụ: sql-cookbook]
- book_title: [ví dụ: SQL Cookbook (2nd Edition)]

QUY TRÌNH BẮT BUỘC:
1. Giai đoạn 1 — Cắt chương từ PDF:
   - Đọc mục lục (TOC / bookmarks) của PDF để xác định đầy đủ các chương học chính (bỏ qua lời nói đầu, mục lục, phụ lục không có kiến thức cốt lõi trừ khi có nội dung thực hành quan trọng).
   - Dùng Python (`pypdf` hoặc `fitz`) tách PDF gốc thành các file riêng theo từng chương (`raw_chapters/ch-01.pdf`, `ch-02.pdf`, ...).
   - Sinh 1 UUID v4 duy nhất làm `chapter_id` cho mỗi chương.

2. Giai đoạn 2 — Giao việc cho Subagents (1 Subagent = 1 Chương):
   - Với mỗi chương, tạo 1 Subagent độc lập, chỉ truyền đúng file `ch-XX.pdf` của chương đó và yêu cầu Subagent thực hiện:
     a) Coverage Audit: liệt kê toàn bộ mục, recipe, khái niệm, công thức, cú pháp, edge cases, so sánh A vs B trong chương.
     b) Tự quyết định số lượng Quiz & Flashcard để bao phủ 100% kiến thức của chương (không bịa thêm, không bỏ sót).
     c) Tạo Quiz gồm `single_choice` (~70-80%) và `multi_select` (~20-30%), đủ 3 mức độ (Khái niệm / Tình huống thực tế / Bẫy & Edge cases), 4 lựa chọn hợp lý dài tương đương nhau, KHÔNG dùng "Tất cả đều đúng", `explanation` giải thích cả đúng lẫn sai.
     d) Tạo Flashcard chuẩn Active Recall (`front_text`, `back_text`, `hint`).
     e) Xuất ra `meta.json` và `<chapter_id>.json` đúng schema của dự án (UUID v4 cho mọi `id`, `order_index` từ 1).

3. Giai đoạn 3 — Kiểm tra & Đóng gói `.zip`:
   - Chạy script kiểm tra toàn bộ file JSON của mọi chương (hợp lệ UTF-8, khớp `chapter_id`, khớp `questionCount` và `flashcardCount`, `single_choice` có 1 đáp án, `multi_select` có >= 2 đáp án).
   - Tạo `book_manifest.json` có cấu trúc:
     {
       "domain_slug": "<domain_slug>",
       "book_slug": "<book_slug>",
       "chapters": [ <mảng các object chapter từ meta.json của từng chương, sắp xếp theo chapter_number> ]
     }
   - Đóng gói `book_manifest.json` + thư mục `chapters/<chapter_id>.json` thành 1 file `<book_slug>-complete.zip`.
   - In bảng tổng kết từng chương (số câu hỏi, số flashcard, các mảng kiến thức đã phủ) và đưa link tải file `.zip`.
```

