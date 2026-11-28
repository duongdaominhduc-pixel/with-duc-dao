# Mã giả: Dịch vụ Xác thực & Mã mời 4 số (`authService`)

- **Mục tiêu:** Xử lý đăng nhập, kiểm tra mã mời 4 số theo nhóm bạn bè, đăng ký tài khoản Supabase Auth và lấy hồ sơ người dùng.
- **Đầu vào:** `mã_mời`, `email`, `mật_khẩu`, `tên_hiển_thị`, `nhóm_bạn_bè`.
- **Đầu ra:** Trạng thái phiên làm việc (`session`), kết quả xác thực mã mời hoặc thông báo lỗi tiếng Việt.

---

```text
HÀM kiểm_tra_mã_mời(mã_mời)
BẮT ĐẦU
    // VAL-D06: Mã mời bắt buộc gồm đúng 4 chữ số
    NẾU mã_mời không khớp biểu thức 4 chữ số ('^\d{4}$') THÌ
        TRẢ VỀ { hợp_lệ: SAI, thông_báo: "Mã mời phải gồm đúng 4 chữ số." }
    KẾT THÚC

    THỬ THỰC HIỆN
        GỌI RPC Supabase "verify_invite_code" với { p_code: mã_mời }
        NẾU kết_quả rỗng HOẶC kết_quả[0].valid là SAI THÌ
            // RULE-02: Từ chối mở form đăng ký khi mã sai hoặc bị khóa
            TRẢ VỀ { hợp_lệ: SAI, thông_báo: "Mã mời 4 số không hợp lệ hoặc đã khóa." }
        NGƯỢC LẠI
            TRẢ VỀ { hợp_lệ: ĐÚNG, nhóm_bạn_bè: kết_quả[0].category_label }
        KẾT THÚC
    NẾU GẶP LỖI lỗi
        TRẢ VỀ { hợp_lệ: SAI, thông_báo: "Không thể kết nối máy chủ kiểm tra mã." }
    KẾT THÚC
HẾT HÀM

HÀM đăng_nhập(email, mật_khẩu)
BẮT ĐẦU
    NẾU email rỗng HOẶC mật_khẩu rỗng THÌ
        TRẢ VỀ { thành_công: SAI, thông_báo: "Vui lòng nhập đầy đủ Email và Mật khẩu." }
    KẾT THÚC

    THỬ THỰC HIỆN
        GỌI Supabase Auth signInWithPassword({ email: cắt_khoảng_trắng(email), password: mật_khẩu })
        NẾU có lỗi trả về THÌ
            // RULE-02: Không cấp session khi sai thông tin
            TRẢ VỀ { thành_công: SAI, thông_báo: "Email hoặc mật khẩu chưa chính xác." }
        KẾT THÚC
        TRẢ VỀ { thành_công: ĐÚNG, phiên: dữ_liệu.session }
    NẾU GẶP LỖI lỗi
        TRẢ VỀ { thành_công: SAI, thông_báo: "Lỗi kết nối khi đăng nhập." }
    KẾT THÚC
HẾT HÀM

HÀM đăng_ký(email, mật_khẩu, tên_hiển_thị, nhóm_bạn_bè)
BẮT ĐẦU
    // VAL-D05: Tên hiển thị dài 2..40 ký tự
    NẾU độ_dài(cắt_khoảng_trắng(tên_hiển_thị)) < 2 HOẶC > 40 THÌ
        TRẢ VỀ { thành_công: SAI, thông_báo: "Tên hiển thị phải từ 2 đến 40 ký tự." }
    KẾT THÚC

    // RULE-02: Bắt buộc có nhóm_bạn_bè từ bước xác thực mã mời 4 số
    NẾU nhóm_bạn_bè rỗng THÌ
        TRẢ VỀ { thành_công: SAI, thông_báo: "Vui lòng xác thực mã mời 4 số trước." }
    KẾT THÚC

    THỬ THỰC HIỆN
        GỌI Supabase Auth signUp({
            email: cắt_khoảng_trắng(email),
            password: mật_khẩu,
            options: { data: { display_name: cắt_khoảng_trắng(tên_hiển_thị), friend_group: nhóm_bạn_bè } }
        })
        NẾU có lỗi trả về THÌ
            TRẢ VỀ { thành_công: SAI, thông_báo: chuyển_thông_báo_lỗi_sang_tiếng_việt(lỗi) }
        KẾT THÚC
        TRẢ VỀ { thành_công: ĐÚNG, phiên: dữ_liệu.session, cần_xác_nhận_email: dữ_liệu.session là NULL }
    NẾU GẶP LỖI lỗi
        TRẢ VỀ { thành_công: SAI, thông_báo: "Lỗi kết nối khi tạo tài khoản." }
    KẾT THÚC
HẾT HÀM

HÀM lấy_phiên_hiện_tại()
BẮT ĐẦU
    GỌI Supabase Auth getSession()
    TRẢ VỀ dữ_liệu.session
HẾT HÀM

HÀM đăng_xuất()
BẮT ĐẦU
    GỌI Supabase Auth signOut()
HẾT HÀM
```
