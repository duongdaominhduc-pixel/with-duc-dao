# AI Agent Handoff Log

> **Purpose:** Persistent handoff for coding agents switching into this repository. Read this file before repeating investigation or changing the Reading Lab.
>
> **Last updated:** 2026-12-10  
> **Repository:** `D:\5. Cứ học thui\with-duc-dao`  
> **Branch at last verified handoff:** `main`  
> **Last pushed commit:** `5f48746` — `feat: add Reading Lab and Power BI chapter content`

## 1. Current state at a glance

- Reading Lab is implemented in the Vue application and integrated with the book/chapter flow.
- Reading content for all 15 chapters of *Mastering Microsoft Power BI (2nd Edition)* is in the repository using the current Reading schema.
- The chapter-generator prompt now covers Reading Lab in the single-chapter workflow and the orchestrator/subagent workflow.
- All code and content work listed in this handoff was pushed to `origin/main` in commit `5f48746`.
- The handoff file itself was created after that commit and may be uncommitted. Check `git status` before starting work.
- The production build and the 15-chapter data checks passed before the latest documentation-only change. The latest prompt edits also passed Codacy and `git diff --check`.
- The Supabase migration is present in the repository. It is not confirmed here whether it has been applied to the user's live Supabase project.

## 2. User goals and completed history

### Reading Lab implementation

The original request was to inspect every file in `reading-lab-pack/`, implement the Reading Lab feature, remove the temporary pack, and verify with `npm run build`.

Completed:

- Read the pack's prompt, schema/types, sample data, service and SQL guidance.
- Implemented the Reading Lab view, typed schema, evaluation and persistence services, router integration, book detail entry point, catalog count and Supabase migration.
- Integrated static chapter Reading data with the existing chapter content-loading flow.
- Removed the temporary `reading-lab-pack/` directory.
- Fixed the UX so the passage pane and question pane scroll independently.
- `npm run build` passed after implementation and again after the scroll UX fix.

### Supabase setup issue

The user reported:

```text
Could not find the table 'public.user_reading_progress' in the schema cache
```

The likely cause is that the migration has not been applied to the correct Supabase project. If this happens again:

1. Verify the app's `VITE_SUPABASE_URL` points to the intended project without printing or exposing credentials.
2. Run `modeling/004_reading_lab.sql` in that project's Supabase SQL Editor.
3. If tables exist but PostgREST still reports a schema-cache error, reload the schema cache, e.g. `NOTIFY pgrst, 'reload schema';`.

Do not claim the migration is applied unless verified in Supabase.

### Power BI chapter content

- Chapter 2 was first converted and published, then the user requested all 15 chapters.
- All 15 chapter JSONs are now under `public/data/books/mastering-power-bi/chapters/`.
- The existing quizzes and flashcards were retained.
- `public/data/catalog.json` includes the 15 chapters.
- `scripts/sync-data.mjs` calculates/preserves `readingCount`.
- `npm run sync-data` passed previously: 9 domains, 13 books, 95 chapters total.
- The 15 Reading sets were checked for 500–700 word passages, three distinct question types, 10–13 questions, continuous order indexes, UUID v4 IDs, accepted gap answers and evidence quotes appearing in the referenced paragraphs. Total Reading questions across these chapters: 185.
- Quote-existence checks do **not** establish that each quote semantically supports its answer. A review of a Chapter 14 example flagged a quote that appeared to start mid-word and another whose relevance was questionable. If the user asks for content QA, review evidence for relevance and clean phrase boundaries instead of relying only on string matching.

### Generator prompt

The user requested Reading Lab support in both Mục 1 and Mục 3 of `docs/AI_CHAPTER_GENERATOR_FLOW.md`, preserving the existing Quiz and Flashcard rules. Later they asked for the current schema to replace the legacy Reading shape.

The prompt now includes:

- A new Reading design step and a later JSON export step.
- Passage, question-type selection, rationale, evidence, Vietnamese explanations and validation rules.
- The current `ChapterReadingData` fields and the five `ReadingSection` engines.
- Explicit prohibition of legacy fields such as `reading.questions`, paragraph object maps, `correct_matches`, `word_limit`, `structure` and `passage_with_gaps`.
- Validation for question counts/order, UUID uniqueness, evidence quotes and gap templates.
- Reading columns in the output summary.

Important schema/runtime detail: the current `diagram_label` renderer displays a static SVG plus separate answer inputs created from `gaps`; it does not parse `{{gap_X}}` inside SVG. The current interface also has no `allow_numbers` field for `diagram_label`. The prompt therefore requires numbered SVG labels that correspond to `gaps[].order_index`, and reserves template placeholders and `allow_numbers` for `text_gap`/`structured_gap`. This intentionally follows the actual type and renderer, even though an earlier request had asked for placeholders in all gap engines.

## 3. Key files and responsibilities

| File | Role |
|---|---|
| `src/types/reading.ts` | Source of truth for Reading question types, engine union, paragraphs, evidence, gaps and `ChapterReadingData`. |
| `src/services/readingEvaluation.ts` | Answer normalization, word counting, question counting and evaluation for the five engines. |
| `src/services/readingService.ts` | Load Reading data and call Supabase RPCs for attempts and highlights. |
| `src/views/ReadingView.vue` | Reading UI, split panes, question renderers, evidence, scoring and highlight controls. |
| `src/lib/contentLoader.ts` | Combines chapter data sources; preserve the Reading field when retaining existing Supabase Quiz/Flashcard behavior. |
| `src/router/index.ts` | Reading route. |
| `src/services/catalogService.ts` | Catalog data integration. |
| `src/views/BookDetailView.vue` | Entry point to Reading Lab from a book/chapter. |
| `modeling/004_reading_lab.sql` | Tables, indexes, RLS policies and RPCs for attempts/progress/highlights. |
| `scripts/sync-data.mjs` | Catalog sync and Reading counts. |
| `public/data/catalog.json` | Generated/published catalog, including Power BI chapters. |
| `public/data/books/mastering-power-bi/chapters/` | All 15 Power BI chapter JSONs. |
| `public/data/books/sql-cookbook/chapters/ch-01-retrieving-records.json` | SQL Cookbook chapter with Reading data. |
| `docs/AI_CHAPTER_GENERATOR_FLOW.md` | AI chapter-generation prompt and Quality Gate. |

## 4. Reading schema reference

`ChapterReadingData` requires:

```text
id
title
word_count
estimated_minutes
selected_types
selection_rationale
paragraphs: [{ label, text }]
sections
```

Every section has `id`, `engine`, `question_type` and `instruction`.

| Engine | `question_type` values | Engine-specific fields |
|---|---|---|
| `choice` | `multiple_choice`, `multiple_choice_multi`, `tfng`, `ynng` | `items[]`; each item has `id`, `order_index`, `prompt`, `options[{id,text}]`, `correct_option_ids`, `evidence`, `explanation`. |
| `matching` | `matching_headings`, `matching_information`, `matching_features`, `matching_sentence_endings` | `allow_reuse`, `shared_options[{id,text}]`, `items[]`; each item has `id`, `order_index`, `prompt`, `correct_option_id`, `evidence`, `explanation`. |
| `text_gap` | `sentence_completion`, `summary_completion`, `note_completion`, `short_answer` | `max_words`, `allow_numbers`, `blocks[]`, `gaps[]`; optional `word_bank[{id,text}]`. Blocks may use `heading`, `bullets` and/or `body`. |
| `structured_gap` | `table_completion`, `flow_chart_completion` | `max_words`, `allow_numbers`, `gaps[]`; optional `table:{headers,rows}` and/or `flow_steps[{step_title?,body}]`. The generator prompt requires exactly the one structure appropriate to the question. |
| `diagram_label` | `diagram_label_completion` | `max_words`, `diagram_svg`, `gaps[]`; optional `word_bank[{id,text}]`. No `allow_numbers` field. |

Shared rules:

- `ReadingEvidence` is `{ paragraph, quote }`. Every item/gap needs evidence and a Vietnamese explanation.
- Every gap has `id`, `gap_key`, `order_index`, a non-empty `accepted_answers` array, evidence and explanation.
- `selected_types` lists actual `question_type` strings, not engine names, and matches the three distinct section types.
- For `text_gap` and `structured_gap`, each `{{gap_X}}` in block/table/flow templates must map one-to-one to a gap's `gap_key`.
- For `diagram_label`, keep the SVG static and numbered; the UI presents the answer fields separately.
- Reading IDs (`reading.id`, section IDs, item IDs and gap IDs) must be unique UUID v4s; option IDs are not the same requirement.

## 5. Validation and operational commands

Previously run successfully:

```powershell
npm run sync-data
npm run build
```

The final documentation-only update was checked with Codacy (no findings) and:

```powershell
git diff --check
```

No build was run after that documentation-only edit. Run the build if future changes touch application code or data.

When checking chapter data, count each `choice`/`matching` item as one question and each gap in `text_gap`/`structured_gap`/`diagram_label` as one question.

## 6. Copilot credits discussion (non-project issue)

The user saw this VS Code notice:

```text
Credits at 95%
Upgrade to continue past the limit.
```

Findings and caveats:

- This is a VS Code Copilot chat-quota notification based on the chat entitlement quota snapshot, not a context-window percentage.
- The message “Upgrade to continue past the limit” is used by VS Code for Free or unknown entitlement states in its quota notification logic. If the user expects a paid plan, verify the Copilot entitlement/plan, not only the GitHub username.
- The user confirmed the GitHub account is correct. Their GitHub **Billing and licensing → AI usage** page for Dec 2026 showed **No usage**, with **Additional usage: Not enabled**. The mismatch between the editor warning and dashboard has not been resolved. Do not tell the user that the dashboard proves the warning is false.
- GitHub's published rule for included monthly AI Credits is reset on the first calendar day at 00:00 UTC. For the shown Dec 2026 cycle, that is Jan 1, 2027 at 07:00 Vietnam time.
- If included credits reach 100% while Additional usage remains disabled, Chat/Agent requests that consume those credits may be blocked until reset or an eligible upgrade/additional budget. Code completion may have a separate allowance.

This is informational only; no project files or account settings were changed for the credits issue.

## 7. Guidance for the next agent

1. Start with `git status --short --branch`; the handoff document may be the only uncommitted file.
2. Do not repeat the already-completed Reading Lab implementation or re-migrate the 15 Power BI chapters unless the user asks.
3. If the user reports persistence errors, first establish whether `modeling/004_reading_lab.sql` was applied to the Supabase project referenced by the app.
4. If asked to improve Reading data, audit evidence for semantic support as well as exact quote presence.
5. Preserve the existing Quiz/Flashcard behavior and keep generator instructions aligned with `src/types/reading.ts` and the actual ReadingView renderer.
6. Ask before changing account billing, enabling additional usage, or applying a Supabase migration to a live project.
