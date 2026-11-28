# Modeling & Nghiệp vụ — Slice 04: Hồ sơ Học viên & Đổi Skin Chibi Toàn Web

> **Phương pháp:** `superpowers:brainstorming` + `web-dev-orchestrator` (3 Nguồn sự thật: Modeling Markdown → SQL 3NF + RLS → Implementation Plan)  
> **Chế độ mở khóa Skin (đã chốt):** **Phương án A — Mở khóa sẵn tất cả 5 Skin** (bất kỳ học viên nào đăng nhập đều chọn & trang bị được ngay; kiến trúc sẵn sàng mở rộng sang mở khóa theo thành tích về sau).

---

## 1. Business Rules (`BR` / `RULE`)

- **RULE-08 (Full-Set Skin Swapping):** Một Skin tương ứng với **trọn bộ 4 pose Chibi** (`walk`, `hi`, `study`, `peek`) + ảnh đại diện (`avatar`). **Không** tách lẻ phụ kiện (mũ/áo/kính); đổi Skin là đổi đồng bộ toàn bộ nhân vật Chibi Đức Đào trên mọi màn hình (`HomeView`, `BookDetailView`, `AppHeader`, `ProfileView`).
- **RULE-09 (Reactive Global Propagation & Fallback):** Khi người dùng bấm **Trang bị Skin**, hệ thống:
  1. Cập nhật reactive store (`useSkinStore`) ngay lập tức để toàn bộ Chibi đang chạy trên web đổi theo không cần F5.
  2. Lưu `equipped_skin_id` lên `profiles` (Supabase) và cache nhẹ vào `localStorage` để lần tải trang sau hiển thị đúng Skin ngay từ frame đầu.
  3. Nếu `equipped_skin_id` từ DB không hợp lệ hoặc ảnh Skin mới chưa có trong `public/assets/skins/<id>/`, tự động fallback an toàn về Skin mặc định (`dai-hoc`, *"Đức Đào đại học không học đại"*) mà không vỡ UI (`onerror` fallback).
- **RULE-10 (Profile Ownership & RLS):** Người dùng chỉ được đọc và chỉnh sửa hồ sơ của chính `auth.uid()`. `friend_group` (nhóm bạn từ mã mời 4 số lúc đăng ký) được **giữ cố định (read-only)** để bảo toàn tính toàn vẹn của Bảng xếp hạng bạn bè.
- **RULE-11 (Profile Validation):**
  - `display_name`: bắt buộc, độ dài sau `trim()` từ `2..40` ký tự (`VAL-D07`).
  - `bio`: tùy chọn, tối đa `160` ký tự (`VAL-D08`).
  - `avatar_color`: mã hex hợp lệ `#RRGGBB` trong bảng màu pastel chuẩn hoặc custom hex hợp lệ (`VAL-D09`).
  - `equipped_skin_id`: phải thuộc danh sách ID hợp lệ: `'dai-hoc' | 'doan-vien' | 'cap-3' | 'quan-su' | 'va-meo'` (`VAL-D10`).

---

## 2. Danh mục 5 Bộ Skin Chibi Đức Đào

| # | `skin_id` | Tên hiển thị | Phong cách / Nguồn cảm hứng | Thư mục ảnh |
|---|---|---|---|---|
| 1 | `dai-hoc` *(Mặc định)* | **Đức Đào đại học không học đại** | Áo sơ mi sọc xanh dương nhạt, dây đeo thẻ sinh viên xanh, kính đen | `/assets/chibi-{walk,hi,study,peek}.webp` |
| 2 | `doan-vien` | **Đoàn viên Đức Đào** | Áo sơ mi xanh Thanh niên Việt Nam, huy hiệu cờ đỏ sao vàng & bảng tên vàng, tay áo xắn gọn | `/assets/skins/doan-vien/chibi-{walk,hi,study,peek}.webp` |
| 3 | `cap-3` | **Đức Đào cấp 3** | Áo sơ mi trắng đồng phục học sinh + cà vạt xanh than, tóc bồng bềnh trẻ trung | `/assets/skins/cap-3/chibi-{walk,hi,study,peek}.webp` |
| 4 | `quan-su` | **Đồng chí Đức Đào** | Quân phục xanh rêu, mũ tai bèo quân sự có dây quai, kính đen (kèm dáng cầm ly trà sữa dễ thương) | `/assets/skins/quan-su/chibi-{walk,hi,study,peek}.webp` |
| 5 | `va-meo` | **Đức Đào và Mèo** | Áo sơ mi cổ tàu xanh than tối màu, kính đen, ôm bé mèo mướp xám nâu mũm mĩm | `/assets/skins/va-meo/chibi-{walk,hi,study,peek}.webp` |

---

## 3. User Stories & Use Cases

### US-01: Xem & Chỉnh sửa Hồ sơ cá nhân (`/profile`)
- **Là** học viên đã đăng nhập, **tôi muốn** có trang Hồ sơ cá nhân dễ thương kiểu sổ pastel (`pawchiico` + `Character Info`) để xem thống kê học tập của mình và chỉnh tên hiển thị, châm ngôn (`bio`), màu avatar.
- **Luồng chính:**
  1. Bấm vào badge tên/avatar ở `AppHeader` → điều hướng tới `/profile`.
  2. Tải song song `getMyProfile()` + `getMyStudyStats()` từ Supabase.
  3. Tại tab **Hồ sơ**: hiển thị avatar Chibi đang mặc, `display_name`, `friend_group` (read-only), `bio`, màu chủ đạo, và thẻ thống kê nhanh (Số chương đã làm, Tổng lượt làm Quiz, Điểm trung bình, Số Flashcard đã thuộc).
  4. Chỉnh sửa và bấm **Lưu hồ sơ** → validate client (`VAL-D07..09`) → gọi RPC `update_my_profile` → hiện thông báo thành công & cập nhật `AppHeader` ngay.
- **Ngoại lệ:** Tên < 2 ký tự hoặc > 40 ký tự → chặn submit, báo lỗi đỏ ngay dưới input (`VAL-F05`). Mất mạng → giữ nguyên input, hiện thông báo thử lại.

### US-02: Xem trước & Đổi Skin Chibi toàn web
- **Là** học viên, **tôi muốn** xem danh sách 5 bộ Skin Đức Đào (bên trái) và xem Chibi đứng preview (bên phải) kèm nút chuyển 4 pose (`Đi bộ`, `Vẫy chào`, `Học bài`, `Ngó đầu`), sau đó bấm **Trang bị Skin này** để toàn web đổi sang bộ Chibi mới.
- **Luồng chính:**
  1. Chuyển sang tab **Kho Skin** trên `/profile`.
  2. Bấm vào 1 thẻ Skin ở lưới bên trái → khung Preview bên phải đổi sang Skin đó ngay (chưa lưu DB, cho phép xem thử cả 4 pose).
  3. Bấm **Trang bị Skin này** → gọi `update_my_profile` cập nhật `equipped_skin_id` → cập nhật `useSkinStore` + `localStorage` + preload 4 ảnh pose của Skin mới.
  4. Quay về Trang chủ (`HomeView`) hoặc Mục lục sách (`BookDetailView`) → mọi hình Chibi (`chibi-walk`, `chibi-hi`, `chibi-study`, `chibi-peek`) đã tự động dùng bộ Skin mới.
- **Ngoại lệ:** Nếu bộ Skin mới chưa kịp chép ảnh vào `public/assets/skins/<id>/`, `<img>` kích hoạt fallback mượt về ảnh Skin mặc định `dai-hoc`, không hiện icon ảnh vỡ.

---

## 4. UI Design Mapping (Tham chiếu 2 ảnh mẫu + Hệ thống Pastel WithĐứcĐào)

1. **Từ Ảnh 1 (`pawchiico comms` — Whimsy Twee / Heisei Retro Notebook):**
   - Khung cửa sổ bo tròn mềm với **thanh tiêu đề kẻ caro gingham pastel** (xanh/vàng kem nhẹ đồng bộ với nền giấy ô vuông của WithĐứcĐào).
   - **3 Tab tai thỏ bo tròn** nhô lên phía trên khung nội dung:
     - `Hồ sơ` (Thông tin + Sửa Profile)
     - `Kho Skin` (Thay đồ Chibi Đức Đào)
     - `Thành tích` (Thống kê chi tiết theo từng cuốn sách / chương)
   - Nút bấm & thẻ con có **viền nét đứt dễ thương (`border-dashed`)** và pill tag pastel.
2. **Từ Ảnh 2 (`Character Select & Character Info`):**
   - Trong tab **Kho Skin**, bố cục 2 cột rõ ràng:
     - **Cột trái (Grid 2–3 cột):** Các thẻ Skin với ảnh đại diện Chibi, tên Skin, trạng thái (`Đang mặc` / `Sẵn sàng`), badge `"5/5 Đã mở"`.
     - **Cột phải (Sân khấu Preview):** Nền pastel mây trời nhẹ, Chibi đứng trên chồng sách minh họa, thanh chuyển xem thử 4 pose (`Walk · Hi · Study · Peek`), mô tả ngắn phong cách, và nút **Trang bị ngay**.
   - Trong tab **Hồ sơ / Thành tích**: Thanh cấp độ học tập (tính từ tổng số chương đã hoàn thành), các ô chỉ số gọn gàng (`Số chương đã qua`, `Tổng câu đúng`, `Flashcards đã thuộc`, `Lượt làm Quiz`).

---

## 5. Mô hình Dữ liệu & Bảo mật (3NF + RLS)

- Bảng `public.profiles` hiện tại: `(id, display_name, friend_group, avatar_color, created_at)`.
- Bổ sung ở migration `modeling/003_profile_skins.sql`:
  - `bio TEXT NOT NULL DEFAULT '' CHECK (char_length(bio) <= 160)`
  - `equipped_skin_id TEXT NOT NULL DEFAULT 'dai-hoc' CHECK (equipped_skin_id IN ('dai-hoc', 'doan-vien', 'cap-3', 'quan-su', 'va-meo'))`
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`
- RPC mới (`SECURITY DEFINER`, kiểm tra `auth.uid()`):
  - `public.update_my_profile(p_display_name TEXT, p_bio TEXT, p_avatar_color TEXT, p_equipped_skin_id TEXT)`
  - `public.get_my_study_stats()` → trả về `chapters_completed`, `total_attempts`, `total_best_score`, `total_questions_attempted`, `total_mastered_flashcards`.
