# Profile User & Full-Set Chibi Skin System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a cozy pastel Profile & Full-Set Chibi Skin Switcher (`/profile`) backed by Supabase `profiles` + a reactive global skin store so equipping any skin immediately swaps all 4 Chibi poses (`walk`, `hi`, `study`, `peek`) across the entire web app.

**Architecture:**
- Static skin registry (`src/lib/skinCatalog.ts`) defines all 5 full-set skins (`dai-hoc`, `doan-vien`, `cap-3`, `quan-su`, `va-meo`) with fallback-safe image paths.
- Reactive global store (`src/stores/skinStore.ts`) holds the active `SkinDefinition`, caches `equipped_skin_id` in `localStorage`, syncs with Supabase `profiles`, and preloads active skin assets.
- `HomeView.vue`, `BookDetailView.vue`, and `AppHeader.vue` bind Chibi `<img>` `src` + `onerror` fallback to `skinStore` instead of hardcoded `/assets/chibi-*.webp` strings.
- `ProfileView.vue` implements the 3-tab pastel gingham notebook window (`Hồ sơ` | `Kho Skin` | `Thành tích`) inspired by the user's reference designs.

**Tech Stack:** Vue 3 (`<script setup lang="ts">`), Vue Router (`createWebHashHistory`), Tailwind CSS v4, TypeScript, Supabase PostgreSQL + RPC + RLS.

**Spec:** `modeling/06_profile_skins_spec.md` & `modeling/003_profile_skins.sql`

## Global Constraints

- **RULE-08:** Changing a skin swaps the ENTIRE 4-pose Chibi set (`walk`, `hi`, `study`, `peek`), never individual accessories.
- **RULE-09:** If a skin asset file is missing or `equipped_skin_id` is unknown, `onerror` / resolver must fall back silently to `'dai-hoc'` (`/assets/chibi-*.webp`) with zero broken image icons.
- **RULE-10:** Users can only read/update their own `profiles` row (`auth.uid()`); `friend_group` is read-only.
- **RULE-11:** `display_name` length `2..40` trimmed; `bio` length `0..160`; `avatar_color` matches `^#[0-9A-Fa-f]{6}$`.
- **Fonts:** Display headings use `Baloo 2` (`.font-serif-display`), body uses `Be Vietnam Pro`, badges/counters use `JetBrains Mono`.
- **Build Gate:** `npm run build` (`vue-tsc -b && vite build`) must exit `0` after every code task.

## Review Focus

- Missing skin image files (before user finishes generating all 16 GPT images) must cleanly fall back to `'dai-hoc'` via `onChibiError` without infinite error loops.
- `AppHeader.vue` must reflect `display_name`, `avatar_color`, and active skin avatar immediately after saving in `ProfileView.vue` without a full page reload.
- `HomeView.vue` chibi intro animation (`playChibiIntro`) and `BookDetailView.vue` `"Học tiếp nè!"` mini-avatar must both reactively update when `equipped_skin_id` changes.
- `update_my_profile` must reject invalid `display_name` (<2 chars) or `bio` (>160 chars) both on client UI and in Supabase RPC.
- Mobile layout (<640px) of the 3-tab gingham notebook card and 2-column Skin selector must stack cleanly with zero horizontal overflow.

---

### Task 1: Skin Catalog & Reactive Global Skin Store

**Files:**
- Create: `src/lib/skinCatalog.ts`
- Create: `src/stores/skinStore.ts`
- Modify: `src/lib/assetPreloader.ts`

**Interfaces:**
- `SkinId = 'dai-hoc' | 'doan-vien' | 'cap-3' | 'quan-su' | 'va-meo'`
- `SkinPose = 'walk' | 'hi' | 'study' | 'peek'`
- `SkinDefinition`: `{ id: SkinId; name: string; subtitle: string; badgeColor: string; poses: Record<SkinPose, string> }`
- `useSkinStore()`: `{ activeSkinId, activeSkin, setSkinId(id), getPoseSrc(pose), handlePoseError(event, pose) }`

- [ ] **Step 1:** Create `src/lib/skinCatalog.ts` with `SKIN_CATALOG` (all 5 skins starting with `'dai-hoc'` = *"Đức Đào đại học không học đại"*), `DEFAULT_SKIN_ID = 'dai-hoc'`, and `resolveSkinById(id)`.
- [ ] **Step 2:** Create `src/stores/skinStore.ts` using Vue `ref` + `computed`, reading initial `equipped_skin_id` from `localStorage('withducdao_skin_id')` and exposing `setSkinId`, `getPoseSrc(pose)`, and `handlePoseError(e, pose)` (guarded with `dataset.fallbackApplied` to prevent infinite `onerror` loops).
- [ ] **Step 3:** Update `src/lib/assetPreloader.ts` to preload the active skin's 4 poses from `useSkinStore()`.
- [ ] **Step 4:** Run `npx vue-tsc -b --noEmit` to verify zero TypeScript errors.

---

### Task 2: Extend `authService.ts` with Profile Update & Study Stats

**Files:**
- Modify: `src/services/authService.ts`

**Interfaces:**
- Extend `UserProfile`: `{ id, display_name, friend_group, avatar_color, bio, equipped_skin_id }`
- `StudyStats`: `{ chapters_completed, total_attempts, total_best_score, total_questions_scored, total_mastered_flashcards }`
- `updateMyProfile(payload: { display_name: string; bio: string; avatar_color: string; equipped_skin_id: SkinId }): Promise<{ ok: boolean; profile?: UserProfile; message?: string }>`
- `getMyStudyStats(): Promise<StudyStats>`

- [ ] **Step 1:** Update `getMyProfile()` select list to include `bio, equipped_skin_id`, and sync `useSkinStore().setSkinId(...)` when profile loads.
- [ ] **Step 2:** Implement `updateMyProfile()` with client-side validation (`RULE-11`) calling `supabase.rpc('update_my_profile', ...)` and syncing `useSkinStore` + `localStorage`.
- [ ] **Step 3:** Implement `getMyStudyStats()` calling `supabase.rpc('get_my_study_stats')` with safe defaults.
- [ ] **Step 4:** Run `npx vue-tsc -b --noEmit` to verify types.

---

### Task 3: Wire Global Skin Store into `HomeView.vue`, `BookDetailView.vue`, and `AppHeader.vue`

**Files:**
- Modify: `src/views/HomeView.vue`
- Modify: `src/views/BookDetailView.vue`
- Modify: `src/components/AppHeader.vue`

- [ ] **Step 1:** In `HomeView.vue`, replace the 4 hardcoded `/assets/chibi-*.webp` paths (3 poses in `.chibi-stage` + 1 `.peek-img`) with `getPoseSrc('walk' | 'hi' | 'study' | 'peek')` and `@error="handlePoseError($event, ...)"`, and load `getMyProfile` on mount if skin isn't synced yet.
- [ ] **Step 2:** In `BookDetailView.vue`, replace `/assets/chibi-peek.webp` on the `"Học tiếp nè!"` badge with `getPoseSrc('peek')` + `@error="handlePoseError($event, 'peek')"`.
- [ ] **Step 3:** In `AppHeader.vue`, make the user profile pill a `<RouterLink to="/profile">` showing active skin mini-avatar (`getPoseSrc('hi')`) + `display_name` + `friend_group`, listening to reactive profile/skin state so updates show immediately.
- [ ] **Step 4:** Run `npm run build` and verify exit code `0`.

---

### Task 4: Build `/profile` Route & `ProfileView.vue` (Notebook + Skin Switcher UI)

**Files:**
- Create: `src/views/ProfileView.vue`
- Modify: `src/router/index.ts`

- [ ] **Step 1:** Add `{ path: '/profile', name: 'profile', component: () => import('../views/ProfileView.vue'), meta: { requiresAuth: true } }` to `src/router/index.ts`.
- [ ] **Step 2:** Build `ProfileView.vue` with:
  - Pastel gingham top bar + 3 rounded folder tabs (`Hồ sơ` | `Kho Skin` | `Thành tích`) inspired by Reference Image 1.
  - **Tab `Hồ sơ`:** Chibi circular avatar frame, editable `display_name`, read-only `friend_group` badge, `bio` textarea (160-char counter), pastel `avatar_color` swatches, save button with inline validation & feedback.
  - **Tab `Kho Skin`:** 2-column layout inspired by Reference Image 2 — left grid of all 5 full-set skins (`Đức Đào đại học không học đại`, `Đoàn viên Đức Đào`, `Đức Đào cấp 3`, `Đồng chí Đức Đào`, `Đức Đào và Mèo`) + `"5/5 Đã mở"` counter; right preview stage with pose switcher (`Walk`, `Hi`, `Study`, `Peek`) and `"Trang bị Skin này"` button.
  - **Tab `Thành tích`:** Study level badge + 4 stat cards (`Chương đã làm`, `Lượt làm Quiz`, `Tổng câu đúng`, `Flashcards đã thuộc`) from `getMyStudyStats()`.
- [ ] **Step 3:** Run `npm run build` (`vue-tsc -b && vite build`) and verify exit code `0`.
- [ ] **Step 4:** Test `/profile` end-to-end in Playwright (edit profile, switch skin, verify Chibi updates on `/` and `/book/...`, reload to verify Supabase persistence).
