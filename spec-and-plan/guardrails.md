# Guardrails — WithĐứcĐào

1. **Tam giác 3 Nguồn sự thật (Chỉ đọc khi code):**
   - `modeling/03_brd.md`, `04_srd.md`, `05_validation_db.md`, `spec-and-plan/project-spec.md`, `spec-and-plan/[slice]/spec/*`
   - `modeling/001_init.sql` (nguồn sự thật duy nhất cho tên bảng, cột, RPC, RLS)
   - `ui design/*.html` (port chuẩn bố cục, màu sắc, font, khoảng cách từ Stitch HTML; chỉ thêm binding Vue & `aria-label`)
2. **Bảo mật Frontend (GitHub Pages là Public):**
   - Chỉ dùng `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`. Tuyệt đối không commit `.env` thật hay `service_role` key.
3. **Phạm vi & An toàn:**
   - Tuân thủ CB-01 (Max Retry = 3), CB-02 (chỉ sửa file đã chốt trong `implementation-plan.md`, không tự `npm install` khi chưa hỏi), CB-03 (bám sát Out-of-Scope).
4. **Thẩm mỹ `taste-skill`:**
   - Không tạo dashboard rườm rà, không dùng gradient/glassmorphism sến, giữ khoảng trắng thoáng và equal edges ở mọi viewport (`1440`, `1024`, `768`, `390`).
