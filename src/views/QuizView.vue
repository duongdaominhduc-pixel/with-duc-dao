<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRoute } from 'vue-router';
import AppFooter from '../components/AppFooter.vue';
import ParallaxSky from '../components/ParallaxSky.vue';
import FriendsBoard from '../components/FriendsBoard.vue';
import {
  getChapterContext,
  getQuestionsByChapter,
  evaluateAnswer,
  submitChapterAttempt,
  type ChapterContext,
  type QuestionItem,
} from '../services/studyService';
import { recordQuizWrongQuestions } from '../services/retentionService';

interface QuestionAnswerState {
  selectedIds: string[];
  isChecked: boolean;
  isCorrect: boolean;
}

const route = useRoute();
const chapterId = String(route.params.chapterId || '');

const chapter = ref<ChapterContext | null>(null);
const allQuestions = ref<QuestionItem[]>([]);
const activeQuestions = ref<QuestionItem[]>([]);
const loading = ref(true);

const currentIndex = ref(0);
const answersMap = ref<Record<string, QuestionAnswerState>>({});
const flaggedIds = ref<string[]>([]);
const mapFilter = ref<'all' | 'wrong' | 'flagged'>('all');

const isFinished = ref(false);
const modeLabel = ref<'full' | 'wrong' | 'flagged'>('full');
const startedAt = ref(Date.now());

const syncState = ref<'idle' | 'saving' | 'saved' | 'error'>('idle');
const syncError = ref('');
const boardRefreshKey = ref(0);

// Quick Question Report Modal state
const showReportModal = ref(false);
const reportReason = ref<'Sai kiến thức' | 'Vấn đề bản quyền'>('Sai kiến thức');
const reportNote = ref('');

const reportMailtoHref = computed(() => {
  const q = currentQuestion.value;
  const chTitle = chapter.value ? `Chương ${chapter.value.chapter_number}: ${chapter.value.title}` : chapterId;
  const subject = `[WithDucDao] Báo cáo câu hỏi (${reportReason.value})`;
  const body = [
    `Chương: ${chTitle}`,
    `Câu số: ${currentIndex.value + 1} (ID: ${q?.id || 'N/A'})`,
    `Lý do: ${reportReason.value}`,
    `Nội dung câu hỏi: ${q?.prompt || ''}`,
    `Ghi chú thêm: ${reportNote.value.trim() || '(Không có)'}`,
  ].join('\n');
  return `mailto:ducdaoduongggg@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});

const currentQuestion = computed(() => activeQuestions.value[currentIndex.value] || null);

const currentAnswer = computed<QuestionAnswerState>(() => {
  const q = currentQuestion.value;
  if (!q) return { selectedIds: [], isChecked: false, isCorrect: false };
  return answersMap.value[q.id] || { selectedIds: [], isChecked: false, isCorrect: false };
});

const isCurrentFlagged = computed(() => {
  const q = currentQuestion.value;
  return q ? flaggedIds.value.includes(q.id) : false;
});

const answeredCount = computed(() =>
  activeQuestions.value.filter((q) => answersMap.value[q.id]?.isChecked).length
);

const score = computed(() =>
  activeQuestions.value.filter((q) => {
    const a = answersMap.value[q.id];
    return a?.isChecked && a.isCorrect;
  }).length
);

const wrongQuestionIds = computed(() =>
  activeQuestions.value
    .filter((q) => {
      const a = answersMap.value[q.id];
      return a?.isChecked && !a.isCorrect;
    })
    .map((q) => q.id)
);

const correctQuestionIds = computed(() =>
  activeQuestions.value
    .filter((q) => {
      const a = answersMap.value[q.id];
      return a?.isChecked && a.isCorrect;
    })
    .map((q) => q.id)
);

const activeFlaggedCount = computed(() =>
  activeQuestions.value.filter((q) => flaggedIds.value.includes(q.id)).length
);

const progressPercent = computed(() => {
  if (activeQuestions.value.length === 0) return 0;
  return Math.round((answeredCount.value / activeQuestions.value.length) * 100);
});

const backToBookPath = computed(() =>
  chapter.value?.book ? `/book/${chapter.value.book.slug}` : '/'
);

const filteredMapItems = computed(() =>
  activeQuestions.value
    .map((q, idx) => ({ q, idx }))
    .filter(({ q }) => {
      if (mapFilter.value === 'wrong') {
        const a = answersMap.value[q.id];
        return Boolean(a?.isChecked && !a.isCorrect);
      }
      if (mapFilter.value === 'flagged') {
        return flaggedIds.value.includes(q.id);
      }
      return true;
    })
);

function getQuestionStatus(qId: string): 'correct' | 'wrong' | 'unanswered' {
  const a = answersMap.value[qId];
  if (!a?.isChecked) return 'unanswered';
  return a.isCorrect ? 'correct' : 'wrong';
}

function gradeQuestion(q: QuestionItem, selectedIds: string[]) {
  const isCorrect = evaluateAnswer(q, selectedIds);
  answersMap.value = {
    ...answersMap.value,
    [q.id]: {
      selectedIds: [...selectedIds],
      isChecked: true,
      isCorrect,
    },
  };
}

function toggleOption(optionId: string) {
  const q = currentQuestion.value;
  if (!q) return;
  const current = currentAnswer.value;
  if (current.isChecked) return;

  if (q.question_type === 'single_choice') {
    // Instant grade immediately on click
    gradeQuestion(q, [optionId]);
    return;
  }

  // Multi-select: toggle and auto-grade as soon as user reaches expected answer count
  const nextSelected = current.selectedIds.includes(optionId)
    ? current.selectedIds.filter((id) => id !== optionId)
    : [...current.selectedIds, optionId];

  const expectedCount = q.correct_option_ids.length;
  if (expectedCount > 0 && nextSelected.length >= expectedCount) {
    gradeQuestion(q, nextSelected);
  } else {
    answersMap.value = {
      ...answersMap.value,
      [q.id]: {
        selectedIds: nextSelected,
        isChecked: false,
        isCorrect: false,
      },
    };
  }
}

function toggleFlag(qId?: string) {
  const targetId = qId || currentQuestion.value?.id;
  if (!targetId) return;
  if (flaggedIds.value.includes(targetId)) {
    flaggedIds.value = flaggedIds.value.filter((id) => id !== targetId);
  } else {
    flaggedIds.value = [...flaggedIds.value, targetId];
  }
}

function jumpToQuestion(idx: number) {
  if (idx < 0 || idx >= activeQuestions.value.length) return;
  currentIndex.value = idx;
}

function goPrev() {
  if (currentIndex.value > 0) currentIndex.value -= 1;
}

async function goNextOrFinish() {
  if (currentIndex.value + 1 < activeQuestions.value.length) {
    currentIndex.value += 1;
    return;
  }
  await finishQuiz();
}

async function finishQuiz() {
  isFinished.value = true;
  if (modeLabel.value === 'full' && allQuestions.value.length > 0) {
    syncState.value = 'saving';
    const duration = Math.round((Date.now() - startedAt.value) / 1000);
    const res = await submitChapterAttempt(chapterId, score.value, allQuestions.value.length, duration);
    if (res.ok) {
      syncState.value = 'saved';
      boardRefreshKey.value += 1;
      void recordQuizWrongQuestions(chapterId, wrongQuestionIds.value, correctQuestionIds.value);
    } else {
      syncState.value = 'error';
      syncError.value = res.errorMessage || 'Không thể đồng bộ lên Supabase.';
    }
  }
}

function getOptionClass(optionId: string) {
  const q = currentQuestion.value;
  const ans = currentAnswer.value;
  const isSelected = ans.selectedIds.includes(optionId);
  if (!ans.isChecked || !q) {
    return isSelected ? 'is-selected' : '';
  }
  const isCorrectOption = q.correct_option_ids.includes(optionId);
  if (isCorrectOption) return 'is-correct';
  if (isSelected && !isCorrectOption) return 'is-wrong';
  return 'is-dimmed';
}

function resetRun(questions: QuestionItem[], mode: 'full' | 'wrong' | 'flagged') {
  activeQuestions.value = questions;
  modeLabel.value = mode;
  currentIndex.value = 0;
  answersMap.value = {};
  mapFilter.value = 'all';
  isFinished.value = false;
  syncState.value = 'idle';
  syncError.value = '';
  startedAt.value = Date.now();
}

function restartFullQuiz() {
  flaggedIds.value = [];
  resetRun(allQuestions.value, 'full');
}

function retryWrongQuestions() {
  const wrongSet = new Set(wrongQuestionIds.value);
  const filtered = allQuestions.value.filter((q) => wrongSet.has(q.id));
  if (filtered.length === 0) return;
  resetRun(filtered, 'wrong');
}

function retryFlaggedQuestions() {
  const flagSet = new Set(flaggedIds.value);
  const filtered = allQuestions.value.filter((q) => flagSet.has(q.id));
  if (filtered.length === 0) return;
  resetRun(filtered, 'flagged');
}

function handleKeydown(e: KeyboardEvent) {
  if (loading.value || isFinished.value || !currentQuestion.value) return;
  const tag = (e.target as HTMLElement)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;

  if (e.key === 'ArrowLeft') {
    e.preventDefault();
    goPrev();
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    goNextOrFinish();
  } else if (e.key.toLowerCase() === 'f') {
    e.preventDefault();
    toggleFlag();
  } else if (['1', '2', '3', '4'].includes(e.key)) {
    const idx = Number(e.key) - 1;
    const opt = currentQuestion.value.options[idx];
    if (opt) toggleOption(opt.id);
  }
}

onMounted(async () => {
  window.addEventListener('keydown', handleKeydown);
  const [ctx, qs] = await Promise.all([
    getChapterContext(chapterId),
    getQuestionsByChapter(chapterId),
  ]);
  chapter.value = ctx;
  allQuestions.value = qs;
  activeQuestions.value = qs;
  startedAt.value = Date.now();
  loading.value = false;
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
});
</script>

<template>
  <div class="min-h-[100dvh] flex flex-col">
    <ParallaxSky variant="subpage" />

    <header class="sticky top-0 z-40 bg-gradient-to-r from-[#4E6E96]/95 to-[#5C7FA8]/95 backdrop-blur-md border-b border-[#3D597D]/40 shadow-[0_8px_22px_-12px_rgba(45,68,99,0.4)] text-white">
      <div class="w-full max-w-[1160px] mx-auto px-[clamp(16px,4vw,40px)] h-[66px] flex items-center justify-between gap-4">
        <RouterLink :to="backToBookPath" class="text-sm font-medium text-white/90 hover:text-white no-underline shrink-0 inline-flex items-center gap-1.5">
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
          <span>Thoát</span>
        </RouterLink>
        <span class="font-serif-display text-lg sm:text-xl font-semibold truncate">
          {{ chapter ? `Chương ${chapter.chapter_number}: ${chapter.title}` : 'Quiz Chương' }}
        </span>
        <div class="flex items-center gap-3 shrink-0">
          <span class="hidden sm:inline-block font-mono text-xs px-2.5 py-1 rounded-full bg-white/15 text-white/95">
            Đã làm {{ answeredCount }}/{{ activeQuestions.length }}
          </span>
          <span id="counter" class="font-mono text-sm font-semibold">
            {{ activeQuestions.length > 0 ? `${String(currentIndex + 1).padStart(2, '0')} / ${String(activeQuestions.length).padStart(2, '0')}` : '00 / 00' }}
          </span>
        </div>
      </div>
      <div class="w-full h-[3px] bg-[#E5E9EF]">
        <div
          id="progress-bar"
          class="h-full bg-gradient-to-r from-[#60A5FA] via-[#3B66A8] to-[#4B745D] transition-all duration-300"
          :style="{ width: `${progressPercent}%` }"
        ></div>
      </div>
    </header>

    <main class="relative z-10 flex-1 w-full max-w-[1160px] mx-auto px-[clamp(16px,4vw,40px)] py-6 md:py-9 flex flex-col">
      <div v-if="loading" class="py-12 text-center font-mono text-sm text-[#5A6570]">
        Đang tải câu hỏi...
      </div>

      <div v-else-if="activeQuestions.length === 0" class="bg-white/90 border border-dashed border-[rgba(30,36,43,0.2)] rounded-2xl p-10 text-center text-[#5A6570]">
        Chương này chưa có câu hỏi Quiz.
        <RouterLink :to="backToBookPath" class="underline text-[#3B66A8] ml-1">Quay lại mục lục sách</RouterLink>.
      </div>

      <template v-else>
        <!-- ACTIVE QUIZ WORKSPACE: Question Card + Sticky Map Bar -->
        <div v-if="!isFinished && currentQuestion" class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <!-- Main Question Area -->
          <div class="lg:col-span-8 space-y-5">
            <div id="quiz-stage" class="bg-white/95 border border-[rgba(30,36,43,0.12)] rounded-2xl p-5 sm:p-8 shadow-[0_18px_45px_-28px_rgba(30,36,43,0.18)]">
              <!-- Top badges + Flag button -->
              <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-mono text-xs px-3 py-1 rounded-full bg-[#3B66A8]/10 text-[#3B66A8] font-semibold">
                    Câu {{ currentIndex + 1 }}
                  </span>
                  <span id="q-type" class="font-mono text-xs px-3 py-1 rounded-full bg-[#EEF3F8] text-[#3B66A8] font-medium">
                    {{
                      currentQuestion.question_type === 'multi_select'
                        ? `Chọn ${currentQuestion.correct_option_ids.length} đáp án`
                        : 'Chọn 1 đáp án · Chấm liền'
                    }}
                  </span>
                  <span v-if="modeLabel === 'wrong'" class="font-mono text-xs px-3 py-1 rounded-full bg-[#FEF2F2] text-[#B91C1C]">
                    Ôn câu sai
                  </span>
                  <span v-else-if="modeLabel === 'flagged'" class="font-mono text-xs px-3 py-1 rounded-full bg-[#FEF3C7] text-[#B45309]">
                    Ôn câu gắn cờ
                  </span>
                </div>

                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    @click="showReportModal = true"
                    class="inline-flex items-center gap-1.5 px-3 h-9 rounded-full text-xs font-medium border bg-white border-[rgba(30,36,43,0.14)] text-[#5A6570] hover:border-[#B91C1C]/45 hover:text-[#B91C1C] transition-colors cursor-pointer"
                    title="Báo cáo sai kiến thức hoặc vấn đề bản quyền"
                  >
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="8" x2="12" y2="12" />
                      <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    <span>Báo cáo</span>
                  </button>

                  <button
                    type="button"
                    :aria-pressed="isCurrentFlagged"
                    class="flag-btn inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full text-xs font-medium border transition-all cursor-pointer"
                    :class="
                      isCurrentFlagged
                        ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#B45309] shadow-xs'
                        : 'bg-white border-[rgba(30,36,43,0.16)] text-[#5A6570] hover:border-[#F59E0B] hover:text-[#B45309]'
                    "
                    title="Gắn cờ xem lại (Phím tắt: F)"
                    @click="toggleFlag()"
                  >
                    <svg class="w-4 h-4" viewBox="0 0 24 24" :fill="isCurrentFlagged ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                      <line x1="4" y1="22" x2="4" y2="15" />
                    </svg>
                    <span>{{ isCurrentFlagged ? 'Đã gắn cờ' : 'Gắn cờ' }}</span>
                  </button>
                </div>
              </div>

              <!-- Prompt -->
              <h1 id="q-prompt" class="font-serif-display font-semibold leading-snug mb-6 text-[#1E242B]" style="font-size: clamp(1.35rem, 2.5vw, 1.95rem);">
                {{ currentQuestion.prompt }}
              </h1>

              <!-- Multi-select progress helper -->
              <p
                v-if="currentQuestion.question_type === 'multi_select' && !currentAnswer.isChecked"
                class="text-xs font-mono text-[#3B66A8] mb-3"
              >
                Đã chọn {{ currentAnswer.selectedIds.length }} / {{ currentQuestion.correct_option_ids.length }} đáp án (tự chấm khi chọn đủ)
              </p>

              <!-- Options -->
              <div id="options-list" class="space-y-3" role="group" aria-label="Danh sách đáp án">
                <button
                  v-for="opt in currentQuestion.options"
                  :key="opt.id"
                  type="button"
                  :disabled="currentAnswer.isChecked"
                  class="option-card"
                  :class="getOptionClass(opt.id)"
                  @click="toggleOption(opt.id)"
                >
                  <span class="opt-key font-mono text-xs uppercase w-7 h-7 rounded-lg border border-[rgba(30,36,43,0.16)] flex items-center justify-center shrink-0">
                    {{ opt.id }}
                  </span>
                  <span class="text-[15px] font-medium flex-1">{{ opt.text }}</span>

                  <!-- Status icon after instant grade -->
                  <svg
                    v-if="currentAnswer.isChecked && currentQuestion.correct_option_ids.includes(opt.id)"
                    class="w-5 h-5 text-[#166534] shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <svg
                    v-else-if="currentAnswer.isChecked && currentAnswer.selectedIds.includes(opt.id)"
                    class="w-5 h-5 text-[#B91C1C] shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              <!-- Navigation Bar (always visible above explanation so long explanations never push Next off-screen) -->
              <div id="action-bar" class="mt-6 pt-4 border-t border-[rgba(30,36,43,0.1)] flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  :disabled="currentIndex === 0"
                  class="h-10 px-5 rounded-full border border-[rgba(30,36,43,0.18)] bg-white text-sm font-medium text-[#1E242B] hover:border-[#3B66A8] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                  @click="goPrev"
                >
                  ← Câu trước
                </button>

                <span class="hidden sm:inline text-xs font-mono text-[#5A6570]">
                  1–4 chọn · F gắn cờ · ←/→ chuyển câu
                </span>

                <div class="flex items-center gap-2.5">
                  <button
                    v-if="answeredCount === activeQuestions.length && currentIndex + 1 < activeQuestions.length"
                    type="button"
                    class="h-10 px-5 rounded-full bg-[#4B745D] text-white text-sm font-medium hover:opacity-95 cursor-pointer transition-opacity"
                    @click="finishQuiz"
                  >
                    Nộp &amp; Tổng kết
                  </button>
                  <button
                    id="main-btn"
                    type="button"
                    class="h-10 px-6 rounded-full bg-[#3B66A8] text-white text-sm font-medium hover:bg-[#31558E] cursor-pointer transition-colors shadow-xs"
                    @click="goNextOrFinish"
                  >
                    {{ currentIndex + 1 < activeQuestions.length ? 'Câu tiếp theo →' : 'Xem tổng kết →' }}
                  </button>
                </div>
              </div>

              <!-- Instant Explanation Box (renders below action bar so buttons never jump) -->
              <section
                v-if="currentAnswer.isChecked"
                id="explanation-box"
                class="mt-5 p-5 rounded-xl border"
                :class="
                  currentAnswer.isCorrect
                    ? 'bg-[#ECFDF5]/70 border-[#4B745D]/40'
                    : 'bg-[#FEF2F2]/75 border-[#B91C1C]/35'
                "
              >
                <div class="flex items-center gap-2 mb-1.5">
                  <span
                    id="exp-status"
                    class="font-mono text-xs font-bold px-2.5 py-0.5 rounded-full"
                    :class="currentAnswer.isCorrect ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#FEE2E2] text-[#B91C1C]'"
                  >
                    {{ currentAnswer.isCorrect ? '✓ CHÍNH XÁC' : '✕ CHƯA ĐÚNG' }}
                  </span>
                </div>
                <p id="exp-text" class="text-[15px] leading-relaxed text-[#1E242B]">
                  {{ currentQuestion.explanation || 'Hãy đối chiếu lại đáp án được tô xanh ở trên.' }}
                </p>
              </section>
            </div>
          </div>

          <!-- Question Map Bar Sidebar (Sticky on Desktop, Top/Bottom Card on Mobile) -->
          <aside class="lg:col-span-4 lg:sticky lg:top-[88px] bg-white/95 border border-[rgba(30,36,43,0.12)] rounded-2xl p-5 shadow-[0_18px_45px_-28px_rgba(30,36,43,0.16)]" aria-label="Bản đồ câu hỏi">
            <div class="flex items-center justify-between gap-2 mb-3">
              <h2 class="font-serif-display text-lg font-semibold text-[#1E242B]">
                Bản đồ câu hỏi
              </h2>
              <span class="font-mono text-xs font-semibold text-[#3B66A8] bg-[#EEF3F8] px-2.5 py-0.5 rounded-full">
                {{ score }}/{{ activeQuestions.length }} đúng
              </span>
            </div>

            <!-- Live Stats Summary -->
            <div class="grid grid-cols-3 gap-2 mb-4 text-center">
              <div class="rounded-xl bg-[#ECFDF5] border border-[#4B745D]/25 py-2 px-1">
                <div class="font-mono text-base font-bold text-[#166534]">{{ score }}</div>
                <div class="text-[11px] font-medium text-[#166534]/80">Đúng</div>
              </div>
              <div class="rounded-xl bg-[#FEF2F2] border border-[#B91C1C]/25 py-2 px-1">
                <div class="font-mono text-base font-bold text-[#B91C1C]">{{ wrongQuestionIds.length }}</div>
                <div class="text-[11px] font-medium text-[#B91C1C]/80">Sai</div>
              </div>
              <div class="rounded-xl bg-[#FEF3C7] border border-[#F59E0B]/35 py-2 px-1">
                <div class="font-mono text-base font-bold text-[#B45309]">{{ activeFlaggedCount }}</div>
                <div class="text-[11px] font-medium text-[#B45309]/85">Gắn cờ</div>
              </div>
            </div>

            <!-- Map Filter Tabs -->
            <div class="grid grid-cols-3 p-1 bg-[#FAFBF7] border border-[rgba(30,36,43,0.1)] rounded-xl mb-4 text-xs font-medium" role="tablist">
              <button
                type="button"
                role="tab"
                :aria-selected="mapFilter === 'all'"
                @click="mapFilter = 'all'"
                class="h-8 rounded-lg transition-all cursor-pointer"
                :class="mapFilter === 'all' ? 'bg-white text-[#1E242B] shadow-xs font-semibold' : 'text-[#5A6570] hover:text-[#1E242B]'"
              >
                Tất cả ({{ activeQuestions.length }})
              </button>
              <button
                type="button"
                role="tab"
                :aria-selected="mapFilter === 'wrong'"
                @click="mapFilter = 'wrong'"
                class="h-8 rounded-lg transition-all cursor-pointer"
                :class="mapFilter === 'wrong' ? 'bg-white text-[#B91C1C] shadow-xs font-semibold' : 'text-[#5A6570] hover:text-[#B91C1C]'"
              >
                Sai ({{ wrongQuestionIds.length }})
              </button>
              <button
                type="button"
                role="tab"
                :aria-selected="mapFilter === 'flagged'"
                @click="mapFilter = 'flagged'"
                class="h-8 rounded-lg transition-all cursor-pointer"
                :class="mapFilter === 'flagged' ? 'bg-white text-[#B45309] shadow-xs font-semibold' : 'text-[#5A6570] hover:text-[#B45309]'"
              >
                Cờ ({{ activeFlaggedCount }})
              </button>
            </div>

            <!-- Question Number Grid -->
            <div v-if="filteredMapItems.length === 0" class="py-6 text-center text-xs text-[#5A6570] border border-dashed border-[rgba(30,36,43,0.15)] rounded-xl">
              Không có câu nào trong mục này.
            </div>
            <div v-else class="grid grid-cols-6 sm:grid-cols-8 lg:grid-cols-5 gap-2 max-h-[300px] overflow-y-auto p-1">
              <button
                v-for="{ q, idx } in filteredMapItems"
                :key="q.id"
                type="button"
                class="map-tile relative h-10 rounded-xl font-mono text-xs font-semibold flex items-center justify-center border transition-all cursor-pointer"
                :class="[
                  `is-${getQuestionStatus(q.id)}`,
                  { 'is-current': idx === currentIndex },
                ]"
                :aria-label="`Câu ${idx + 1}`"
                :aria-current="idx === currentIndex ? 'step' : undefined"
                @click="jumpToQuestion(idx)"
              >
                <span>{{ idx + 1 }}</span>
                <span
                  v-if="flaggedIds.includes(q.id)"
                  class="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#F59E0B] text-white flex items-center justify-center shadow-xs"
                  aria-label="Đã gắn cờ"
                >
                  <svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                  </svg>
                </span>
              </button>
            </div>

            <!-- Legend -->
            <div class="mt-4 pt-3.5 border-t border-[rgba(30,36,43,0.08)] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#5A6570]">
              <span class="inline-flex items-center gap-1.5">
                <span class="w-2.5 h-2.5 rounded-sm bg-[#3B66A8]"></span> Đang làm
              </span>
              <span class="inline-flex items-center gap-1.5">
                <span class="w-2.5 h-2.5 rounded-sm bg-[#4B745D]"></span> Đúng
              </span>
              <span class="inline-flex items-center gap-1.5">
                <span class="w-2.5 h-2.5 rounded-sm bg-[#B91C1C]"></span> Sai
              </span>
              <span class="inline-flex items-center gap-1.5">
                <span class="w-2.5 h-2.5 rounded-full bg-[#F59E0B]"></span> Gắn cờ
              </span>
            </div>

            <button
              v-if="answeredCount > 0"
              type="button"
              class="mt-4 w-full h-10 rounded-xl border border-[rgba(30,36,43,0.16)] bg-[#FAFBF7] hover:border-[#3B66A8] text-xs font-semibold text-[#1E242B] cursor-pointer transition-colors"
              @click="finishQuiz"
            >
              Hoàn thành &amp; Nộp bài ({{ answeredCount }}/{{ activeQuestions.length }})
            </button>
          </aside>
        </div>

        <!-- SUMMARY STAGE -->
        <div v-else id="summary-stage" class="max-w-[820px] mx-auto w-full text-center py-10 bg-white/95 border border-[rgba(30,36,43,0.12)] rounded-2xl p-8 shadow-[0_18px_45px_-28px_rgba(30,36,43,0.18)]">
          <p class="font-mono text-xs uppercase tracking-wider text-[#3B66A8] mb-2">
            {{
              modeLabel === 'wrong'
                ? 'HOÀN THÀNH ÔN CÂU SAI'
                : modeLabel === 'flagged'
                  ? 'HOÀN THÀNH ÔN CÂU GẮN CỜ'
                  : `HOÀN THÀNH CHƯƠNG ${chapter?.chapter_number ?? ''}`
            }}
          </p>
          <h2 id="summary-score" class="font-serif-display text-6xl font-semibold mb-3 text-[#1E242B]">
            {{ score }} / {{ activeQuestions.length }}
          </h2>
          <p v-if="modeLabel === 'full' && syncState === 'saving'" class="text-[#5A6570] mb-8 font-mono text-xs">
            Đang lưu kết quả lên Supabase...
          </p>
          <p v-else-if="modeLabel === 'full' && syncState === 'saved'" class="text-[#4B745D] mb-8 font-medium text-sm">
            ✓ Điểm và tiến độ chương đã được đồng bộ lên Supabase.
          </p>
          <p v-else-if="syncState === 'error'" class="text-[#B91C1C] mb-8 text-sm">
            {{ syncError }}
          </p>
          <p v-else class="text-[#5A6570] mb-8 text-sm">
            Lượt ôn tập hoàn tất (không ghi đè tổng số câu gốc của chương).
          </p>

          <div class="flex flex-wrap justify-center gap-3">
            <button
              v-if="wrongQuestionIds.length > 0"
              type="button"
              class="h-11 px-6 rounded-full border border-[#B91C1C]/35 bg-[#FEF2F2] text-[#B91C1C] text-sm font-medium hover:border-[#B91C1C] cursor-pointer"
              @click="retryWrongQuestions"
            >
              Làm lại các câu sai ({{ wrongQuestionIds.length }})
            </button>
            <button
              v-if="activeFlaggedCount > 0"
              type="button"
              class="h-11 px-6 rounded-full border border-[#F59E0B]/50 bg-[#FEF3C7] text-[#B45309] text-sm font-medium hover:border-[#D97706] cursor-pointer"
              @click="retryFlaggedQuestions"
            >
              Làm lại câu gắn cờ ({{ activeFlaggedCount }})
            </button>
            <button
              type="button"
              class="h-11 px-6 rounded-full border border-[rgba(30,36,43,0.2)] text-sm font-medium hover:border-[#3B66A8] cursor-pointer"
              @click="restartFullQuiz"
            >
              Làm lại từ đầu
            </button>
            <RouterLink
              :to="backToBookPath"
              class="h-11 px-6 rounded-full btn-pastel text-white text-sm font-medium inline-flex items-center no-underline"
            >
              Về mục lục sách
            </RouterLink>
          </div>

          <div class="mt-10">
            <FriendsBoard :chapter-id="chapterId" :chapter-number="chapter?.chapter_number" :refresh-key="boardRefreshKey" />
          </div>
        </div>
      </template>
    </main>

    <AppFooter />

    <!-- Question Report Modal -->
    <Teleport to="body">
      <div
        v-if="showReportModal"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1E242B]/50 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-modal-title"
        @click.self="showReportModal = false"
      >
        <div class="w-full max-w-[440px] rounded-3xl bg-[#FAFBF7] border border-[rgba(59,102,168,0.2)] shadow-xl p-6 space-y-4">
          <div class="flex items-center justify-between gap-2">
            <h2 id="report-modal-title" class="font-serif-display text-xl font-bold text-[#1E242B]">
              Báo cáo câu hỏi #{{ currentIndex + 1 }}
            </h2>
            <button
              type="button"
              @click="showReportModal = false"
              class="w-8 h-8 rounded-full bg-[#EEF3F8] text-[#1E242B] flex items-center justify-center cursor-pointer"
              aria-label="Đóng"
            >
              ✕
            </button>
          </div>

          <div class="space-y-2">
            <span class="block text-xs font-mono font-semibold text-[#5A6570]">CHỌN LÝ DO:</span>
            <div class="grid grid-cols-2 gap-2">
              <button
                type="button"
                @click="reportReason = 'Sai kiến thức'"
                class="h-10 rounded-xl text-xs font-semibold border transition-colors cursor-pointer"
                :class="reportReason === 'Sai kiến thức' ? 'bg-[#EEF3F8] border-[#3B66A8] text-[#3B66A8]' : 'bg-white border-[rgba(30,36,43,0.14)] text-[#5A6570]'"
              >
                Sai kiến thức
              </button>
              <button
                type="button"
                @click="reportReason = 'Vấn đề bản quyền'"
                class="h-10 rounded-xl text-xs font-semibold border transition-colors cursor-pointer"
                :class="reportReason === 'Vấn đề bản quyền' ? 'bg-[#FEF2F2] border-[#B91C1C] text-[#B91C1C]' : 'bg-white border-[rgba(30,36,43,0.14)] text-[#5A6570]'"
              >
                Vấn đề bản quyền
              </button>
            </div>
          </div>

          <div>
            <label for="report-note" class="block text-xs font-mono font-semibold text-[#5A6570] mb-1.5">GHI CHÚ THÊM (TÙY CHỌN):</label>
            <textarea
              id="report-note"
              v-model="reportNote"
              rows="3"
              placeholder="Mô tả ngắn vấn đề của câu hỏi..."
              class="w-full p-3 rounded-xl border border-[rgba(30,36,43,0.16)] bg-white text-sm resize-none"
            ></textarea>
          </div>

          <div class="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              @click="showReportModal = false"
              class="h-10 px-4 rounded-full border border-[rgba(30,36,43,0.16)] text-xs font-semibold text-[#5A6570] cursor-pointer"
            >
              Đóng
            </button>
            <a
              :href="reportMailtoHref"
              @click="showReportModal = false"
              class="h-10 px-5 rounded-full btn-pastel text-white text-xs font-semibold inline-flex items-center no-underline"
            >
              Gửi báo cáo qua Email →
            </a>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.option-card {
  width: 100%;
  text-align: left;
  background: #ffffff;
  border: 1.5px solid rgba(30, 36, 43, 0.14);
  border-radius: 14px;
  padding: 15px 18px;
  display: flex;
  align-items: center;
  gap: 14px;
  transition: transform 150ms ease, border-color 150ms ease, background 150ms ease, opacity 150ms ease;
  cursor: pointer;
}
.option-card:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: #3b66a8;
  background: #f8fafd;
}
.option-card:focus-visible,
.map-tile:focus-visible,
.flag-btn:focus-visible {
  outline: 2px solid #3b66a8;
  outline-offset: 2px;
}
.option-card.is-selected {
  border-color: #3b66a8;
  background: #eef3f8;
}
.option-card.is-correct {
  background: #ecfdf5;
  border-color: #4b745d;
  color: #166534;
}
.option-card.is-correct .opt-key {
  background: #4b745d;
  border-color: #4b745d;
  color: #ffffff;
}
.option-card.is-wrong {
  background: #fef2f2;
  border-color: #b91c1c;
  color: #b91c1c;
}
.option-card.is-wrong .opt-key {
  background: #b91c1c;
  border-color: #b91c1c;
  color: #ffffff;
}
.option-card.is-dimmed {
  opacity: 0.68;
}

/* Map bar tiles */
.map-tile.is-unanswered {
  background: #f8fafc;
  border-color: rgba(30, 36, 43, 0.14);
  color: #5a6570;
}
.map-tile.is-unanswered:hover {
  border-color: #3b66a8;
  color: #1e242b;
}
.map-tile.is-correct {
  background: #ecfdf5;
  border-color: #4b745d;
  color: #166534;
}
.map-tile.is-wrong {
  background: #fef2f2;
  border-color: #b91c1c;
  color: #b91c1c;
}
.map-tile.is-current {
  box-shadow: 0 0 0 2px #ffffff, 0 0 0 4px #3b66a8;
  transform: scale(1.04);
  z-index: 2;
}
</style>
