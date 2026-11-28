# Mã giả: Route Guard Auth-First (`routerGuard`)

- **Mục tiêu:** Bảo vệ toàn bộ các trang học tập; bắt buộc đăng nhập trước khi vào Trang chủ, Lĩnh vực hoặc Sách.
- **Đầu vào:** Route đích (`to`), Route nguồn (`from`).
- **Đầu ra:** Cho phép đi tiếp hoặc điều hướng về `/auth` (hoặc `/` nếu đã đăng nhập).

---

```text
HÀM kiểm_tra_điều_hướng(to)
BẮT ĐẦU
    GỌI lấy_phiên_hiện_tại() -> phiên

    // VAL-F04 & RULE-02: Mọi route yêu cầu đăng nhập (requiresAuth) phải có session hợp lệ
    NẾU to.meta.requiresAuth là ĐÚNG VÀ phiên là NULL THÌ
        TRẢ VỀ { path: "/auth" }
    KẾT THÚC

    // Nếu đã đăng nhập mà truy cập lại /auth thì chuyển thẳng vào Trang chủ
    NẾU to.path là "/auth" VÀ phiên khác NULL THÌ
        TRẢ VỀ { path: "/" }
    KẾT THÚC

    TRẢ VỀ ĐÚNG (cho phép điều hướng tiếp)
HẾT HÀM
```
