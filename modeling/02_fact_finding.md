# 02 — Fact-Finding & Market Benchmark

> **Dự án:** Website Ôn tập Kiến thức theo Lĩnh vực, Sách & Chương (Study & Chapter Quiz Hub)  
> **Hình thức:** Greenfield (Xây mới từ số 0)  
> **Ngày lập:** 2026-11-28

---

## 1. Khảo sát Hiện trạng Workspace (`d:\5. Cứ học thui`)

Hệ thống thư mục học tập hiện tại trong root workspace gồm **9 lĩnh vực**:

| STT | Lĩnh vực (Folder) | Tài liệu / Sách hiện có | Ghi chú |
|---|---|---|---|
| 1 | `Cassandra` | `cassandra_ER.pdf` | 1 tài liệu |
| 2 | `mongoDB` | `mongodb_ the definitive guide - kristina chodorow_1401.pdf` | 1 sách |
| 3 | `Oracle` | *(Chưa có file)* | Sẵn sàng thêm sách |
| 4 | `PostgreSQL` | *(Chưa có file)* | Sẵn sàng thêm sách |
| 5 | `Power BI` | 2 sách (`Mastering Microsoft Power BI 2nd ed`, `Microsoft Power BI Data Analyst Associate Study Guide`) | 2 sách |
| 6 | `Product Sense` | 3 sách (`INSPIRED`, `Lean Analytics`, `The Lean Product Lifecycle`) | 3 sách (PDF + EPUB) |
| 7 | `SQL` | `SQL cookbook` (2nd ed, 2020) | 1 sách |
| 8 | `Statistics` | 2 sách (`OpenIntro Statistics 2019`, `Practical Statistics for Data Scientists 3rd ed`) | 2 sách |
| 9 | `Testing` | `Trustworthy Online Controlled Experiments` (Kohavi et al.) | 1 sách |

---

## 2. Benchmark Thị trường & Hệ thống Tương tự

### 2.1. Quizlet (`https://quizlet.com`)
- **Luồng cốt lõi:** Tạo bộ thẻ/quiz theo chủ đề → Học qua nhiều chế độ (Flashcards, Learn, Test, Match) → Chia sẻ link cho bạn bè cùng học.
- **Điểm UX đáng học:** Giao diện sạch, luồng vào học cực nhanh (zero-friction), hỗ trợ chia sẻ bộ câu hỏi qua URL rất tiện cho nhóm bạn.
- **Điểm yếu / Phàn nàn phổ biến:** Khóa nhiều tính năng cốt lõi (Learn/Test không giới hạn) sau paywall; bộ đề cộng đồng dễ sai chính tả; ít hỗ trợ phân cấp sâu kiểu *Lĩnh vực → Sách → Chương*.

### 2.2. Knowt (`https://knowt.com`)
- **Luồng cốt lõi:** Nhập ghi chú/PDF chương sách → Sinh flashcard & bài test luyện tập → Ôn theo Spaced Repetition.
- **Điểm UX đáng học:** Kết hợp mượt giữa tóm tắt chương và chế độ làm bài test trắc nghiệm; miễn phí các chế độ ôn tập cơ bản.
- **Điểm yếu / Phàn nàn phổ biến:** Giao diện dashboard ngày càng rối do nhồi nhét nhiều tính năng AI; chất lượng câu hỏi AI sinh tự động từ sách dày đôi khi bỏ sót ý quan trọng.

### 2.3. AnkiWeb (`https://apps.ankiweb.net`)
- **Luồng cốt lõi:** Quản lý Deck phân cấp (Cha/Con) → Ôn tập theo thuật toán lặp lại ngắt quãng (SM-2 / FSRS).
- **Điểm UX đáng học:** Phân cấp Deck rõ ràng và thuật toán ghi nhớ dài hạn cực kỳ hiệu quả.
- **Điểm yếu / Phàn nàn phổ biến:** Giao diện web lỗi thời, đường cong học tập cao, khó chia sẻ trải nghiệm đẹp mắt cho bạn bè truy cập trực tiếp trên trình duyệt.

### 2.4. Brilliant (`https://brilliant.org`)
- **Luồng cốt lõi:** Chọn môn học → Đi qua từng chương/bài nhỏ với câu hỏi tương tác trực quan → Giải thích ngay sau mỗi câu trả lời.
- **Điểm UX đáng học:** Trình bày bài học và quiz theo cấu trúc Lĩnh vực → Khóa/Sách → Chương rất rõ; phản hồi đúng/sai kèm giải thích súc tích, không gây ngợp.
- **Điểm yếu / Phàn nàn phổ biến:** Nội dung đóng kín, người dùng không tự thêm sách/chương cá nhân hóa được.

### 2.5. Cơ hội & Điểm khác biệt cho dự án
1. **Phân cấp chuẩn 3 tầng tự nhiên:** `Lĩnh vực` → `Sách` → `Quiz từng Chương` (khắc phục việc Quizlet/Anki trộn lẫn thẻ rời rạc).
2. **Thẩm mỹ hiện đại, có gu (theo tinh thần `taste-skill`):** Thiết kế gọn gàng, typography sắc nét, không "AI slop" (tránh dashboard rườm rà, tránh card nhồi chữ), có micro-interaction mượt mà khi chọn đáp án và chuyển chương.
3. **Dễ chia sẻ & deploy tĩnh đơn giản:** Bạn bè mở link GitHub Pages là vào học/làm quiz ngay không cần cài app hay vượt paywall.

---

## 3. Định hướng Giao diện (`taste-skill` — `https://github.com/leonxlnx/taste-skill`)

Đã tải và tham khảo `tasteskill 2.5.1` (`skills/taste-skill/SKILL.md`), rút ra các nguyên tắc áp dụng cho web học tập:
- **Anti-slop & Rõ ràng:** Bố cục cân đối hai lề, mỗi màn hình tập trung vào một nhiệm vụ chính (chọn môn/sách hoặc làm quiz), không nhồi nhét widget trang trí vô nghĩa.
- **Typography & Micro-interactions tinh tế:** Card nâng nhẹ (`2px`) khi hover, nút bấm có phản hồi nhấn, hiệu ứng chuyển mượt (`2.5–4s` hoặc transition nhẹ), ưu tiên icon chuẩn xác và hình ảnh/bìa sách rõ nét thay cho SVG vẽ tay sơ sài.
- **Hiển thị UI thực chất:** Cho thấy ngay tiến độ từng sách, số chương, và giao diện làm bài quiz tập trung (Distraction-free Quiz Mode).

---

## 4. Gợi ý Tech Stack đơn giản & Dễ deploy GitHub

- **Frontend:** **Vue 3 (Composition API) + Vite + Tailwind CSS** (nhẹ, dễ học, build ra file tĩnh cực nhanh).
- **Deploy:** **GitHub Pages** (tự động deploy qua GitHub Actions mỗi lần `git push`, hoàn toàn miễn phí, bạn bè truy cập trực tiếp qua link `https://<username>.github.io/<repo>/`).
- **Dữ liệu & Tiến độ học:**
  - *Phương án A (Thuần Static - Đơn giản nhất):* Nội dung Lĩnh vực / Sách / Quiz lưu bằng file `.json` hoặc `.ts` ngay trong repo (dễ nhờ AI sinh quiz từ PDF/sách rồi commit lên); tiến độ làm bài lưu ở `localStorage` của từng người.
  - *Phương án B (Có Backend nhẹ - Supabase):* Vẫn deploy frontend trên GitHub Pages, nhưng dùng Supabase (PostgreSQL) để lưu tiến độ đồng bộ nhiều thiết bị, bảng xếp hạng bạn bè, hoặc thêm/sửa quiz trực tiếp trên web.
