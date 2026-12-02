# Implementation Plan: Systematic Study-Data Architecture (`public/data/books/`)

> **Status:** Draft — awaiting `APPROVE PLAN` before migrating files or editing `src/`.  
> **Goal:** Reorganize WithĐứcĐào's flat UUID-based `public/data/chapters/` and monolithic `catalog.json` into a clean, human-friendly **book-folder architecture** (`public/data/books/<book_slug>/chapters/<chapter_slug>.json`), with zero-friction manual import, automatic validation/indexing (`npm run sync-data`), and 100% backwards compatibility with Supabase progress UUIDs.

---

## Current Pain Points
1. `public/data/chapters/` contains 67+ flat `<uuid>.json` files — impossible to tell by filename which book or chapter number a file belongs to.
2. `public/data/catalog.json` is a ~960-line single file — adding 1 chapter by hand requires hunting for `book_id`, manually copying `book_id`/`book_slug`, and risking JSON syntax errors.
3. Adding a new book currently requires editing TypeScript (`BOOK_COVER_MAP` in `src/services/catalogService.ts`).

---

## Target Folder Architecture

```text
public/
├── assets/
│   └── books/                        # Cover images (<book_slug>.jpg / .webp)
└── data/
    ├── domains.json                  # Master list of 9 domains (source of truth)
    ├── catalog.json                  # Compiled index read at runtime by the web app
    └── books/
        ├── sql-cookbook/
        │   ├── book.json             # Book metadata (id, domain_slug, title, author, cover, official_url...)
        │   └── chapters/
        │       ├── ch-01-retrieving-records.json
        │       ├── ch-02-sorting-query-results.json
        │       └── ...
        ├── openintro-statistics/
        │   ├── book.json
        │   └── chapters/
        │       └── ...
        ├── trustworthy-experiments/
        │   ├── book.json
        │   └── chapters/
        │       └── ...
        └── ...                       # 1 folder per book (all 11 books)
```

### Why this is 10x easier & safer
- **Human-readable filenames:** Every chapter file is named `<chapter_slug>.json` (e.g. `ch-01-retrieving-records.json`) inside its own book folder (`public/data/books/sql-cookbook/chapters/`).
- **100% Supabase-compatible:** Each chapter JSON still keeps its `chapter_id` (UUID v4) inside the file and in `catalog.json`, so existing user progress in `user_chapter_progress` and all `/quiz/:chapterId` & `/flashcards/:chapterId` URLs continue working untouched.
- **No TypeScript edits needed for new books:** `book.json` includes `"cover": "./assets/books/<slug>.jpg"`. `catalogService.ts` reads `book.cover` first and falls back to `BOOK_COVER_MAP`.
- **Two ways to import manually:**
  - **Recommended (Drop file + 1 command):** Drop `ch-XX-....json` into `public/data/books/<book_slug>/chapters/` and run `npm run sync-data` to validate & regenerate `catalog.json` automatically.
  - **Pure manual:** Edit `book.json` / `catalog.json` directly using explicit `content_path`.

---

## Proposed File Schemas

### 1. `public/data/books/<book_slug>/book.json`
```json
{
  "id": "10000000-0000-4000-8000-000000000001",
  "domain_id": "00000000-0000-4000-8000-000000000001",
  "domain_slug": "sql",
  "slug": "sql-cookbook",
  "title": "SQL Cookbook (2nd Edition)",
  "author": "Anthony Molinaro & Robert de Graaf",
  "description": "Các bài toán truy vấn SQL thực chiến từ cơ bản đến nâng cao.",
  "cover": "./assets/books/sql-cookbook.jpg",
  "cover_style": "editorial-blue",
  "order_index": 1,
  "official_url": "https://www.oreilly.com/library/view/sql-cookbook-2nd/9781492077435/"
}
```

### 2. `public/data/books/<book_slug>/chapters/<chapter_slug>.json`
Self-contained chapter file (supports both existing `questions`/`flashcards` and optional `chapter` metadata header so `sync-data` can auto-register new chapters without editing `catalog.json`!):
```json
{
  "chapter_id": "6c956611-63f2-4e82-9b83-03f242f9ccad",
  "chapter_number": 1,
  "slug": "ch-01-retrieving-records",
  "title": "Chương 1: Retrieving Records (Truy vấn bản ghi cơ bản)",
  "summary": "Tóm tắt nội dung trọng tâm của chương...",
  "questions": [ ... ],
  "flashcards": [ ... ]
}
```
*(Existing `questions` and `flashcards` arrays remain identical; `chapter_number`, `slug`, `title`, `summary` are populated during migration so every chapter file is 100% self-describing).*

---

## Implementation Tasks

### Task 1: Update Runtime Loader (`contentLoader.ts` & `catalogService.ts`)
- **Files:**
  - `src/lib/contentLoader.ts`
  - `src/services/catalogService.ts`
- **Changes:**
  - Add optional `cover?: string` to `RawBook` / `BookItem`, and optional `content_path?: string` to `RawChapter`.
  - Update `loadChapterContent(chapterId)` to resolve `content_path` from `await loadCatalog()` first (e.g. `books/sql-cookbook/chapters/ch-01-retrieving-records.json`), with automatic fallback to legacy `chapters/${chapterId}.json`.
  - Update `resolveBookCover(slug, cover?)` in `catalogService.ts` to prefer `book.cover` from `catalog.json` before `BOOK_COVER_MAP`.

### Task 2: Create `scripts/sync-data.mjs` + `npm run sync-data`
- **Files:**
  - `scripts/sync-data.mjs`
  - `package.json` (add `"sync-data": "node scripts/sync-data.mjs"`)
- **Behavior:**
  - Reads `public/data/domains.json` and scans `public/data/books/*/book.json` + `chapters/*.json`.
  - Validates:
    - Unique `book.id`, `book.slug`, `chapter.id`, and `(book_slug, chapter.slug)`.
    - Matching `chapter_id` inside every question and flashcard.
    - Valid `question_type` (`single_choice` / `multi_select`) and `correct_option_ids`.
  - Computes `questionCount`, `flashcardCount`, and `content_path` automatically.
  - Writes formatted, deterministic `public/data/catalog.json`.

### Task 3: Migrate Existing Data (`67` Chapters, `11` Books, `9` Domains)
- **Steps:**
  - Run a one-time migration script to split current `public/data/catalog.json` + `public/data/chapters/*.json` into:
    - `public/data/domains.json`
    - `public/data/books/<book_slug>/book.json` (all 11 books)
    - `public/data/books/<book_slug>/chapters/<chapter_slug>.json` (all 67 chapters, self-describing with `chapter_number`, `slug`, `title`, `summary`)
  - Run `npm run sync-data` and verify the generated `public/data/catalog.json` matches all existing IDs, counts, and orderings.
  - Remove legacy flat `public/data/chapters/` once verified.

### Task 4: Update Documentation & Verify End-to-End
- **Files:**
  - `docs/MANUAL_IMPORT_STUDY_DOCUMENTS.md` (simplify to match the new 2-step folder workflow)
  - `docs/AI_CHAPTER_GENERATOR_FLOW.md` (update prompt output format so AI outputs a single self-contained `<chapter_slug>.json` ready to drop straight into `public/data/books/<book_slug>/chapters/`!)
- **Verification:**
  - `npm run sync-data` passes with 0 errors and reports exact domain/book/chapter counts.
  - `npm run build` (`vue-tsc -b && vite build`) passes cleanly.
  - Playwright E2E check on `/#/domain/sql`, `/#/book/sql-cookbook`, `/#/quiz/<chapterId>`, and `/#/flashcards/<chapterId>` confirms all chapter JSONs load from `public/data/books/...` with 0 console/404 errors.
