# WithĐứcĐào — Enhanced Prompt & Implementation Plan: 3D Domain Bookshelf (`DomainView`)

> **Status:** Draft — awaiting `APPROVE PLAN` before modifying `src/`.  
> **Target Route:** `/domain/:slug` (`DomainView.vue`)

---

## Part A: Enhanced Prompt (Adapted for WithĐứcĐào)

### Role & Concept
Build an interactive **3D Editorial Bookshelf Hero** for WithĐứcĐào's Domain Books page (`/domain/:slug`) inside the existing **Vue 3 (`<script setup lang="ts">`) + TypeScript + Tailwind CSS + Vite** application.

The page preserves WithĐứcĐào's warm watercolor-atelier paper aesthetic (`--paper: #FAFBF7`, subtle sky/paper backdrop via `ParallaxSky` and `AppHeader`), while transforming the flat book grid into a tactile, architectural 3D shelf of independent study books standing side by side, spine out. One book — the active book — is pulled out of the shelf and **physically turned in 3D** (`perspective: 1400px`, `transform-style: preserve-3d`) so its illustrated front cover (`resolveBookCover(book.slug)`) faces the viewer, tilted gently, lifted slightly, and pushed forward along `Z`.

### Visual System & Typography (WithĐứcĐào Tokens)
- **Palette:**
  - Paper background: `#FAFBF7` (`--paper`)
  - Primary ink: `#1E242B` (`--ink`)
  - Cobalt accent (active domain pill, cursor disc, focus accents): `#3B66A8` (`--cobalt`)
  - Sage accent (study badges, secondary highlights): `#4B745D` (`--sage`)
  - Muted metadata: `#5A6570` (`--muted`)
- **Typography:**
  - Display / Book & Domain titles: `Baloo 2` (`.font-serif-display`)
  - UI & Body copy (Vietnamese-first): `Be Vietnam Pro`
  - Technical labels, chapter counts, badges: `JetBrains Mono`
- **Legal & Study Compliance:**
  - Retain `"Tài liệu ôn tập độc lập"` badge above the active book title.
  - Retain the independent-study subtitle and `"Xem sách gốc tại NXB ↗"` (`book.official_url`) inside the detail preview sheet.

### Shelf Architecture & Real-Data Adaptation (`1..N` Books)
Instead of hardcoding external sprite sheets or repeating a single book 36 times:
1. **3D Book Geometry (`.book-item` with `.book-spine` + `.book-cover`):**
   - **Spine (`.book-spine`):** Crisp CSS/HTML editorial spine (approx. `1:5.8` ratio, e.g. `62px × 360px` desktop, scaled responsively on mobile):
     - Top domain-colored accent band (`backgroundColor` from domain palette) + small domain icon/monogram.
     - Vertical condensed book title (`writing-mode: vertical-rl; text-orientation: mixed;`).
     - Author surname/short name + boxed `XX CH` chapter-count badge (`JetBrains Mono`) at the bottom.
     - Subtle paper-grain & spine-crease shading (`linear-gradient` inset highlight + edge shadow).
   - **Cover (`.book-cover`):** Illustrated front cover using `resolveBookCover(book.slug)` with clean rounded-right hardcover framing, subtle top-edge thickness highlight, and soft ambient floor shadow underneath.
2. **Bounded vs. Virtual-Loop Shelf:**
   - Because domains in `public/data/catalog.json` currently contain `0` to `3` books (and may grow later):
     - **0 books (e.g., `postgresql`, `oracle`):** Render a clean watercolor empty-state card (*"Chưa có sách trong lĩnh vực này — Đang biên soạn"* + link back to `/`).
     - **1–5 books:** Use a **bounded damped spring shelf** (`s` clamped to `[0, books.length - 1]`) with rubber-band overscroll resistance at edges so 1–3 books sit centered and balanced without awkward clones.
     - **6+ books:** Automatically enable seamless virtual wrap-around (`s` wraps modulo `books.length`) so larger domains feel like an endless shelf.
3. **Physics & Interaction Loop (`requestAnimationFrame`):**
   - Single `rAF` loop driving:
     - Spring interpolation of shelf scroll position `s` toward `targetS` (supporting wheel/trackpad, pointer drag with inertia, click-any-spine, left/right nav arrows, and `ArrowLeft`/`ArrowRight` keyboard navigation).
     - Continuous 3D turn-out interpolation (`openness` `0 → 1`) for the active book (`translateZ`, `rotateY`, slight `rotateZ` tilt, hover lift, and subtle mouse-parallax micro-tilt on the active cover).
   - **Domain Switcher Bar:** Directly below `AppHeader`, render horizontal domain tabs with a sliding `#3B66A8` cobalt indicator pill so users can switch between domains (`SQL`, `Statistics`, `Product Sense`, `Power BI`, etc.) smoothly without leaving the shelf experience.
   - **Masked Caption:** Beneath the shelf, display the active book's `"Tài liệu ôn tập độc lập"` pill, `Baloo 2` title, author, and chapter/quiz/flashcard count summary. Whenever the active book changes, the text slides up cleanly through an `overflow: hidden` mask (no opacity-only fade).
   - **Custom Ring Cursor (Desktop fine-pointer only):** A custom ring cursor (`pointer-events: none`) follows the mouse via `rAF`: shrinks into a compact dot/ring over inactive spines, and expands into a filled cobalt (`#3B66A8`) `"MỞ SÁCH"` disc over the active cover. Automatically hidden on touch/coarse-pointer devices (`@media (pointer: coarse)`).

### Opening a Book (`BookPreviewSheet`) — Web Animations API + SVG Ink-Blot Reveal
Clicking the active cover, clicking the `"Mở chi tiết"` / play ring button, or pressing `Enter`:
1. **Paper Sheet Grow:** Using the **Web Animations API (`element.animate`)**, a `#FAFBF7` paper sheet expands from the active cover's bounding rect (`clip-path: inset(...)` + subtle `rotate(-3.5deg)` → `rotate(0deg)`), filling the viewport cleanly (no CSS `@keyframes` for the reveal).
2. **SVG Ink-Blot Cover Reveal:** Inside the sheet, the book cover poster blooms in through an inline SVG `<filter>` (`<feTurbulence>` + `<feDisplacementMap>`) animated via `rAF` / WAAPI so the edges bleed in like watercolor/ink settling on textured paper.
3. **Masked Line-by-Line Typography:** Title, `"Tài liệu ôn tập độc lập"` badge, author, description, real stats (`XX Chương`, `XXX Câu trắc nghiệm`, `XXX Flashcards`), `"Xem sách gốc tại NXB ↗"` (if `official_url` exists), and primary CTA **"Mở lộ trình XX chương →"** (`router.push('/book/' + book.slug)`) rise out of individual `overflow: hidden` masks.
4. **Dismissal:** Clicking `"← Quay lại kệ sách"` or pressing `Escape` reverses the paper-sheet animation smoothly back into the active shelf position.
5. **Reduced Motion (`prefers-reduced-motion: reduce`):** Bypass 3D continuous tilt and ink-blot turbulence; snap cleanly with minimal instant transitions while keeping full keyboard/click usability.

---

## Part B: Implementation Plan

### Goal
Redesign `DomainView.vue` (`/domain/:slug`) into an interactive 3D editorial bookshelf inspired by the enhanced prompt above, backed by real `catalog.json` data and integrated seamlessly with WithĐứcĐào's existing header, footer, legal compliance badges, and `/book/:slug` study route.

### Architecture
- **Data Enrichment (`src/services/catalogService.ts`):** Add `EnrichedBookItem` and `getDomainBooksEnriched(domainSlug)` on top of `loadCatalog()` so each book carries `chapterCount`, `totalQuestions`, and `totalFlashcards` without extra network calls.
- **3D Shelf Component (`src/components/domain/BookShelf3D.vue`):** Owns the `requestAnimationFrame` spring physics, 3D spine + cover rendering, bounded/looped shelf layout, custom desktop cursor (`MỞ SÁCH`), domain switcher bar, and masked caption. Emits `select-domain` and `open-book`.
- **Ink-Blot Preview Sheet (`src/components/domain/BookPreviewSheet.vue`):** Owns the Web Animations API paper-sheet expand/collapse from the clicked cover's `DOMRect`, SVG `feTurbulence`/`feDisplacementMap` poster reveal, masked text lines, `"Tài liệu ôn tập độc lập"` + `official_url` link, and CTA to `/book/:slug`.
- **Page Orchestrator (`src/views/DomainView.vue`):** Fetches domain + enriched books on route param change, renders `AppHeader`, `ParallaxSky`, `BookShelf3D` (or empty state when `books.length === 0`), `BookPreviewSheet`, and `AppFooter`.

### Tech Stack
- Vue 3 (`<script setup lang="ts">`), Vue Router 4, TypeScript, Tailwind CSS v4, Web Animations API, inline SVG filter (`feTurbulence` + `feDisplacementMap`), Vite.

### Global Constraints
- Keep `AppHeader`, `AppFooter`, `ParallaxSky`, and legal/copyright elements (`"Tài liệu ôn tập độc lập"`, `official_url`) intact.
- Never use external Higgsfield image URLs or VHS branding; always use `resolveBookCover(book.slug)` and CSS/HTML book spines.
- Respect `prefers-reduced-motion: reduce` and mobile/touch (`<= 767px`, `pointer: coarse`) ergonomics.
- Only commit/verify after `npm run build` passes cleanly and Playwright E2E checks succeed.

### Review Focus
- Smoothness of 3D spine-to-cover transition and spring physics across 1-book (`sql`), 2-book (`statistics`, `power-bi`), 3-book (`product-sense`), and 0-book (`postgresql`) domains.
- Clean cleanup of `requestAnimationFrame` and window/pointer listeners in `onUnmounted`.
- Correct `DOMRect` handoff between `BookShelf3D` and `BookPreviewSheet` (including after scrolling or resizing).

---

### Task 1: Enrich Domain Book Stats in `catalogService.ts`
**Files:**
- Modify: `d:\5. Cứ học thui\with-duc-dao\src\services\catalogService.ts`

**Interface:**
```ts
export interface EnrichedBookItem extends BookItem {
  chapterCount: number;
  totalQuestions: number;
  totalFlashcards: number;
}

export async function getDomainBooksEnriched(domainSlug: string): Promise<{
  domain: Omit<DomainItem, 'bookCount'> | null;
  books: EnrichedBookItem[];
}>
```

**Steps:**
1. In `src/services/catalogService.ts`, define `EnrichedBookItem` extending `BookItem`.
2. Implement `getDomainBooksEnriched(domainSlug)` reusing `loadCatalog()`: find the domain by `slug`, filter its `books` sorted by `order_index`, and aggregate `chapterCount`, `totalQuestions` (`questions?.length ?? 0`), and `totalFlashcards` (`flashcards?.length ?? 0`) from `catalog.chapters` for each `book.id`.
3. Run `npx vue-tsc --noEmit` to verify types.

---

### Task 2: Build `BookShelf3D.vue` (3D Spine/Cover Shelf, Spring Loop, Domain Switcher & Custom Cursor)
**Files:**
- Create: `d:\5. Cứ học thui\with-duc-dao\src\components\domain\BookShelf3D.vue`

**Props & Emits:**
```ts
const props = defineProps<{
  domains: DomainItem[];
  currentDomainSlug: string;
  books: EnrichedBookItem[];
  activeIndex: number;
}>();

const emit = defineEmits<{
  (e: 'update:activeIndex', index: number): void;
  (e: 'select-domain', slug: string): void;
  (e: 'open-book', payload: { book: EnrichedBookItem; coverRect: DOMRect | null }): void;
}>();
```

**Steps:**
1. **Domain Switcher Bar:** Render a compact horizontal scrollable pill bar of `domains` (showing domain title and `bookCount`), with an animated `#3B66A8` cobalt active pill indicator.
2. **3D Shelf Stage (`perspective: 1400px`):**
   - For each book in `books`, render a 3D box (`.book-3d`) containing:
     - `.book-spine`: `62px × 356px` (responsive `48px × 276px` on `<768px`) styled with domain accent stripe, vertical `Baloo 2` title, author, and `XX CH` monospace badge.
     - `.book-cover`: `236px × 356px` (responsive `184px × 276px` on `<768px`) displaying `<img :src="resolveBookCover(book.slug)" />` with crisp hardcover edge highlight and floor shadow.
   - Use bounded spring mode when `books.length <= 5` (clamped `[0, books.length - 1]` with gentle edge resistance) and virtual wrap-around when `books.length >= 6`.
3. **Single `rAF` Physics Loop:**
   - Interpolate `s` → `targetS` via damped spring (`stiffness`, `damping`), compute per-book `openness` (`0` = spine facing front, `1` = pulled forward in `Z`, turned `rotateY(0deg)`, tilted `-3.5deg` in `rotateZ`, plus subtle mouse parallax tilt).
   - Sync `activeIndex` emit when the nearest snapped book changes.
4. **Controls & Accessibility:**
   - Click any spine to center and open that book; click active cover (or press `Enter` when shelf focused) to emit `open-book` with `coverEl.getBoundingClientRect()`.
   - Support wheel/trackpad horizontal/vertical delta, pointer drag with velocity inertia, Left/Right nav buttons (hidden/disabled cleanly for 1-book domains), and `ArrowLeft`/`ArrowRight` keyboard keys.
   - Render desktop-only custom ring cursor (`MỞ SÁCH` cobalt disc on active cover hover, compact ring on spine hover); disable on `@media (pointer: coarse)` or `prefers-reduced-motion: reduce`.
5. **Masked Caption:** Below the shelf, display `"Tài liệu ôn tập độc lập"` badge, `Baloo 2` title, author, and `XX Chương • XXX Câu hỏi • XXX Flashcard`, sliding upward through `overflow: hidden` masks on book change (with `aria-live="polite"`).
6. Clean up `rAF` ID and window listeners inside `onUnmounted`.

---

### Task 3: Build `BookPreviewSheet.vue` (WAAPI Paper Grow + SVG Ink-Blot Reveal)
**Files:**
- Create: `d:\5. Cứ học thui\with-duc-dao\src\components\domain\BookPreviewSheet.vue`

**Props & Emits:**
```ts
const props = defineProps<{
  book: EnrichedBookItem | null;
  domainName: string;
  originRect: DOMRect | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'enter-book', slug: string): void;
}>();
```

**Steps:**
1. Render a fixed full-viewport paper overlay (`#FAFBF7`) when `book !== null`, trapping `Escape` key to close.
2. **WAAPI Paper-Sheet Grow:** On open, compute `clip-path: inset(top right bottom left round 14px)` from `originRect` to `inset(0px)` and `transform: rotate(-3.5deg) -> rotate(0deg)` using `sheetEl.animate(...)` (`520ms cubic-bezier(0.22, 1, 0.36, 1)`). Reverse smoothly on close before emitting `close`. Skip animation if `prefers-reduced-motion: reduce`.
3. **SVG Ink-Blot Cover Reveal:** Define an inline `<svg width="0" height="0">` filter with `<feTurbulence type="fractalNoise" baseFrequency="0.025" numOctaves="3">` + `<feDisplacementMap scale="..." />`. Animate `scale` from `48 → 0` and `clip-path` expansion in `rAF` (~650ms) so the cover image (`resolveBookCover(book.slug)`) bleeds onto the `#FAFBF7` paper like ink settling.
4. **Masked Line-by-Line Content:**
   - Staggered mask-slide reveals (`translateY(105%) → 0`) for:
     - `"Tài liệu ôn tập độc lập"` + domain pill
     - Book title (`Baloo 2`)
     - Author + `"Biên soạn độc lập theo khung kiến thức sách"`
     - Book description
     - Stat chips (`chapterCount` chương, `totalQuestions` câu hỏi, `totalFlashcards` flashcard)
     - Actions: Primary `"Mở lộ trình XX chương →"` (`emit('enter-book', book.slug)`), optional `"Xem sách gốc tại NXB ↗"` (`book.official_url`), and `"← Quay lại kệ sách"`.

---

### Task 4: Wire `DomainView.vue`, Empty State, Build & E2E Verification
**Files:**
- Modify: `d:\5. Cứ học thui\with-duc-dao\src\views\DomainView.vue`

**Steps:**
1. Replace the flat grid in `DomainView.vue` with `getDomainsWithStats()` + `getDomainBooksEnriched(slug)`.
2. Handle route param changes (`watch(() => route.params.slug, ...)`): reset `activeIndex = 0` and close any open preview sheet.
3. Render:
   - Loading skeleton while fetching.
   - Empty state when `books.length === 0` (e.g., `/domain/postgresql`) while still showing the Domain Switcher bar so users can hop to populated domains.
   - `<BookShelf3D>` when `books.length > 0`, plus `<BookPreviewSheet>` when a book is opened (`enter-book` navigates to `/book/${slug}`).
4. **Verify:**
   - Run `npx vue-tsc --noEmit` and `npm run build` in `d:\5. Cứ học thui\with-duc-dao`.
   - Run Playwright visual & interactive verification on `http://localhost:5173/domain/product-sense` (3 books), `/domain/sql` (1 book), and `/domain/postgresql` (0 books), checking:
     - Desktop (`1440×900`): 3D shelf, spine click → cover turn-out, `MỞ SÁCH` cursor, click cover → ink-blot preview sheet → `"Mở lộ trình"` navigates to `/book/:slug`, `Escape` closes sheet, zero console/page errors.
     - Mobile (`390×844`): Touch drag / tap spine, no horizontal overflow, custom cursor hidden.
