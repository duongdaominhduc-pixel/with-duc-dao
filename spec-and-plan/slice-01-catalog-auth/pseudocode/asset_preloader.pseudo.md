# Mã giả: Tải & Giải mã Ảnh ngầm tại Trang Auth (`assetPreloader`)

- **Mục tiêu:** Nạp và giải mã sẵn (`img.decode()`) các ảnh `.webp` của trang Home ngay khi người dùng đang ở trang `/auth` để lúc vào Home không bị lag/khựng.
- **Đầu vào:** Danh sách đường dẫn asset trang Home.
- **Đầu ra:** Promise hoàn tất giải mã (không làm treo luồng nếu 1 ảnh lỗi).

---

```text
HÀM nạp_ngầm_tài_nguyên_home()
BẮT ĐẦU
    // FR-04b: Chạy một lần duy nhất trong phiên để tránh nạp trùng
    NẾU đã_nạp_xong là ĐÚNG THÌ
        TRẢ VỀ ngay
    KẾT THÚC

    Khởi tạo danh_sách_ảnh gồm:
        - 3 dáng Chibi (chibi-walk.webp, chibi-hi.webp, chibi-study.webp) + chibi-peek.webp
        - Bé mèo bay (cats/flying-cat.webp)
        - 9 bìa lĩnh vực (withducdao-domain-covers/domain-*.webp)
        - Mây nền chính (cloud-01, cloud-02, cloud-03, cloud-05.webp)

    LẶP SONG SONG VỚI MỖI đường_dẫn trong danh_sách_ảnh
        Tạo đối tượng Image() với src = đường_dẫn
        NẾU trình duyệt hỗ trợ hàm decode() THÌ
            THỬ GỌI img.decode()
            NẾU GẶP LỖI -> Bỏ qua âm thầm để không chặn các ảnh khác
        KẾT THÚC
    KẾT THÚC

    Đánh dấu đã_nạp_xong = ĐÚNG
HẾT HÀM
```
