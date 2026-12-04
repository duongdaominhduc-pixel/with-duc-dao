# Flow tạo học liệu ngoại ngữ từ PDF trọn quyển

Quy trình này dành cho một cuốn sách PDF dạy hoặc học **tiếng Anh, tiếng Đức hoặc tiếng Nhật**. AI đọc toàn bộ PDF, chia nội dung theo chương, tạo Quiz + Flashcard bám sát nguồn và đóng gói thành một file ZIP có thể import vào mục **Ngôn ngữ** của WithĐứcĐào.

> Chỉ dùng tài liệu bạn có quyền xử lý. Không chép nguyên văn bài đọc, bài tập, đáp án, bảng dài hoặc đoạn giải thích từ sách vào dữ liệu sinh ra. Hãy diễn đạt lại và tự tạo ví dụ ngắn mới; nếu PDF mờ, thiếu trang hoặc không đọc được, phải báo rõ, không tự đoán.

## 1. Phân loại ngôn ngữ

`language_slug` là trường bắt buộc trong `book.json`:

| Ngôn ngữ | `language_slug` |
|---|---|
| Tiếng Anh | `english` |
| Tiếng Đức | `german` |
| Tiếng Nhật | `japanese` |

`book.json` của sách ngôn ngữ không có `domain_slug`. Các chapter vẫn dùng schema dữ liệu hiện có (`questions` và `flashcards`); `npm run sync-data` ghi sách vào catalog tĩnh và tự phân loại vào đúng kệ ngôn ngữ.

## 2. Flow tổng thể cho một PDF

Với PDF trọn quyển dài, dùng một Orchestrator điều phối và một worker cho mỗi chương để giảm nguy cơ quá tải ngữ cảnh:

1. **Kiểm kê nguồn:** đọc metadata, mục lục/bookmarks, số trang PDF thực tế và số trang in; ghi nhận trang xoay, trang scan/OCR kém, phụ lục và phần bài tập. Đối chiếu offset trước khi cắt.
2. **Lập bản đồ sách:** liệt kê chương theo đúng thứ tự trong sách, tiêu đề gốc, khoảng trang PDF và trang in (nếu xác định được), chủ điểm/ngữ pháp/kỹ năng chính, mã chương và slug.
3. **Chia PDF:** cắt thành `raw_chapters/ch-01.pdf`, `raw_chapters/ch-02.pdf`, ... bằng `pypdf` hoặc PyMuPDF. Nếu chương dài hơn 40 trang, chia thành các đoạn nhỏ để đọc lần lượt, sau đó hợp nhất coverage map trước khi sinh nội dung.
4. **Sinh theo chương:** giao đúng PDF và metadata của chương cho worker. Mỗi worker chỉ xuất một JSON chương; không để worker tự thay `chapter_id`, slug hoặc số chương đã được Orchestrator cấp.
5. **Kiểm định:** kiểm tra toàn bộ JSON, UUID, đáp án, ID trùng, thứ tự, số liệu coverage và mức độ bám nguồn. Sửa hoặc chạy lại đúng chương lỗi; không âm thầm bỏ chương.
6. **Đóng gói:** tạo đúng một `<book_slug>-complete.zip` chứa `book.json` và `chapters/*.json` ở đúng cấu trúc import bên dưới.

Nếu PDF không có mục lục đáng tin cậy, yêu cầu Orchestrator dò tiêu đề chương từ nội dung và đánh dấu các ranh giới chưa chắc chắn để người dùng xác nhận trước khi chia file. Không gộp nhiều chương vào một file JSON.

## 3. Prompt Orchestrator

Đính kèm PDF trọn quyển và dùng prompt sau. Điền metadata đã biết; không tự bịa tác giả, cấp độ, ISBN hoặc nội dung thiếu.

```text
Bạn là Orchestrator tạo học liệu ngoại ngữ từ sách PDF.
Hãy xử lý toàn bộ PDF được đính kèm thành bộ Quiz và Flashcard theo từng chương, sau đó trả về đúng một file ZIP import được vào WithĐứcĐào.

METADATA SÁCH:
- language_slug: [english | german | japanese]
- book_slug: [slug chữ thường, số và dấu gạch ngang]
- book_title: [tên sách đúng theo nguồn]
- author: [tác giả nếu xác minh được, nếu không để chuỗi rỗng]
- level: [chỉ ghi cấp CEFR/JLPT nếu PDF nêu rõ; nếu không, ghi "unspecified" trong báo cáo, không tự gắn nhãn]
- cover: [đường dẫn ảnh bìa nếu đã có; nếu chưa có thì bỏ trường cover]

QUY TRÌNH KHÔNG ĐƯỢC BỎ QUA

GIAI ĐOẠN A — ĐỌC PDF VÀ LẬP BẢN ĐỒ CHƯƠNG
1. Kiểm tra số trang, mục lục/bookmarks, tiêu đề chương, phụ lục và chất lượng OCR. Đối chiếu số trang in với chỉ số trang PDF, ghi offset nếu có.
2. Liệt kê mọi chương học có nội dung. Bỏ bìa, trang bản quyền, mục lục và index; giữ phần ôn tập/phụ lục nếu có kiến thức cần học.
3. Với từng chương, ghi: chapter_number, chapter_title, chapter_slug theo mẫu ch-XX-<slug-khong-dau>, khoảng trang PDF, khoảng trang in (nếu xác định), và coverage map gồm từ vựng, mẫu câu/ngữ pháp, phát âm/chính tả, giao tiếp/đọc/viết và lỗi người học thường gặp — chỉ ghi những mảng thực sự có trong nguồn.
4. Xác nhận không có khoảng trang chưa đọc. Nếu PDF dài, cắt bằng pypdf/PyMuPDF; với chương >40 trang, chia thành từng phần 15–20 trang và tổng hợp coverage từ tất cả các phần.
5. Cấp trước chapter_id UUID v4 duy nhất cho mỗi chương. Không để worker tự đổi chapter_number, slug, title hoặc ID.

GIAI ĐOẠN B — SINH NỘI DUNG THEO CHƯƠNG
1. Mỗi worker nhận đúng một PDF chương, metadata chương và toàn bộ hướng dẫn ở mục "Prompt worker" phía dưới.
2. Yêu cầu mỗi worker trả về đúng một file JSON tự mô tả `<chapter_slug>.json`, không gộp chương và không tự tạo thêm chương.
3. Lưu kết quả vào `chapters/<chapter_slug>.json`. Nếu worker báo thiếu trang/OCR lỗi, dừng đóng gói và ghi rõ chương/trang cần xử lý lại.

GIAI ĐOẠN C — QUALITY GATE VÀ ZIP
1. Parse lại mọi JSON; kiểm tra UUID v4, chapter_id, slug/tên file, 4 lựa chọn, đáp án, loại câu hỏi, ID duy nhất và order_index liên tục.
2. Đối chiếu câu hỏi/thẻ với coverage map và PDF. Phát hiện chương thiếu mảng kiến thức, câu hỏi trùng, ví dụ vượt trình độ hoặc đáp án không được nguồn hỗ trợ; giao sửa lại đúng chương.
3. Kiểm tra danh sách chương đủ với PDF, không có file chương mồ côi hoặc thiếu.
4. Tạo đúng một ZIP có cấu trúc:
   <book_slug>-complete.zip
   ├── book.json
   └── chapters/
       ├── ch-01-<slug>.json
       └── ...
5. Báo cáo mọi giả định, trang OCR kém, trang không thể đọc, mục lục chưa chắc chắn, chương/phụ lục đã bỏ qua và kết quả kiểm định. Không tuyên bố "bao phủ 100%" nếu có phần nguồn không đọc được.

Chỉ cung cấp link ZIP sau khi kiểm tra file ZIP có thể mở và chứa đúng các file trên.
```

## 4. Prompt worker — một chương

Mỗi worker nhận đúng một file PDF chương và các giá trị đã cấp:

```text
Bạn là chuyên gia thiết kế học liệu ngoại ngữ. Đọc TOÀN BỘ PDF chương được giao và tạo đúng một JSON Quiz + Flashcard cho WithĐứcĐào. Không tự đổi metadata chương.

METADATA:
- language_slug: <english | german | japanese>
- book_slug: <book_slug>
- chapter_id: <UUID v4 đã cấp>
- chapter_number: <số thứ tự>
- chapter_slug: <ch-XX-slug đã cấp>
- chapter_title: <tiêu đề chương>
- source_pages: <khoảng trang PDF và số trang in nếu có>
- level: <cấp sách ghi rõ trong nguồn hoặc unspecified>

BƯỚC 1 — COVERAGE AUDIT
- Đọc từ đầu đến cuối file. Nếu file là một phần của chương dài, ghi nhớ phần được giao và chỉ kết luận coverage khi Orchestrator hợp nhất mọi phần.
- Lập danh sách các đơn vị kiến thức có trong chương: từ vựng/cụm từ, nghĩa và cách dùng, ngữ pháp/mẫu câu, hình thái/chính tả, phát âm nếu sách cung cấp, chức năng giao tiếp, lỗi thường gặp, ngoại lệ và ví dụ.
- Gắn mỗi đơn vị vào số trang nguồn để Orchestrator đối chiếu; số trang chỉ nằm trong báo cáo, không thêm trường ngoài schema JSON.
- Chỉ tạo câu hỏi từ nội dung có bằng chứng trong PDF. Không tự dạy thêm cấu trúc, nghĩa, ngoại lệ, phát âm hoặc cấp độ không được nguồn hỗ trợ.

BƯỚC 2 — THIẾT KẾ QUIZ
- Viết phần hướng dẫn/giải thích bằng tiếng Việt; dùng ngôn ngữ đích cho từ, câu, ngữ cảnh và phương án cần kiểm tra.
- Kết hợp single_choice và multi_select; chỉ dùng multi_select khi có ít nhất hai đáp án đúng độc lập. Mỗi câu có đúng 4 lựa chọn a/b/c/d, phương án nhiễu tự nhiên và cùng mức độ hợp lý.
- Kiểm tra hiểu nghĩa trong ngữ cảnh, lựa chọn từ/cấu trúc, biến đổi câu hoặc vận dụng giao tiếp tùy nội dung chương. Không ép cả chương thành bài dịch nếu sách không dạy dịch.
- Không để đáp án đúng lộ ra do độ dài/ngữ pháp của phương án; phân bố vị trí đáp án đúng; không dùng "tất cả đáp án trên", "cả A và B", "không có đáp án nào".
- Mỗi explanation nêu lý do đáp án đúng và điểm sai của các nhiễu quan trọng; dùng ví dụ tự viết, không sao chép câu trong PDF. Có thể nêu trang/mục tham chiếu ngắn nếu xác định được.

BƯỚC 3 — ĐIỀU CHỈNH THEO NGÔN NGỮ
- Tiếng Anh: giữ đúng chính tả và dạng từ trong nguồn; phân biệt nghĩa theo ngữ cảnh; không tự gắn biến thể Anh-Anh/Anh-Mỹ nếu sách không nêu.
- Tiếng Đức: giữ danh từ viết hoa; ghi giống der/die/das, số nhiều, cách hoặc chia động từ khi nội dung chương dạy/nguồn xác nhận.
- Tiếng Nhật: giữ nguyên kana/kanji; thêm cách đọc khi nguồn cung cấp hoặc có thể xác minh chắc chắn từ ngữ cảnh; không tự thay bằng romaji. Phân biệt cách đọc/nghĩa khi có ngữ cảnh rõ.
- Với mọi ngôn ngữ: nếu OCR làm mất dấu, umlaut, kana/kanji hoặc ký tự đặc biệt, không đoán; đánh dấu để Orchestrator rà PDF.

BƯỚC 4 — FLASHCARD
- Mỗi thẻ kiểm tra một mục tiêu nhỏ, phù hợp active recall: từ/cụm từ trong ngữ cảnh, mẫu câu, quy tắc, cặp dễ nhầm hoặc lỗi cần tự sửa.
- front_text ngắn, ưu tiên ngôn ngữ đích cho mục cần nhớ; back_text cho đáp án, nghĩa tiếng Việt và một ví dụ tự viết rất ngắn khi hữu ích; hint 2–6 từ, không tiết lộ thẳng đáp án.
- Không đưa đoạn văn dài, nguyên bài đọc, toàn bộ bảng từ hoặc câu bài tập đã in trong sách vào flashcard.

BƯỚC 5 — XUẤT FILE
Trả đúng một JSON UTF-8 tên `<chapter_slug>.json`, không markdown fence:
{
  "chapter_id": "<chapter_id>",
  "chapter_number": <integer>,
  "slug": "<chapter_slug>",
  "title": "<chapter_title>",
  "summary": "<tóm tắt ngắn bằng tiếng Việt>",
  "questions": [
    {
      "id": "<UUID v4 riêng>",
      "chapter_id": "<chapter_id>",
      "question_type": "single_choice",
      "prompt": "<câu hỏi>",
      "options": [
        { "id": "a", "text": "..." },
        { "id": "b", "text": "..." },
        { "id": "c", "text": "..." },
        { "id": "d", "text": "..." }
      ],
      "correct_option_ids": ["b"],
      "explanation": "<giải thích tiếng Việt, ví dụ tự viết>",
      "order_index": 1
    }
  ],
  "flashcards": [
    {
      "id": "<UUID v4 riêng>",
      "chapter_id": "<chapter_id>",
      "front_text": "...",
      "back_text": "...",
      "hint": "...",
      "order_index": 1
    }
  ]
}

Tự kiểm tra: UUID v4 hợp lệ và không trùng; chapter_id nhất quán; slug khớp tên file; single_choice đúng một đáp án; multi_select ít nhất hai; mọi đáp án nằm trong options; order_index liên tục từ 1; JSON parse được; kiến thức bám PDF và không sao chép nguyên văn.
```

## 5. Metadata sách và cấu trúc ZIP

`book.json` phải có UUID sách mới, `language_slug`, slug trùng tên thư mục và metadata xác minh được. Không thêm `domain_slug` cho sách ngôn ngữ:

```json
{
  "id": "<UUID v4>",
  "language_slug": "english",
  "slug": "english-grammar-in-use",
  "title": "English Grammar in Use",
  "author": "",
  "description": "Lời giới thiệu ngắn do người dùng biên tập.",
  "cover": "./assets/books/english-grammar-in-use.jpg",
  "cover_style": "editorial-slate",
  "order_index": 1
}
```

Chỉ điền tác giả, mô tả, cấp độ và đường dẫn bìa khi có dữ liệu đúng; không yêu cầu AI tự tạo bìa hoặc bịa thông tin xuất bản. Nếu chưa có bìa, bỏ trường `cover`.

ZIP phải giải nén thẳng thành:

```text
public/data/books/<book_slug>/
├── book.json
└── chapters/
    ├── ch-01-<slug>.json
    └── ...
```

## 6. Kiểm định cuối và đưa lên web

Trước khi đóng gói, Orchestrator kiểm tra:

- Mỗi chương trong PDF được xử lý đúng một lần; số trang/ranh giới chương không bị lệch.
- Tất cả file là UTF-8 JSON hợp lệ; không có chương rỗng, ID trùng, UUID sai, câu thiếu đáp án hoặc thứ tự bị đứt.
- Đáp án có thể xác minh bằng PDF; ví dụ được viết mới, phù hợp trình độ và không đưa thêm kiến thức ngoài nguồn.
- Flashcard ngắn, có một mục tiêu; cách viết/giống/dạng từ/cách đọc đặc thù ngôn ngữ chính xác.
- `language_slug` khớp đúng một trong ba lựa chọn và không có `domain_slug`.
- ZIP chỉ chứa `book.json` và các file chương cần import.

Sau khi giải nén vào `public/data/books/`, chạy:

```powershell
npm run sync-data
npm run build
npm run dev
```

Mở Home → Ngôn ngữ → chọn ngôn ngữ tương ứng. Kiểm tra đủ sách, mở xem trước, vào chi tiết và thử ít nhất một Quiz cùng Flashcard nếu chương có dữ liệu. `sync-data` đưa nội dung vào catalog tĩnh; quy trình này không ghi sách ngôn ngữ lên Supabase.

## 7. Báo cáo Orchestrator

Trả kèm link ZIP và bảng:

| Chương | Slug | Trang PDF | Quiz | Flashcard | Mảng kiến thức phủ | Ghi chú chất lượng nguồn |
|---|---|---:|---:|---:|---|---|

Nêu rõ trang OCR kém/không đọc được, offset chưa chắc chắn, chương bị lược theo yêu cầu, cấp độ chưa xác định và mọi giả định. Không ghi "đã bao phủ toàn bộ" nếu còn thiếu bằng chứng hoặc trang chưa xử lý.
