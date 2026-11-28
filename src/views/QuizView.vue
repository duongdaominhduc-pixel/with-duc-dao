<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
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

const route = useRoute();
const chapterId = String(route.params.chapterId || '');

const chapter = ref<ChapterContext | null>(null);
const allQuestions = ref<QuestionItem[]>([]);
const activeQuestions = ref<QuestionItem[]>([]);
const loading = ref(true);

const currentIndex = ref(0);
const selectedIds = ref<string[]>([]);
const isChecked = ref(false);
const lastIsCorrect = ref(false);
const score = ref(0);
const wrongQuestionIds = ref<string[]>([]);
const isFinished = ref(false);
const isRetryWrongMode = ref(false);
const startedAt = ref(Date.now());

const syncState = ref<'idle' | 'saving' | 'saved' | 'error'>('idle');
const syncError = ref('');
const boardRefreshKey = ref(0);

const currentQuestion = computed(() => activeQuestions.value[currentIndex.value] || null);
const wrongQuestionsCount = computed(() => wrongQuestionIds.value.length);
const progressPercent = computed(() => {
  if (activeQuestions.value.length === 0) return 0;
  return Math.round(((currentIndex.value + 1) / activeQuestions.value.length) * 100);
});
const backToBookPath = computed(() =>
  chapter.value?.book ? `/book/${chapter.value.book.slug}` : '/'
);

onMounted(async () => {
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

function toggleOption(optionId: string) {
  if (isChecked.value || !currentQuestion.value) return;
  if (currentQuestion.value.question_type === 'single_choice') {
    selectedIds.value = [optionId];
    return;
  }
  if (selectedIds.value.includes(optionId)) {
    selectedIds.value = selectedIds.value.filter((id) => id !== optionId);
  } else {
    selectedIds.value = [...selectedIds.value, optionId];
  }
}

function getOptionClass(optionId: string) {
  const isSelected = selectedIds.value.includes(optionId);
  if (!isChecked.value || !currentQuestion.value) {
    return isSelected ? 'is-selected' : '';
  }
  const isCorrectOption = currentQuestion.value.correct_option_ids.includes(optionId);
  if (isCorrectOption) return 'is-correct';
  if (isSelected && !isCorrectOption) return 'is-wrong';
  return '';
}

async function handleMainAction() {
  if (!currentQuestion.value) return;

  if (!isChecked.value) {
    if (selectedIds.value.length === 0) return;
    const ok = evaluateAnswer(currentQuestion.value, selectedIds.value);
    lastIsCorrect.value = ok;
    if (ok) {
      score.value += 1;
    } else if (!wrongQuestionIds.value.includes(currentQuestion.value.id)) {
      wrongQuestionIds.value = [...wrongQuestionIds.value, currentQuestion.value.id];
    }
    isChecked.value = true;
    return;
  }

  if (currentIndex.value + 1 < activeQuestions.value.length) {
    currentIndex.value += 1;
    selectedIds.value = [];
    isChecked.value = false;
    return;
  }

  isFinished.value = true;
  if (!isRetryWrongMode.value && allQuestions.value.length > 0) {
    syncState.value = 'saving';
    const duration = Math.round((Date.now() - startedAt.value) / 1000);
    const res = await submitChapterAttempt(chapterId, score.value, allQuestions.value.length, duration);
    if (res.ok) {
      syncState.value = 'saved';
      boardRefreshKey.value += 1;
    } else {
      syncState.value = 'error';
      syncError.value = res.errorMessage || 'Không thể đồng bộ lên Supabase.';
    }
  }
}

function restartFullQuiz() {
  activeQuestions.value = allQuestions.value;
  isRetryWrongMode.value = false;
  currentIndex.value = 0;
  selectedIds.value = [];
  isChecked.value = false;
  score.value = 0;
  wrongQuestionIds.value = [];
  isFinished.value = false;
  syncState.value = 'idle';
  syncError.value = '';
  startedAt.value = Date.now();
}

function retryWrongQuestions() {
  const wrongSet = new Set(wrongQuestionIds.value);
  const filtered = allQuestions.value.filter((q) => wrongSet.has(q.id));
  if (filtered.length === 0) return;
  activeQuestions.value = filtered;
  isRetryWrongMode.value = true;
  currentIndex.value = 0;
  selectedIds.value = [];
  isChecked.value = false;
  score.value = 0;
  wrongQuestionIds.value = [];
  isFinished.value = false;
  syncState.value = 'idle';
  syncError.value = '';
  startedAt.value = Date.now();
}
</script>

<template>
  <div class="min-h-[100dvh] flex flex-col">
    <ParallaxSky variant="subpage" />

    <header class="sticky top-0 z-40 bg-gradient-to-r from-[#4E6E96]/95 to-[#5C7FA8]/95 backdrop-blur-md border-b border-[#3D597D]/40 shadow-[0_8px_22px_-12px_rgba(45,68,99,0.4)] text-white">
      <div class="w-full max-w-[1040px] mx-auto px-[clamp(16px,4vw,48px)] h-[68px] flex items-center justify-between gap-4">
        <RouterLink :to="backToBookPath" class="text-sm font-medium text-white/85 hover:text-white no-underline shrink-0">
          ← Thoát
        </RouterLink>
        <span class="font-serif-display text-lg sm:text-xl font-semibold truncate">
          {{ chapter ? `Chương ${chapter.chapter_number}: ${chapter.title}` : 'Quiz Chương' }}
        </span>
        <span id="counter" class="font-mono text-sm shrink-0">
          {{ activeQuestions.length > 0 ? `${String(currentIndex + 1).padStart(2, '0')} / ${String(activeQuestions.length).padStart(2, '0')}` : '00 / 00' }}
        </span>
      </div>
      <div class="w-full h-[3px] bg-[#E5E9EF]">
        <div
          id="progress-bar"
          class="h-full bg-gradient-to-r from-[#60A5FA] via-[#3B66A8] to-[#4B745D] transition-all duration-500"
          :style="{ width: `${progressPercent}%` }"
        ></div>
      </div>
    </header>

    <main class="relative z-10 flex-1 w-full max-w-[820px] mx-auto px-[clamp(16px,4vw,48px)] py-8 md:py-12 flex flex-col justify-between">
      <div v-if="loading" class="py-12 text-center font-mono text-sm text-[#5A6570]">
        Đang tải câu hỏi từ Supabase...
      </div>

      <div v-else-if="activeQuestions.length === 0" class="bg-white/90 border border-dashed border-[rgba(30,36,43,0.2)] rounded-2xl p-10 text-center text-[#5A6570]">
        Chương này chưa có câu hỏi Quiz.
        <RouterLink :to="backToBookPath" class="underline text-[#3B66A8] ml-1">Quay lại mục lục sách</RouterLink>.
      </div>

      <template v-else>
        <div v-if="!isFinished && currentQuestion" id="quiz-stage" class="bg-white/95 border border-[rgba(30,36,43,0.12)] rounded-2xl p-6 sm:p-9 shadow-[0_18px_45px_-28px_rgba(30,36,43,0.18)]">
          <div class="flex flex-wrap items-center gap-3 mb-5">
            <span id="q-type" class="font-mono text-xs px-3 py-1 rounded-full bg-[#EEF3F8] text-[#3B66A8] font-medium">
              {{ currentQuestion.question_type === 'multi_select' ? 'Chọn nhiều đáp án' : 'Chọn 1 đáp án' }}
            </span>
            <span v-if="isRetryWrongMode" class="font-mono text-xs px-3 py-1 rounded-full bg-[#FEF3C7] text-[#B45309]">
              Ôn lại câu sai
            </span>
            <span class="font-mono text-xs text-[#5A6570]">Đồng bộ tiến độ Supabase</span>
          </div>

          <h1 id="q-prompt" class="font-serif-display font-semibold leading-snug mb-7" style="font-size: clamp(1.5rem, 2.8vw, 2.2rem);">
            {{ currentQuestion.prompt }}
          </h1>

          <div id="options-list" class="space-y-3" role="group" aria-label="Danh sách đáp án">
            <button
              v-for="opt in currentQuestion.options"
              :key="opt.id"
              type="button"
              :disabled="isChecked"
              class="option-card"
              :class="getOptionClass(opt.id)"
              @click="toggleOption(opt.id)"
            >
              <span class="font-mono text-xs uppercase w-7 h-7 rounded-lg border border-[rgba(30,36,43,0.16)] flex items-center justify-center shrink-0">
                {{ opt.id }}
              </span>
              <span class="text-[15px] font-medium">{{ opt.text }}</span>
            </button>
          </div>

          <section
            v-if="isChecked"
            id="explanation-box"
            class="mt-6 p-5 rounded-xl bg-[#FAFBF7] border border-dashed"
            :class="lastIsCorrect ? 'border-[#4B745D]' : 'border-[#B91C1C]'"
          >
            <p id="exp-status" class="font-mono text-xs font-medium mb-1" :class="lastIsCorrect ? 'text-[#166534]' : 'text-[#B91C1C]'">
              {{ lastIsCorrect ? '✓ CHÍNH XÁC' : '✕ CHƯA ĐÚNG' }}
            </p>
            <p id="exp-text" class="text-[15px] text-[#1E242B]">
              {{ currentQuestion.explanation || 'Hãy đối chiếu lại đáp án được tô xanh ở trên.' }}
            </p>
          </section>
        </div>

        <div v-else id="summary-stage" class="text-center py-10 bg-white/95 border border-[rgba(30,36,43,0.12)] rounded-2xl p-8 shadow-[0_18px_45px_-28px_rgba(30,36,43,0.18)]">
          <p class="font-mono text-xs uppercase tracking-wider text-[#3B66A8] mb-2">
            {{ isRetryWrongMode ? 'HOÀN THÀNH ÔN CÂU SAI' : `HOÀN THÀNH CHƯƠNG ${chapter?.chapter_number ?? ''}` }}
          </p>
          <h2 id="summary-score" class="font-serif-display text-6xl font-semibold mb-3">
            {{ score }} / {{ activeQuestions.length }}
          </h2>
          <p v-if="!isRetryWrongMode && syncState === 'saving'" class="text-[#5A6570] mb-8 font-mono text-xs">
            Đang lưu kết quả lên Supabase...
          </p>
          <p v-else-if="!isRetryWrongMode && syncState === 'saved'" class="text-[#4B745D] mb-8 font-medium text-sm">
            ✓ Điểm và tiến độ chương đã được đồng bộ lên Supabase.
          </p>
          <p v-else-if="syncState === 'error'" class="text-[#B91C1C] mb-8 text-sm">
            {{ syncError }}
          </p>
          <p v-else class="text-[#5A6570] mb-8 text-sm">
            Lượt ôn tập câu sai hoàn tất (không ghi đè tổng số câu của chương).
          </p>

          <div class="flex flex-wrap justify-center gap-3">
            <button
              v-if="wrongQuestionsCount > 0"
              type="button"
              class="h-11 px-6 rounded-full border border-[#B91C1C]/35 bg-[#FEF2F2] text-[#B91C1C] text-sm font-medium hover:border-[#B91C1C] cursor-pointer"
              @click="retryWrongQuestions"
            >
              Làm lại các câu sai ({{ wrongQuestionsCount }})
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

        <div v-if="!isFinished" id="action-bar" class="mt-8 pt-5 border-t border-[rgba(30,36,43,0.1)] flex flex-wrap items-center justify-between gap-4">
          <span class="text-sm text-[#5A6570]">
            Điểm tạm tính: <strong class="font-mono text-[#1E242B]">{{ score }}</strong>
          </span>
          <button
            id="main-btn"
            type="button"
            :disabled="selectedIds.length === 0"
            class="h-11 px-7 rounded-full bg-[#3B66A8] disabled:bg-[#CBD5E1] text-white text-sm font-medium transition-colors cursor-pointer disabled:cursor-not-allowed"
            @click="handleMainAction"
          >
            {{ !isChecked ? 'Kiểm tra' : currentIndex + 1 < activeQuestions.length ? 'Câu tiếp theo →' : 'Xem tổng kết →' }}
          </button>
        </div>
      </template>
    </main>

    <AppFooter />
  </div>
</template>

<style scoped>
.option-card {
  width: 100%;
  text-align: left;
  background: #ffffff;
  border: 1px solid rgba(30, 36, 43, 0.14);
  border-radius: 14px;
  padding: 16px 20px;
  display: flex;
  align-items: center;
  gap: 14px;
  transition: transform 150ms ease, border-color 150ms ease, background 150ms ease;
  cursor: pointer;
}
.option-card:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: #3b66a8;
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
.option-card.is-wrong {
  background: #fef2f2;
  border-color: #b91c1c;
  color: #b91c1c;
}
</style>
