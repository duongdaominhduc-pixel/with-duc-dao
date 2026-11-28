# Implementation Plan — Slice 01 (`slice-01-catalog-auth`)

> **Mục tiêu Slice 01:** Khởi tạo ứng dụng Vue 3 + Vite + Tailwind CSS + Supabase cho **WithĐứcĐào**, cài đặt **Auth-First** (bắt buộc đăng nhập, đăng ký bằng mã mời 4 số theo nhóm bạn bè + preload ngầm ảnh trang Home) và **Catalog 3 tầng** (`Lĩnh vực → Sách → Chương`) kèm tiến độ cá nhân.

---

## (1) Modeling & Validation Mapping

| Mã | Nội dung áp dụng trong Slice 01 |
|---|---|
| **FR-01..03** | Hiển thị 9 Lĩnh vực (`domains`) → danh sách Sách (`books`) theo lĩnh vực → danh sách Chương (`chapters`) kèm `best_score` từ `user_chapter_progress`. |
| **FR-04 / FR-04b** | Trang mặc định `/auth`: Đăng nhập Email/Password hoặc Đăng ký 2 bước (4 ô số xác thực qua RPC `verify_invite_code` → mở form tạo tài khoản). Preload & `decode()` ngầm toàn bộ ảnh `.webp` của Home ngay tại `/auth`. |
| **RULE-01** | Duyệt đúng cấu trúc 3 tầng `Domain → Book → Chapter`. |
| **RULE-02 & VAL-F04** | **Auth-First Route Guard:** Chưa đăng nhập (`session === null`) bắt buộc chuyển về `/auth`. Không có chế độ Guest. |
| **VAL-D05** | `display_name` dài `2..40` ký tự khi đăng ký. |
| **VAL-D06** | Mã mời gồm đúng 4 chữ số (`^\d{4}$`), tự động gọi kiểm tra ngay khi nhập đủ 4 số. |
| **Use Case & Ngoại lệ** | `UC-01` (sai mã 4 số → báo lỗi giữ ở Bước 1; sai mật khẩu/email tồn tại → báo lỗi tiếng Việt), `UC-02` (sách/lĩnh vực chưa có chương hoặc sách → hiển thị trạng thái trống tinh gọn). |

---

## (2) Danh sách chính xác các file sẽ tạo / sửa (`with-duc-dao/`)

1. `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `.env.example`, `.env.local` *(gitignored, chứa `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY`)*
2. `public/assets/*` *(copy toàn bộ `.webp`, `books/*.jpg`, `cats/*.webp`, `withducdao-clouds-pack/`, `withducdao-domain-covers/*.webp` từ `ui design/assets/`)*
3. `src/style.css` *(Tailwind CSS + font `Newsreader`, `Plus Jakarta Sans`, `JetBrains Mono` + keyframes Chibi, Flying Cat, Zine Cutout, Wood Rail, Sparkles)*
4. `src/lib/supabase.ts` *(khởi tạo Supabase client từ env)*
5. `src/lib/assetPreloader.ts` *(logic preload & `img.decode()` ngầm tại `/auth`)*
6. `src/services/authService.ts` *(logic `getSession`, `verifyInviteCode`, `signIn`, `signUp`, `signOut`, `getMyProfile`)*
7. `src/services/catalogService.ts` *(logic `getDomainsWithStats`, `getBooksByDomain`, `getBookWithChapters`)*
8. `src/router/index.ts` *(Vue Router + `beforeEach` Auth-First Guard)*
9. `src/components/AppHeader.vue`, `src/components/AppFooter.vue`, `src/components/ParallaxSky.vue`
10. `src/views/AuthView.vue`, `src/views/HomeView.vue`, `src/views/DomainView.vue`, `src/views/BookDetailView.vue`
11. `src/App.vue`, `src/main.ts`

> **Lưu ý CB-02 (Cài đặt thư viện):** Cần bạn đồng ý chạy `npm install` cho các gói lõi: `vue`, `vue-router`, `@supabase/supabase-js`, `vite`, `@vitejs/plugin-vue`, `tailwindcss`, `@tailwindcss/vite`, `typescript`, `vue-tsc`.

---

## (3) UI Mapping 1-1 với `ui design/*.html`

| Route Vue | File nguồn Stitch/Mockup (`ui design/`) | Thành phần & Hiệu ứng giữ nguyên 100% |
|---|---|---|
| `/auth` (`AuthView.vue`) | [auth.html](file:///d:/5.%20C%E1%BB%A9%20h%E1%BB%8Dc%20thui/with-duc-dao/ui%20design/auth.html) | Split-screen `#EEF3F8` trái + `.auth-main` (`cqw` responsive card) phải; 2 tab *Đăng nhập* / *Đăng ký*; 4 ô `.otp-box` tự động verify khi đủ 4 số; badge `#preload-status`. |
| `/` (`HomeView.vue`) | [home.html](file:///d:/5.%20C%E1%BB%A9%20h%E1%BB%8Dc%20thui/with-duc-dao/ui%20design/home.html) | Sticky Header & Footer `#4E6E96 → #5C7FA8`; Hero 5/7 `cqw`; Banner 3-pose Chibi (`walk → hi → study` + Sparkle-Pop) + Zine Cutout; Mèo bay `flying-cat` chạy sau Chibi; 9 Hanging Cards + `syncWoodRails()` + Chibi Peek 156px; Lerp Parallax Clouds. |
| `/domain/:slug` (`DomainView.vue`) | [domain.html](file:///d:/5.%20C%E1%BB%A9%20h%E1%BB%8Dc%20thui/with-duc-dao/ui%20design/domain.html) | Breadcrumb, 9 tab chuyển nhanh lĩnh vực, grid `.book-card` kèm ảnh bìa thật (`assets/books/*.jpg`) + trạng thái trống cho PostgreSQL/Oracle. |
| `/book/:slug` (`BookDetailView.vue`) | [book-detail.html](file:///d:/5.%20C%E1%BB%A9%20h%E1%BB%8Dc%20thui/with-duc-dao/ui%20design/book-detail.html) | Cột trái bìa sách + thanh tiến độ gradient; cột phải mục lục chương kèm `best_score` và nút *Làm Quiz* / *Flashcard* (chờ nối ở Slice 02). |

- **Fonts & CSS (`src/style.css` + `index.html`):** Nạp Google Fonts `Newsreader`, `Plus Jakarta Sans`, `JetBrains Mono`; giữ nguyên toàn bộ biến nền giấy ô ly `#FAFBF7` + `radial-gradient` 3 góc, `.hanging-wrap`, `.wood-rail`, `.chibi-stage`, `.cutout-strip`, `.cat-mover`.

---

## (4) Danh sách file logic lõi cần viết mã giả (Quy tắc 80/20)

Chỉ viết `.pseudo.md` trong `spec-and-plan/slice-01-catalog-auth/pseudocode/` cho 4 file logic lõi:
1. `authService.pseudo.md` (`verifyInviteCode`, `signIn`, `signUp`, `getSession`)
2. `catalogService.pseudo.md` (`getDomainsWithStats`, `getBooksByDomain`, `getBookWithChapters`)
3. `routerGuard.pseudo.md` (`beforeEach` Auth-First Guard)
4. `assetPreloader.pseudo.md` (`preloadHomeAssets` với `img.decode()`)

---

## (5) Bảng & RPC Supabase sẽ gọi

- **RPC:** `verify_invite_code(p_code)` (kiểm tra mã 4 số, trả `{ valid, category_label }`).
- **Auth:** `supabase.auth.getSession()`, `signInWithPassword()`, `signUp()` (truyền `display_name` & `friend_group` vào `options.data`), `signOut()`.
- **Bảng (SELECT với RLS):** `profiles`, `domains`, `books`, `chapters`, `user_chapter_progress`.

---

## (6) Kịch bản E2E sẽ chạy bằng Playwright trên `localhost`

1. **Auth-First Guard:** Truy cập `/` khi chưa đăng nhập → tự động redirect về `/auth`.
2. **Preload ngầm tại `/auth`:** Badge `#preload-status` chuyển sang trạng thái sẵn sàng sau khi `decode()` ảnh Home.
3. **Invite Code 4 số:** Chuyển tab *Đăng ký* → nhập mã sai (`9999`) → hiện lỗi giữ ở Bước 1; nhập mã đúng (`2026`) → tự động mở Bước 2 hiển thị nhóm *"Bạn thân"*.
4. **Đăng nhập & Catalog 3 tầng:** Đăng nhập bằng tài khoản test → vào `/` thấy đủ 9 Lĩnh vực + Chibi 3-pose + Mèo bay + 3 thanh gỗ (`1440×900`, `0` lỗi console) → click *Statistics* → `/domain/statistics` thấy 2 sách → click *SQL Cookbook* → `/book/sql-cookbook` thấy danh sách chương.
