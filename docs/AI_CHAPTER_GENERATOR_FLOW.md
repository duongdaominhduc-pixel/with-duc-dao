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
- chapter_slug: [bắt buộc bắt đầu bằng ch-XX- với 2 chữ số, chỉ gồm a-z, 0-9, dấu gạch ngang, ví dụ: ch-01-introduction-to-data, ch-02-sorting-query-results]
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

Bước 4 — Thiết kế Reading Lab (IELTS Academic Reading Style):
1. **Passage:** Viết bài đọc MỚI HOÀN TOÀN bằng tiếng Anh học thuật/kỹ thuật (500–700 từ), chia thành 4–5 đoạn có nhãn `A`, `B`, `C`, `D` (có thể thêm `E`). Tổng hợp trung thực kiến thức trọng tâm của chương theo mạch lập luận chặt chẽ; tuyệt đối không copy-paste nguyên văn sách gốc.
2. **Tự chọn đúng 3 dạng câu hỏi IELTS** dựa trên Bản đồ kiến thức ở Bước 1, tránh lặp máy móc và tạo tổng cộng 10–13 câu. Ghi đúng ba `question_type` khác nhau vào `selected_types`, ghi một câu lý do trong `selection_rationale`, và đánh `order_index` liên tục `1..N` trên toàn bộ các section:
   - Chương quy trình / thứ tự thực thi / pipeline → ưu tiên `flow_chart_completion`, `matching_sentence_endings`, `tfng`.
   - Chương so sánh nhiều hàm / công cụ / chỉ số → ưu tiên `table_completion`, `matching_features`, `short_answer`.
   - Chương tư duy / nguyên lý / trade-off / quan điểm → ưu tiên `ynng`, `matching_headings`, `multiple_choice` (hoặc `multiple_choice_multi`).
   - Chương tổng quan khái niệm & ngoại lệ → ưu tiên `matching_headings`, `note_completion` (hoặc `summary_completion`), `matching_information`.
   - Chương có kiến trúc / sơ đồ phân tầng rõ → có thể dùng `diagram_label_completion` (kèm `diagram_svg` tối giản đánh số `1`, `2`, `3`...).
3. **Dùng đúng discriminated union trong `src/types/reading.ts`:** `choice` (`multiple_choice`, `multiple_choice_multi`, `tfng`, `ynng`), `matching` (`matching_headings`, `matching_information`, `matching_features`, `matching_sentence_endings`), `text_gap` (`sentence_completion`, `summary_completion`, `note_completion`, `short_answer`), `structured_gap` (`table_completion`, `flow_chart_completion`) và `diagram_label` (`diagram_label_completion`). `selected_types` phải chứa đúng ba giá trị `question_type` khác nhau, không phải tên engine (`choice`, `matching`, ...), và phải trùng với ba `sections[].question_type`.
4. **Tuân thủ chính xác shape của từng engine:**
   - Mọi section có `id`, `engine`, `question_type`, `instruction`.
   - `choice`: `items[]`; mỗi item có `id`, `order_index`, `prompt`, `options[{id,text}]`, `correct_option_ids`, `evidence`, `explanation`.
   - `matching`: `allow_reuse`, `shared_options[{id,text}]`, `items[]`; mỗi item có `id`, `order_index`, `prompt`, `correct_option_id`, `evidence`, `explanation`. Mỗi `correct_option_id` phải tồn tại trong `shared_options`.
   - `text_gap`: `max_words`, `allow_numbers`, `blocks[]` (mỗi block dùng một hoặc nhiều trường `heading`, `bullets`, `body`), `gaps[]`; `word_bank[{id,text}]` là tùy chọn.
   - `structured_gap`: `max_words`, `allow_numbers`, `gaps[]` và **đúng một** trong `table: { "headers": string[], "rows": string[][] }` hoặc `flow_steps: [{ "step_title"?: string, "body": string }]`.
   - `diagram_label`: `max_words`, `diagram_svg` (SVG tối giản, hợp lệ), `gaps[]`; `word_bank[{id,text}]` là tùy chọn. Giao diện hiển thị sơ đồ và các ô trả lời được đánh số theo `gap.order_index`.
   - Mỗi gap có `id`, `gap_key`, `order_index`, `accepted_answers` (mảng không rỗng), `evidence`, `explanation`. Không thêm field ngoài interface.
5. **Evidence và giải thích:** Mọi item/gap phải có `evidence: { "paragraph": "...", "quote": "..." }`; nhãn đoạn phải tồn tại, quote ngắn phải xuất hiện nguyên văn và nên là một cụm/câu hoàn chỉnh, không cắt giữa từ. Mọi `explanation` viết bằng tiếng Việt, giải thích đáp án đúng và bẫy suy diễn nếu có.
6. **Gap và template:** Với `text_gap` và `structured_gap`, placeholder `{{gap_1}}`, `{{gap_2}}`... trong `blocks.body`, `blocks.bullets`, `table.rows` hoặc `flow_steps.body` phải khớp một-một với `gap_key` trong section tương ứng; không có gap thừa hoặc placeholder thiếu gap. Các section điền từ phải có `max_words` và `accepted_answers`; `text_gap` và `structured_gap` phải có `allow_numbers`.
   - Riêng `diagram_label`, **không** đặt placeholder trong `diagram_svg`: SVG được hiển thị như sơ đồ tĩnh, còn giao diện tạo ô trả lời riêng theo từng gap. Đánh số vị trí trên sơ đồ khớp với thứ tự `gaps[].order_index`; vẫn khai báo `gap_key` cho từng gap. Interface `diagram_label` không có `allow_numbers`, không tự ý thêm field này.
7. **Không dùng schema Reading cũ:** Không xuất `reading.questions`, `paragraphs` dạng object map, `correct_matches`, `word_limit`, `structure` hoặc `passage_with_gaps`. Dùng `paragraphs: [{ "label": "A", "text": "..." }]`, `sections`, `items`/`gaps`, `table`/`flow_steps` và `blocks` theo đúng shape trên.
8. Mọi ID của Reading (`reading.id`, `section.id`, `item.id`, `gap.id`) phải là UUID v4 duy nhất, không trùng với bất kỳ ID nào khác trong chương hoặc cuốn sách.

Bước 5 — Xuất đúng 1 file JSON tự mô tả tên `<chapter_slug>.json` (hoặc 1 file ZIP chỉ chứa JSON này ở thư mục gốc), đặt tại `public/data/books/<book_slug>/chapters/<chapter_slug>.json`.

YÊU CẦU ĐỊNH DẠNG & XUẤT FILE (BẮT BUỘC CHÍNH XÁC 100%):
1. Sinh 1 UUID v4 hợp lệ làm `chapter_id` (đúng format `xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx`, chữ thường).
2. Sinh UUID v4 riêng, không trùng nhau cho từng `question.id` và `flashcard.id`.
3. File được xuất ở Bước 5 phải đúng tên `<chapter_slug>.json` (hoặc `<chapter_slug>.zip` chứa file đó ở thư mục gốc) để đặt trực tiếp vào `public/data/books/<book_slug>/chapters/`:

4. Schema `<chapter_slug>.json` (đoạn `reading` dưới đây rút gọn để minh họa cấu trúc; file xuất thực tế vẫn phải đạt đủ số từ, số câu và validation):
{
  "chapter_id": "<chapter_id>",
  "chapter_number": <số nguyên>,
  "slug": "<chapter_slug>",
  "title": "<chapter_title>",
  "summary": "Tóm tắt súc tích 1-2 câu về toàn bộ nội dung trọng tâm của chương.",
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
  ],
  "reading": {
    "id": "11111111-1111-4111-8111-111111111111",
    "title": "A Short Passage on Reliable Data Pipelines",
    "word_count": 550,
    "estimated_minutes": 9,
    "selected_types": ["tfng", "matching_headings", "summary_completion"],
    "selection_rationale": "Ba dạng này kiểm tra thông tin trực tiếp, ý chính đoạn và khả năng tổng hợp quy trình.",
    "paragraphs": [
      { "label": "A", "text": "The pipeline validates each record before transformation." },
      { "label": "B", "text": "A final audit removes records with unresolved keys." },
      { "label": "C", "text": "Missing measurements are stored as an unknown state." },
      { "label": "D", "text": "Analysts review the output after processing." }
    ],
    "sections": [
      {
        "id": "22222222-2222-4222-8222-222222222222",
        "engine": "choice",
        "question_type": "tfng",
        "instruction": "Do the statements agree with the passage?",
        "items": [{
          "id": "33333333-3333-4333-8333-333333333333",
          "order_index": 1,
          "prompt": "Records are validated before transformation.",
          "options": [
            { "id": "TRUE", "text": "TRUE" },
            { "id": "FALSE", "text": "FALSE" },
            { "id": "NOT GIVEN", "text": "NOT GIVEN" }
          ],
          "correct_option_ids": ["TRUE"],
          "evidence": { "paragraph": "A", "quote": "validates each record before transformation" },
          "explanation": "Thông tin được nêu trực tiếp trong đoạn A."
        }]
      },
      {
        "id": "44444444-4444-4444-8444-444444444444",
        "engine": "matching",
        "question_type": "matching_headings",
        "instruction": "Choose the best heading for paragraph B.",
        "allow_reuse": false,
        "shared_options": [{ "id": "i", "text": "Removing unresolved records" }],
        "items": [{
          "id": "55555555-5555-4555-8555-555555555555",
          "order_index": 2,
          "prompt": "Paragraph B",
          "correct_option_id": "i",
          "evidence": { "paragraph": "B", "quote": "removes records with unresolved keys" },
          "explanation": "Đoạn B tập trung vào bước loại bỏ bản ghi chưa xử lý được khóa."
        }]
      },
      {
        "id": "66666666-6666-4666-8666-666666666666",
        "engine": "text_gap",
        "question_type": "summary_completion",
        "instruction": "Complete the summary using no more than two words.",
        "max_words": 2,
        "allow_numbers": false,
        "blocks": [{ "body": "A missing measurement is stored as an {{gap_1}} state." }],
        "gaps": [{
          "id": "77777777-7777-4777-8777-777777777777",
          "gap_key": "gap_1",
          "order_index": 3,
          "accepted_answers": ["unknown"],
          "evidence": { "paragraph": "C", "quote": "stored as an unknown state" },
          "explanation": "Đoạn C mô tả giá trị thiếu bằng trạng thái unknown."
        }]
      }
    ]
  }
}

Contract của `ChapterReadingData`/`ReadingSection` phải khớp `src/types/reading.ts`: Reading có đủ `id`, `title`, `word_count`, `estimated_minutes`, `selected_types`, `selection_rationale`, `paragraphs` và `sections`; `paragraphs` là mảng `ReadingParagraph`. Trong `text_gap`, mỗi block phải có nội dung ở `body` hoặc `bullets` (có thể kèm `heading`). Trong `structured_gap`, chỉ cung cấp `table` hoặc `flow_steps` phù hợp với dạng câu hỏi; không xuất cả hai. Với `diagram_label`, sơ đồ đánh số và các gap tạo thành các ô trả lời riêng, không dùng placeholder trong SVG. Không phát sinh schema legacy hoặc field ngoài TypeScript interface.

5. Tự kiểm tra (Validation) trước khi xuất file:
   - JSON hợp lệ 100% (UTF-8, không markdown fence bên trong file, không trailing comma).
   - Mọi `chapter_id` ở root, từng question và từng flashcard phải giống hệt nhau.
   - `single_choice` có đúng 1 phần tử trong `correct_option_ids`; `multi_select` có >= 2 phần tử.
   - `order_index` của Quiz và Flashcard đánh số liên tục `1, 2, 3, ...`.
   - Không có kiến thức nào trong tài liệu chương bị bỏ sót.
   - `reading.paragraphs` có 4–5 đoạn được gắn nhãn; `reading.sections` có đúng 3 `question_type` khác nhau và trùng với `selected_types`.
   - Passage dài 500–700 từ và `word_count` khớp số từ thực tế (không tính nhãn đoạn).
   - Tổng câu Reading là 10–13; tính mỗi `item` của engine `choice`/`matching` và mỗi `gap` của ba engine còn lại; `order_index` liên tục `1..N` trên toàn bộ Reading.
   - `reading.id`, mọi `section.id`, `item.id` và `gap.id` là UUID v4 hợp lệ, không trùng nhau; không trùng với UUID của chapter, Quiz hoặc Flashcard.
   - Với `text_gap`/`structured_gap`, mỗi placeholder `{{gap_X}}` trong `blocks.body`, `blocks.bullets`, `table.rows`, `flow_steps.body` khớp đúng một `gap_key` trong section tương ứng; không có gap thừa hoặc placeholder thiếu gap. `diagram_label` không dùng placeholder trong SVG mà dùng sơ đồ đánh số và các gap riêng theo `order_index`.
   - `evidence.paragraph` trỏ tới đoạn tồn tại và toàn bộ `evidence.quote` xuất hiện nguyên văn trong đoạn tương ứng.

ĐẦU RA CHO TÔI:
- Trình bày bảng tổng kết: Số câu hỏi Quiz, Số Flashcard, Số câu Reading, 3 dạng IELTS đã chọn, và các mục kiến thức đã được bao phủ.
- Cung cấp link tải trực tiếp file `<chapter_slug>.json` (hoặc `<chapter_slug>.zip`).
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
   - Cấp sẵn `chapter_id` (UUID v4) và `chapter_slug` chuẩn **`ch-XX-<ten-chuong>`** (2 chữ số: `ch-01-...`, `ch-02-...`, ..., `ch-10-...`) cho từng chương.
2. **Giai đoạn 2 — Subagents song song (1 Subagent = 1 Chương)**:
   - Mỗi Subagent nhận đúng 1 file `ch-XX.pdf` + thông tin chương, chạy quy trình **Coverage Audit → Quiz 3 mức độ → Flashcard Active Recall → Reading Lab**, rồi xuất **đúng 1 file JSON tự mô tả**: `chapters/<chapter_slug>.json` (ví dụ `chapters/ch-01-introduction-to-data.json`).
3. **Giai đoạn 3 — Orchestrator (Kiểm tra & Đóng gói 1 file `.zip` duy nhất)**:
   - Kiểm tra schema JSON, UUID, `question_type`, `correct_option_ids`, Reading Lab và khớp tên file `ch-XX-<slug>.json`; nếu có lỗi, yêu cầu đúng Subagent của chương đó sửa trước khi đóng gói.
   - Nén toàn bộ thư mục `chapters/` (kèm `book.json` nếu là sách mới) thành **1 file `<book_slug>-complete.zip`** để giải nén thẳng vào `public/data/books/<book_slug>/` rồi chạy `npm run sync-data`:

```text
<book_slug>-complete.zip
├── book.json                                  (nếu là sách mới)
└── chapters/
    ├── ch-01-introduction-to-data.json
    ├── ch-02-summarizing-data.json
    └── ...
```

---

### Prompt chuẩn cho Orchestrator (Khi bạn đưa nguyên PDF 1 cuốn sách)

```text
Hãy đóng vai Orchestrator (Điều phối viên trưởng) & Chuyên gia Thiết kế Học liệu (Instructional Designer).
Tôi đính kèm file PDF toàn bộ một cuốn sách. Nhiệm vụ của bạn là điều phối quy trình trích xuất TOÀN BỘ cuốn sách thành bộ Quiz + Flashcard + Reading Lab chất lượng cao, chia việc cho các Subagent (`1 Subagent = 1 Chương`), kiểm định chất lượng tự động và đóng gói thành ĐÚNG 1 file `<book_slug>-complete.zip` khớp chuẩn thư mục `public/data/books/<book_slug>/`.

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
   - `chapter_slug` (BẮT BUỘC đúng mẫu `ch-XX-<slug-tieng-anh>` với số thứ tự 2 chữ số, chỉ gồm `a-z`, `0-9`, `-`, ví dụ `ch-01-retrieving-records`, `ch-10-working-with-ranges`)
   - `chapter_title` (ví dụ `Chương 1: Retrieving Records (Truy vấn cơ bản)`)
   - `chapter_id`: 1 UUID v4 hợp lệ, duy nhất (`xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx`, chữ thường).

====================================================================
GIAI ĐOẠN 2 — CHIA SUBAGENT XỬ LÝ SONG SONG (1 SUBAGENT = 1 CHƯƠNG)
====================================================================
Với MỖI chương, hãy khởi tạo 1 Subagent độc lập, chỉ giao đúng file `raw_chapters/ch-XX.pdf` của chương đó kèm ĐẦY ĐỦ chỉ dẫn sau đây (không rút gọn):

--- BẮT ĐẦU PROMPT GIAO CHO MỖI SUBAGENT ---
Bạn là Chuyên gia Thiết kế Học liệu & Khảo thí (Instructional Designer). Hãy đọc TOÀN BỘ file `ch-XX.pdf` được giao và tạo dữ liệu Quiz + Flashcard bằng tiếng Việt (giữ nguyên các thuật ngữ chuyên ngành, tên hàm, câu lệnh, từ khóa tiếng Anh chuẩn), cùng một Reading Lab theo phong cách IELTS Academic Reading.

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

Bước 4 — Thiết kế Reading Lab (IELTS Academic Reading Style):
- Viết Passage MỚI HOÀN TOÀN bằng tiếng Anh học thuật/kỹ thuật (500–700 từ), chia thành 4–5 đoạn có nhãn `A`, `B`, `C`, `D` (có thể thêm `E`). Tổng hợp trung thực kiến thức chương theo mạch lập luận chặt chẽ, tuyệt đối không copy-paste nguyên văn sách gốc.
- Dựa trên Coverage Audit ở Bước 1, tự chọn đúng 3 `question_type` khác nhau phù hợp nhất (tránh lặp máy móc), tổng cộng 10–13 câu Reading. Ghi đúng ba dạng vào `selected_types`, một câu lý do vào `selection_rationale`, và đánh `order_index` liên tục `1..N` trên toàn bộ các section.
- Ma trận gợi ý: chương quy trình / thứ tự thực thi / pipeline → `flow_chart_completion`, `matching_sentence_endings`, `tfng`; chương so sánh nhiều hàm / công cụ / chỉ số → `table_completion`, `matching_features`, `short_answer`; chương tư duy / nguyên lý / trade-off / quan điểm → `ynng`, `matching_headings`, `multiple_choice` (hoặc `multiple_choice_multi`); chương tổng quan khái niệm & ngoại lệ → `matching_headings`, `note_completion` (hoặc `summary_completion`), `matching_information`; chương có kiến trúc / sơ đồ phân tầng rõ → có thể dùng `diagram_label_completion` kèm `diagram_svg` tối giản đánh số `1`, `2`, `3`...
- `reading` phải khớp `ChapterReadingData`: đủ `id`, `title`, `word_count`, `estimated_minutes`, `selected_types`, `selection_rationale`, `paragraphs` và `sections`; `paragraphs` là mảng `{ "label": "A", "text": "..." }`, không phải object map. Không xuất schema cũ `reading.questions`.
- Dùng đúng 5 engine và `question_type` trong `src/types/reading.ts`: `choice` (`multiple_choice`, `multiple_choice_multi`, `tfng`, `ynng`); `matching` (`matching_headings`, `matching_information`, `matching_features`, `matching_sentence_endings`); `text_gap` (`sentence_completion`, `summary_completion`, `note_completion`, `short_answer`); `structured_gap` (`table_completion`, `flow_chart_completion`); `diagram_label` (`diagram_label_completion`). `selected_types` chứa đúng ba `question_type` khác nhau, không phải tên engine, và trùng với ba `sections[].question_type`.
- Shape section theo đúng engine: mọi section có `id`, `engine`, `question_type`, `instruction`; `choice` có `items[{id,order_index,prompt,options[{id,text}],correct_option_ids,evidence,explanation}]`; `matching` có `allow_reuse`, `shared_options[{id,text}]`, `items[{id,order_index,prompt,correct_option_id,evidence,explanation}]`; mọi `correct_option_id` phải thuộc `shared_options`.
- `text_gap` có `max_words`, `allow_numbers`, `blocks[]` (block có `body` hoặc `bullets`, có thể kèm `heading`), `gaps[]`, tùy chọn `word_bank[{id,text}]`. `structured_gap` có `max_words`, `allow_numbers`, `gaps[]` và đúng một trong `table:{headers:string[],rows:string[][]}` hoặc `flow_steps[{step_title?,body}]`. `diagram_label` có `max_words`, `diagram_svg`, `gaps[]`, tùy chọn `word_bank[{id,text}]`; không thêm `allow_numbers`.
- Mỗi item/gap cần `evidence:{paragraph,quote}` và `explanation` bằng tiếng Việt. Quote phải xuất hiện nguyên văn trong đoạn được nêu, ưu tiên trích nguyên cụm/câu và không cắt giữa từ. Gap có `id`, `gap_key`, `order_index`, `accepted_answers` không rỗng.
- Với `text_gap`/`structured_gap`, placeholder `{{gap_X}}` trong `blocks.body`, `blocks.bullets`, `table.rows`, `flow_steps.body` phải khớp một-một với `gap_key` của section; mọi gap đều được tham chiếu và không có placeholder thiếu gap. Các engine gap có `max_words`; `text_gap`/`structured_gap` có thêm `allow_numbers`.
- Riêng `diagram_label`, SVG là sơ đồ tĩnh được đánh số, giao diện tạo ô trả lời riêng theo `gaps[].order_index`; không đặt placeholder trong SVG. Không dùng các field legacy như `correct_matches`, `word_limit`, `structure` hoặc `passage_with_gaps`, và không thêm field ngoài interface.
- Mọi ID Reading (`reading.id`, `section.id`, `item.id`, `gap.id`) phải là UUID v4 duy nhất, không trùng với bất kỳ ID nào khác trong chương hoặc cuốn sách.

Bước 5 — Xuất đúng 1 file JSON tự mô tả tại `out/chapters/<chapter_slug>.json` (ví dụ `out/chapters/ch-01-retrieving-records.json`):
{
  "chapter_id": "<chapter_id>",
  "chapter_number": <chapter_number>,
  "slug": "<chapter_slug>",
  "title": "<chapter_title>",
  "summary": "Tóm tắt súc tích 1-2 câu về toàn bộ nội dung trọng tâm của chương.",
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
  ],
  "reading": {
    "id": "<uuid-v4>",
    "title": "<passage title>",
    "word_count": 550,
    "estimated_minutes": 9,
    "selected_types": ["tfng", "matching_headings", "summary_completion"],
    "selection_rationale": "Lý do chọn đúng ba dạng câu hỏi.",
    "paragraphs": [
      { "label": "A", "text": "<academic English paragraph>" },
      { "label": "B", "text": "<academic English paragraph>" },
      { "label": "C", "text": "<academic English paragraph>" },
      { "label": "D", "text": "<academic English paragraph>" }
    ],
    "sections": []
  }
}
Lưu ý: schema trên chỉ minh họa hình dạng trường `reading`; không xuất `sections` rỗng. File cuối phải có 3 dạng khác nhau và đủ 10–13 câu Reading.
--- KẾT THÚC PROMPT SUBAGENT ---

====================================================================
GIAI ĐOẠN 3 — KIỂM ĐỊNH CHẤT LƯỢNG (QUALITY GATE) & ĐÓNG GÓI .ZIP
====================================================================
1. Viết và chạy 1 script Python kiểm tra TẤT CẢ các file `out/chapters/<chapter_slug>.json` của mọi Subagent:
   - Tên file đúng chuẩn `ch-XX-<slug>.json` (2 chữ số, khớp với trường `slug` và `chapter_number` bên trong).
   - Parse JSON hợp lệ UTF-8 (không trailing comma, không markdown fence).
   - Mọi `chapter_id`, `question.id`, `flashcard.id`, `reading.id`, `section.id`, `item.id` và `gap.id` đều là UUID v4 hợp lệ và KHÔNG trùng lặp trên toàn bộ cuốn sách.
   - `chapter_id` khớp nhau giữa root, từng question và từng flashcard.
   - `questions` và `flashcards` đều khác rỗng; mỗi câu hỏi có đủ 4 options (`a`, `b`, `c`, `d`); `single_choice` có đúng 1 đáp án; `multi_select` có >= 2 đáp án; không chứa cụm từ cấm ("tất cả các đáp án", "cả a và b", "không có đáp án nào").
   - `order_index` của Quiz và Flashcard đánh số liên tục `1, 2, 3, ...`.
   - Reading: `paragraphs` có 4–5 đoạn; `sections` có đúng 3 `question_type` khác nhau, khớp với ba mục trong `selected_types`; tổng số câu là 10–13 (đếm từng `item` của `choice`/`matching`, từng `gap` của `text_gap`/`structured_gap`/`diagram_label`).
   - Passage dài 500–700 từ và `word_count` khớp số từ thực tế (không tính nhãn đoạn).
   - `order_index` của mọi Reading item/gap đánh liên tục `1..N` trên toàn bộ các section; mọi section, item và gap có UUID v4 duy nhất, không trùng với UUID nào khác của chương hoặc cuốn sách.
   - Với mọi template của `text_gap`/`structured_gap` chứa `{{gap_X}}` (`blocks.body`, `blocks.bullets`, `table.rows`, `flow_steps.body`), mỗi placeholder khớp đúng một `gap_key` trong section; không có gap không được tham chiếu hoặc placeholder chưa khai báo. `diagram_label` là ngoại lệ: sơ đồ dùng nhãn số, các ô trả lời lấy từ `gaps`.
   - Mỗi gap có `max_words`/`accepted_answers`; `text_gap` và `structured_gap` có thêm `allow_numbers`, còn `diagram_label` không được có field này. `diagram_svg` phải có nhãn đánh số khớp `gaps[].order_index`.
   - `evidence.paragraph` trỏ đến nhãn đoạn tồn tại và `evidence.quote` xuất hiện nguyên văn trong đoạn tương ứng; ưu tiên trích dẫn nguyên cụm/câu, không bị cắt giữa từ.
   - Nếu chương nào lỗi validation hoặc quá sơ sài so với số trang của chương đó → yêu cầu đúng Subagent của chương đó sửa/bổ sung lại trước khi đóng gói.

2. Nén thư mục `chapters/` (chứa các file `ch-XX-<slug>.json`) thành ĐÚNG 1 file `<book_slug>-complete.zip`.

3. Trả về cho tôi:
   - Bảng tổng kết từng chương: `chapter_number` | `chapter_slug` | `chapter_title` | Số trang PDF | Số câu Quiz | Số Flashcard | **Số câu Reading** | **3 dạng IELTS đã chọn** | Các mảng kiến thức đã bao phủ.
   - Link tải trực tiếp file `<book_slug>-complete.zip`.
```

