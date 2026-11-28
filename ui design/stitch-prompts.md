# Stitch Prompt Pack — WithĐứcĐào

> **Phong cách tổng thể (tham chiếu `taste-skill`):** Editorial Academic Studio — hiện đại, nghệ thuật tinh gọn, nhiều khoảng trắng có chủ đích, typography có chiều sâu, không gradient sến, không card nhồi nhét widget.

---

## Design Tokens

- **Background Primary:** `#FAF9F6` (Warm Paper / Alabaster)
- **Surface Card:** `#FFFFFF` với viền mảnh `1px solid #E7E5E0`
- **Text Primary:** `#18181B` (Ink Black)
- **Text Secondary:** `#52525B` (Slate Muted)
- **Accent Primary:** `#1D4ED8` (Cobalt Editorial) hoặc `#0F766E` (Deep Teal)
- **Semantic Success / Error:** `#15803D` (Forest Green) / `#B91C1C` (Crimson)
- **Typography:**
  - Display / Headings: `'Instrument Serif'` hoặc `'Newsreader'` / `'Plus Jakarta Sans'` (weight 600–700, tracking `-0.02em`)
  - Body / UI: `'Plus Jakarta Sans'` hoặc `'Inter'` (`16px` base, line-height `1.6`)
  - Code / Data snippets: `'JetBrains Mono'`
- **Spacing & Edges:** Max container `1200px`, equal left/right padding (`24px` mobile, `48px` desktop), hover card lift `translateY(-2px)` với transition `180ms ease`.

---

## Danh sách Màn hình (`SCR-00` .. `SCR-04`)

### `SCR-00` — Home / Domains Hub (`home.html`)
> **Prompt cho Google Stitch:**  
> Design a modern, editorial-style study hub homepage named "WithĐứcĐào" (subtitle: "Curated book & chapter quizzes for focused mastery"). Top bar: minimal brand wordmark on the left, subtle "Study Together" status pill and "Sign In" button on the right. Hero section: clean typographic headline, concise 2-line description, and overall progress summary strip (e.g., "4 Active Domains · 8 Books"). Below the hero: an asymmetric 2-column or 3-column bento grid of Subject Domain cards (`SQL`, `Statistics`, `Product Sense`, `Power BI`). Each card has a subtle color accent bar, domain title, book count, and thin progress line — crisp `1px` borders on `#FAF9F6` warm paper background, `#18181B` ink text, generous whitespace, no heavy shadows or decorative clutter.

### `SCR-01` — Auth Modal / Sign In & Sign Up (`auth.html`)
> **Prompt cho Google Stitch:**  
> Design a minimalist authentication view / modal for "WithĐứcĐào" on a `#FAF9F6` warm paper background. Centered single card (`max-width: 420px`) with `1px solid #E7E5E0` border. Top segmented toggle between "Đăng nhập" (Sign In) and "Tạo tài khoản" (Sign Up). Clean labeled inputs for Display Name (sign up only), Email, and Password, a primary `#18181B` ink button, and a subtle "Tiếp tục với tư cách Khách" link below.

### `SCR-02` — Domain & Book Chapters View (`book-detail.html`)
> **Prompt cho Google Stitch:**  
> Design a clean Book & Chapter index page for "WithĐứcĐào". Top breadcrumb (`Trang chủ / SQL / SQL Cookbook`). Left column (1/3 width): Book metadata card with author name, concise synopsis, overall completion ring/bar, and a secondary tab/button "Học cùng bạn bè" (Friends Progress). Right column (2/3 width): ordered list of Chapters (`Chương 1`, `Chương 2`, ...). Each chapter row shows chapter number in monospace, chapter title, question count, flashcard count, user's best score badge (e.g., `8/10`), and two clean action buttons: "Làm Quiz" (primary) and "Flashcard" (ghost). Warm paper `#FAF9F6` ground, `#FFFFFF` rows with `1px` border.

### `SCR-03` — Distraction-Free Quiz Mode (`quiz-mode.html`)
> **Prompt cho Google Stitch:**  
> Design a distraction-free Quiz interface for "WithĐứcĐào". Minimal top header: "← Thoát" link on left, chapter title in center, monospace progress indicator `03 / 10` on right, and a thin `2px` progress bar underneath. Centered reading column (`max-width: 720px`) with generous breathing room: question type pill ("Chọn 1 đáp án" or "Chọn nhiều đáp án"), crisp question prompt, and 4 spacious option cards (`A`, `B`, `C`, `D` keycap hints). Show an example of checked state: selected correct option in subtle forest green tint, plus an editorial "Giải thích" (Explanation) callout box below, and a bottom action bar with "Kiểm tra" / "Câu tiếp theo →". Also include a clean Summary state variant showing score percentage and a "Làm lại các câu sai" button.

### `SCR-04` — Flashcard Mode & Friends Leaderboard (`flashcard-social.html`)
> **Prompt cho Google Stitch:**  
> Design a focused Flashcard study view for "WithĐứcĐào" paired with a clean Friends Progress drawer/section. Center stage (`max-width: 640px`): a tactile, paper-like flip card with subtle `1px` border, monospace card counter (`4 / 15`), large legible concept prompt, and keyboard hint ("Nhấn Space để lật thẻ"). Below the card: two clear buttons "Cần ôn lại" and "Đã nhớ". Include a clean compact table/list below or in a tab for "Học cùng bạn bè" showing friend avatar initial, display name, best score, and last studied time.
