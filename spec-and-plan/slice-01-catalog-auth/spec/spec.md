# Slice 01 Spec — Auth-First (Invite Code 4 số) & Catalog 3 tầng

## 1. User Stories
- **US-01:** Là Đức Đào, tôi muốn người dùng khi mới mở web phải thấy trang **Đăng nhập** đầu tiên; chỉ người có **mã mời 4 chữ số** (ứng với từng nhóm bạn bè) mới được phép chuyển sang bước tạo tài khoản.
- **US-02:** Là người học, ngay trong lúc ở trang Đăng nhập, các ảnh/animation của trang Home được preload & giải mã ngầm để khi vào Home chạy mượt ngay không bị lag.
- **US-03:** Là người học đã đăng nhập, tôi muốn xem danh sách Lĩnh vực → Sách → Chương kèm điểm cao nhất của tôi ở từng chương.

## 2. Use Cases & Ngoại lệ
- **UC-01: Đăng nhập & Đăng ký qua Mã mời 4 số (`RULE-02`, `VAL-D06`, `VAL-F04`)**
  - *Luồng chính:* Mở web khi chưa có session → Redirect về `/auth` (đồng thời chạy preload ngầm các ảnh `.webp` của Home). Nếu chọn tab **Tạo tài khoản**: (Bước 1) Nhập 4 ô số → Gọi RPC `verify_invite_code` → Hợp lệ thì hiện tên nhóm bạn bè (`category_label`) và mở Bước 2 (Tên hiển thị, Email, Mật khẩu) → Đăng ký Supabase Auth (kèm `friend_group`).
  - *Ngoại lệ:* Nhập sai mã 4 số → Báo lỗi *"Mã mời 4 số không đúng hoặc đã khóa"* và giữ nguyên ở Bước 1. Sai mật khẩu / Email đã tồn tại → Báo lỗi tiếng Việt rõ ràng.
- **UC-02: Duyệt Catalog 3 tầng**
  - *Luồng chính:* Sau khi đăng nhập → Trang chủ tải `domains` đang active → Chọn Domain → Tải `books` thuộc Domain → Chọn Book → Tải `chapters` thuộc Book (kèm `user_chapter_progress` của `auth.uid()`).
  - *Ngoại lệ:* Domain/Book chưa có chương nào → Hiển thị trạng thái trống tinh gọn *"Đang cập nhật chương & câu hỏi từ repo"*.
