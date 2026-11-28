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
- Trường `explanation`: giải thích ngắn gọn, rõ ràng tại sao đáp án đúng là đúng VÀ vì sao các phương án nhiễu dễ nhầm lại sai. **An toàn bản quyền:** Diễn đạt 100% bằng ngôn từ và bối cảnh ví dụ mới (tuyệt đối không copy-paste nguyên văn câu hỏi cuối chương hoặc trích đoạn/bảng dữ liệu dài từ sách gốc); ở cuối `explanation`, nếu tài liệu có đánh số mục rõ ràng thì ghi thêm thẻ tham chiếu ngắn (ví dụ: `Tham chiếu: Chương 3 – Mục 3.4`).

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

### Prompt chuẩn cho Orchestrator (Khi bạn đưa nguyên PDF 1 cuốn sách)

```text
Hãy đóng vai Orchestrator (Điều phối viên trưởng) & Chuyên gia Thiết kế Học liệu (Instructional Designer).
Tôi đính kèm file PDF toàn bộ một cuốn sách. Nhiệm vụ của bạn là điều phối quy trình trích xuất TOÀN BỘ cuốn sách thành bộ Quiz + Flashcard chất lượng cao, chia việc cho các Subagent (`1 Subagent = 1 Chương`), kiểm định chất lượng tự động và đóng gói thành ĐÚNG 1 file `<book_slug>-complete.zip`.

THÔNG TIN SÁCH:
- domain_slug: [ví dụ: sql]
- book_slug: [ví dụ: sql-cookbook]
- book_title: [ví dụ: SQL Cookbook (2nd Edition)]

====================================================================
GIAI ĐOẠN 1 — PHÂN TÍCH MỤC LỤC & CẮT PDF THEO CHƯƠNG
====================================================================
1. Đọc mục lục (TOC / PDF bookmarks) và đối chiếu số trang in với chỉ số trang PDF thực tế (offset) để tránh cắt lệch trang.
2. Lập danh sách toàn bộ các chương học chính (bỏ qua bìa, lời nói đầu, mục lục, index; giữ lại phụ lục nếu có kiến thức/bài tập cốt lõi).
3. Dùng Python (`pypdf` hoặc `fitz`/PyMuPDF) tách PDF gốc thành các file riêng theo từng chương:
   `raw_chapters/ch-01.pdf`, `raw_chapters/ch-02.pdf`, ...
   - Nếu một chương quá dài (> 40 trang), ghi chú rõ để Subagent đọc lần lượt từng phần (tuyệt đối không đọc lướt hay bỏ sót phần cuối chương).
4. Cấp sẵn cho mỗi chương:
   - `chapter_number` (1, 2, 3...)
   - `chapter_slug` (chỉ gồm `a-z`, `0-9`, `-`, ví dụ `ch-01-retrieving-records`)
   - `chapter_title` (ví dụ `Chương 1: Retrieving Records (Truy vấn cơ bản)`)
   - `chapter_id`: 1 UUID v4 hợp lệ, duy nhất (`xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx`, chữ thường).

====================================================================
GIAI ĐOẠN 2 — CHIA SUBAGENT XỬ LÝ SONG SONG (1 SUBAGENT = 1 CHƯƠNG)
====================================================================
Với MỖI chương, hãy khởi tạo 1 Subagent độc lập, chỉ giao đúng file `raw_chapters/ch-XX.pdf` của chương đó kèm ĐẦY ĐỦ chỉ dẫn sau đây (không rút gọn):

--- BẮT ĐẦU PROMPT GIAO CHO MỖI SUBAGENT ---
Bạn là Chuyên gia Thiết kế Học liệu & Khảo thí (Instructional Designer). Hãy đọc TOÀN BỘ file `ch-XX.pdf` được giao và tạo dữ liệu Quiz + Flashcard bằng tiếng Việt (giữ nguyên các thuật ngữ chuyên ngành, tên hàm, câu lệnh, từ khóa tiếng Anh chuẩn).

THÔNG TIN CHƯƠNG ĐƯỢC GIAO:
- domain_slug: <domain_slug>
- book_slug: <book_slug>
- chapter_id: <chapter_id>
- chapter_number: <chapter_number>
- chapter_slug: <chapter_slug>
- chapter_title: <chapter_title>

QUY TRÌNH BẮT BUỘC:
Bước 1 — Lập bản đồ kiến thức (Coverage Audit):
- Đọc từ trang đầu đến trang cuối của file PDF chương được giao (nếu chương dài > 40 trang, chia thành từng đoạn 15-20 trang để đọc kỹ, tuyệt đối không bỏ qua phần giữa hoặc cuối chương).
- Liệt kê TẤT CẢ các mục, bài toán/recipe, khái niệm, công thức, cú pháp, nguyên lý, ngoại lệ (edge cases), lưu ý hiệu năng/bảo mật và các cặp so sánh (A vs B).
- Tự xác định số lượng câu hỏi Quiz và số lượng Flashcard sao cho BAO PHỦ 100% bản đồ kiến thức trên (chương ngắn thì ít nhưng cô đọng; chương dài/nhiều kỹ thuật thì phải đủ nhiều để KHÔNG bỏ sót bất kỳ mục nào; tuyệt đối không bịa thêm hay lặp ý chỉ để kéo dài).

Bước 2 — Thiết kế Quiz chất lượng cao (tối ưu cho hiểu sâu & nhớ lâu):
- Kết hợp hợp lý `single_choice` (~70-80%) và `multi_select` (~20-30%, chỉ dùng khi thực sự có từ 2 ý đúng độc lập trở lên).
- Phân bổ câu hỏi ở cả 3 mức độ:
  1. Hiểu bản chất / Khái niệm / Cú pháp chuẩn.
  2. Tình huống áp dụng thực tế (cho bối cảnh/đoạn code/dữ liệu ngắn → hỏi cách giải đúng hoặc kết quả trả về).
  3. Bẫy thường gặp & Edge cases (NULL, thứ tự thực thi, giới hạn, trade-off, lỗi sai kinh điển).
- Quy tắc viết 4 lựa chọn (`a`, `b`, `c`, `d`):
  - Các phương án nhiễu phải hợp lý, có tính phân biệt (những lỗi người học hay nhầm thật).
  - KHÔNG dùng lựa chọn lười biếng kiểu "Tất cả các đáp án trên", "Cả A và B đều đúng", "Không có đáp án nào đúng".
  - Độ dài 4 lựa chọn tương đương nhau để không làm lộ đáp án đúng.
  - Đảo đều vị trí đáp án đúng (`a`, `b`, `c`, `d`), không dồn vào một chữ cái.
- Trường `explanation`: giải thích ngắn gọn, rõ ràng tại sao đáp án đúng là đúng VÀ vì sao các phương án nhiễu dễ nhầm lại sai. **An toàn bản quyền:** Diễn đạt 100% bằng ngôn từ và bối cảnh ví dụ mới (tuyệt đối không copy-paste nguyên văn câu hỏi cuối chương hoặc trích đoạn/bảng dữ liệu dài từ sách gốc); ở cuối `explanation`, nếu tài liệu có đánh số mục rõ ràng thì ghi thêm thẻ tham chiếu ngắn (ví dụ: `Tham chiếu: Chương 3 – Mục 3.4`).

Bước 3 — Thiết kế Flashcard chuẩn Active Recall:
- Mỗi thẻ chỉ tập trung vào ĐÚNG 1 đơn vị kiến thức (1 công thức, 1 cú pháp, 1 quy tắc, hoặc 1 cặp so sánh "X vs Y").
- `front_text`: Ngắn gọn, khơi gợi trí nhớ chủ động (tên khái niệm, cú pháp cần nhớ công dụng, hoặc câu hỏi ngắn "Khi nào dùng X thay vì Y?").
- `back_text`: Câu trả lời súc tích, chính xác, kèm 1 ví dụ siêu ngắn hoặc quy tắc nhớ nhanh nếu có.
- `hint`: Gợi ý 2–6 từ (không làm lộ đáp án).
- Phủ hết mọi khái niệm/cú pháp/bẫy cốt lõi trong chương.

Bước 4 — Xuất đúng 2 file JSON cho chương này:
- File 1: `out/<chapter_slug>/meta.json`
{
  "domain_slug": "<domain_slug>",
  "book_slug": "<book_slug>",
  "chapter": {
    "id": "<chapter_id>",
    "chapter_number": <chapter_number>,
    "slug": "<chapter_slug>",
    "title": "<chapter_title>",
    "summary": "Tóm tắt súc tích 1-2 câu về toàn bộ nội dung trọng tâm của chương.",
    "questionCount": <đúng bằng questions.length>,
    "flashcardCount": <đúng bằng flashcards.length>
  }
}

- File 2: `out/chapters/<chapter_id>.json`
{
  "chapter_id": "<chapter_id>",
  "questions": [
    {
      "id": "<uuid-v4-riêng>",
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
      "id": "<uuid-v4-riêng>",
      "chapter_id": "<chapter_id>",
      "front_text": "...",
      "back_text": "...",
      "hint": "...",
      "order_index": 1
    }
  ]
}
--- KẾT THÚC PROMPT SUBAGENT ---

====================================================================
GIAI ĐOẠN 3 — KIỂM ĐỊNH CHẤT LƯỢNG (QUALITY GATE) & ĐÓNG GÓI .ZIP
====================================================================
1. Viết và chạy 1 script Python kiểm tra TẤT CẢ các file output của mọi Subagent:
   - Parse JSON hợp lệ UTF-8 (không trailing comma, không markdown fence).
   - Mọi `chapter_id`, `question.id`, `flashcard.id` đều là UUID v4 hợp lệ và KHÔNG trùng lặp trên toàn bộ cuốn sách.
   - `chapter_id` khớp nhau giữa `meta.json`, `<chapter_id>.json`, từng question và từng flashcard.
   - `questionCount === len(questions)` và `flashcardCount === len(flashcards)` (và không chương nào bị rỗng `0` câu).
   - Mỗi câu hỏi có đủ 4 options (`a`, `b`, `c`, `d`); `single_choice` có đúng 1 đáp án; `multi_select` có >= 2 đáp án; không chứa cụm từ cấm ("tất cả các đáp án", "cả a và b", "không có đáp án nào").
   - `order_index` đánh số liên tục `1, 2, 3, ...`.
   - Nếu chương nào lỗi validation hoặc quá sơ sài so với số trang của chương đó → yêu cầu đúng Subagent của chương đó sửa/bổ sung lại trước khi đóng gói.

2. Tạo file `book_manifest.json` tổng hợp toàn sách:
{
  "domain_slug": "<domain_slug>",
  "book_slug": "<book_slug>",
  "chapters": [ <mảng các object chapter từ meta.json của từng chương, sắp xếp theo chapter_number tăng dần> ]
}

3. Nén `book_manifest.json` và thư mục `chapters/<chapter_id>.json` thành ĐÚNG 1 file `<book_slug>-complete.zip`.

4. Trả về cho tôi:
   - Bảng tổng kết từng chương: `chapter_number` | `chapter_title` | Số trang PDF | Số câu Quiz | Số Flashcard | Các mảng kiến thức đã bao phủ.
   - Link tải trực tiếp file `<book_slug>-complete.zip`.
```

