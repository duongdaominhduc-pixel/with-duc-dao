<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppHeader from '../components/AppHeader.vue';
import AppFooter from '../components/AppFooter.vue';
import ParallaxSky from '../components/ParallaxSky.vue';
import { loadCatalog } from '../lib/contentLoader';
import {
  getReviewQueue,
  recordQuizWrongQuestions,
  resolveReviewFlashcard,
} from '../services/retentionService';
import type { ReviewFlashcardItem, ReviewQuizItem } from '../types/retention';

const route = useRoute();
const router = useRouter();

const loading = ref(true);
const booksList = ref<Array<{ slug: string; title: string }>>([]);
const selectedBook = ref<string>(typeof route.query.book === 'string' ? route.query.book : 'all');
const mode = ref<'quiz' | 'flashcard'>('quiz');

const quizzes = ref<ReviewQuizItem[]>([]);
const flashcards = ref<ReviewFlashcardItem[]>([]);

const quizIndex = ref(0);
const selectedOptions = ref<string[]>([]);
const quizChecked = ref(false);

const flashIndex = ref(0);
const flashFlipped = ref(false);

async function fetchQueue() {
  loading.value = true;
  try {
    const [catalog, queue] = await Promise.all([
      loadCatalog(),
      getReviewQueue(selectedBook.value),
    ]);
    booksList.value = catalog.books.map((b) => ({ slug: b.slug, title: b.title }));
    quizzes.value = queue.quizzes;
    flashcards.value = queue.flashcards;
    quizIndex.value = 0;
    flashIndex.value = 0;
    selectedOptions.value = [];
    quizChecked.value = false;
    flashFlipped.value = false;

    if (quizzes.value.length === 0 && flashcards.value.length > 0) {
      mode.value = 'flashcard';
    }
  } finally {
    loading.value = false;
  }
}

onMounted(fetchQueue);

watch(
  () => route.query.book,
  (nextBook) => {
    const next = typeof nextBook === 'string' && nextBook ? nextBook : 'all';
    if (next !== selectedBook.value) {
      selectedBook.value = next;
      fetchQueue();
    }
  }
);

function onScopeChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  selectedBook.value = value;
  router.replace(value === 'all' ? '/review' : `/review?book=${encodeURIComponent(value)}`);
  fetchQueue();
}

const currentQuiz = computed(() => quizzes.value[quizIndex.value] || null);
const currentFlashcard = computed(() => flashcards.value[flashIndex.value] || null);

const isQuizCorrect = computed(() => {
  const q = currentQuiz.value;
  if (!q) return false;
  const expected = new Set(q.correctOptionIds);
  const actual = new Set(selectedOptions.value);
  return expected.size === actual.size && [...expected].every((id) => actual.has(id));
});

function toggleOption(optionId: string) {
  if (quizChecked.value || !currentQuiz.value) return;
  if (currentQuiz.value.questionType === 'single_choice') {
    selectedOptions.value = [optionId];
  } else {
    selectedOptions.value = selectedOptions.value.includes(optionId)
      ? selectedOptions.value.filter((id) => id !== optionId)
      : [...selectedOptions.value, optionId];
  }
}

async function resolveCurrentQuiz() {
  const q = currentQuiz.value;
  if (!q) return;
  quizzes.value = quizzes.value.filter((item) => item.id !== q.id);
  selectedOptions.value = [];
  quizChecked.value = false;
  if (quizIndex.value >= quizzes.value.length) quizIndex.value = 0;
  await recordQuizWrongQuestions(q.chapterId, [], [q.id]);
}

function nextQuiz() {
  if (quizzes.value.length === 0) return;
  quizIndex.value = (quizIndex.value + 1) % quizzes.value.length;
  selectedOptions.value = [];
  quizChecked.value = false;
}

async function masterCurrentFlashcard() {
  const card = currentFlashcard.value;
  if (!card) return;
  flashcards.value = flashcards.value.filter((item) => item.id !== card.id);
  flashFlipped.value = false;
  if (flashIndex.value >= flashcards.value.length) flashIndex.value = 0;
  await resolveReviewFlashcard(card.chapterId, card.id);
}

function nextFlashcard() {
  if (flashcards.value.length === 0) return;
  flashIndex.value = (flashIndex.value + 1) % flashcards.value.length;
  flashFlipped.value = false;
}
</script>

<template>
  <div class="min-h-screen flex flex-col relative">
    <ParallaxSky variant="subpage" />
    <AppHeader />

    <main class="relative z-10 flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div class="rounded-3xl bg-white/90 backdrop-blur-md border border-[#3B66A8]/15 p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div class="text-xs font-mono uppercase tracking-wider text-[#3B66A8] font-semibold">
            Phòng Ôn tập
          </div>
          <h1 class="font-serif-display text-2xl font-bold text-[#1E242B]">
            {{ selectedBook === 'all' ? 'Ôn tập tổng hợp (Tất cả sách)' : `Ôn tập riêng: ${booksList.find((b) => b.slug === selectedBook)?.title || selectedBook}` }}
          </h1>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <select
            :value="selectedBook"
            @change="onScopeChange"
            class="h-10 px-3.5 rounded-xl bg-white border border-[#CBD5E1] text-sm font-medium text-[#1E242B] cursor-pointer"
          >
            <option value="all">Tất cả sách</option>
            <option v-for="b in booksList" :key="b.slug" :value="b.slug">
              {{ b.title }}
            </option>
          </select>

          <div class="inline-flex rounded-xl bg-[#F1F5F9] p-1">
            <button
              type="button"
              @click="mode = 'quiz'"
              :class="[
                'px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors',
                mode === 'quiz' ? 'bg-white text-[#3B66A8] shadow-sm' : 'text-[#5A6570]',
              ]"
            >
              Câu Quiz sai ({{ quizzes.length }})
            </button>
            <button
              type="button"
              @click="mode = 'flashcard'"
              :class="[
                'px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors',
                mode === 'flashcard' ? 'bg-white text-[#3B66A8] shadow-sm' : 'text-[#5A6570]',
              ]"
            >
              Flashcard cần ôn ({{ flashcards.length }})
            </button>
          </div>
        </div>
      </div>

      <div v-if="loading" class="rounded-3xl bg-white/85 border border-[#CBD5E1] p-10 text-center text-sm text-[#5A6570]">
        Đang tải hàng đợi ôn tập...
      </div>

      <!-- QUIZ REVIEW MODE -->
      <template v-else-if="mode === 'quiz'">
        <div v-if="!currentQuiz" class="rounded-3xl bg-white/90 border border-[#3B66A8]/15 p-10 text-center space-y-3 shadow-sm">
          <h2 class="font-serif-display text-2xl font-bold text-[#1E242B]">Sạch bóng câu Quiz sai!</h2>
          <p class="text-sm text-[#5A6570]">Không còn câu sai nào trong phạm vi bạn đang chọn.</p>
          <RouterLink to="/" class="btn-pastel inline-flex px-5 py-2.5 rounded-xl text-white text-sm font-semibold no-underline">
            Về trang chủ
          </RouterLink>
        </div>

        <div v-else class="rounded-3xl bg-white/90 backdrop-blur-md border border-[#3B66A8]/15 p-6 sm:p-8 space-y-5 shadow-sm">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="px-3 py-1 rounded-full bg-[#EEF3F8] text-[#3B66A8] text-xs font-mono font-semibold">
              {{ currentQuiz.bookTitle }} · {{ currentQuiz.chapterLabel }}
            </span>
            <span class="text-xs font-mono text-[#5A6570]">
              Câu {{ quizIndex + 1 }} / {{ quizzes.length }}
            </span>
          </div>

          <h2 class="font-serif-display text-xl sm:text-2xl font-bold text-[#1E242B]">
            {{ currentQuiz.prompt }}
          </h2>

          <div class="space-y-2.5">
            <button
              v-for="opt in currentQuiz.options"
              :key="opt.id"
              type="button"
              :disabled="quizChecked"
              @click="toggleOption(opt.id)"
              :class="[
                'w-full text-left px-4 py-3.5 rounded-2xl border-2 text-sm flex items-center gap-3 transition-all cursor-pointer',
                quizChecked && currentQuiz.correctOptionIds.includes(opt.id)
                  ? 'bg-[#ECFDF5] border-[#4B745D] text-[#166534] font-semibold'
                  : quizChecked && selectedOptions.includes(opt.id)
                    ? 'bg-[#FEF2F2] border-[#B91C1C] text-[#991B1B]'
                    : selectedOptions.includes(opt.id)
                      ? 'bg-[#EEF3F8] border-[#3B66A8] text-[#1E242B] font-semibold'
                      : 'bg-white border-[#CBD5E1] hover:border-[#3B66A8] text-[#1E242B]',
              ]"
            >
              <span class="w-7 h-7 rounded-lg bg-[#F1F5F9] text-[#1E242B] font-mono text-xs font-bold flex items-center justify-center uppercase shrink-0">
                {{ opt.id }}
              </span>
              <span>{{ opt.text }}</span>
            </button>
          </div>

          <div
            v-if="quizChecked"
            :class="[
              'rounded-2xl p-4 border space-y-1.5',
              isQuizCorrect ? 'bg-[#ECFDF5] border-[#4B745D]/30' : 'bg-[#FEF2F2] border-[#B91C1C]/30',
            ]"
          >
            <div :class="['font-serif-display font-bold text-base', isQuizCorrect ? 'text-[#4B745D]' : 'text-[#B91C1C]']">
              {{ isQuizCorrect ? 'Chính xác! Câu này sẵn sàng gỡ khỏi hàng đợi.' : 'Chưa đúng rồi — xem lại giải thích nhé:' }}
            </div>
            <p class="text-sm text-[#1E242B]">{{ currentQuiz.explanation }}</p>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              @click="nextQuiz"
              class="px-4 py-2 rounded-xl bg-white border border-[#CBD5E1] text-xs font-semibold text-[#5A6570] hover:bg-[#F8FAFC] cursor-pointer"
            >
              Bỏ qua sang câu sau →
            </button>

            <button
              v-if="!quizChecked"
              type="button"
              :disabled="selectedOptions.length === 0"
              @click="quizChecked = true"
              class="btn-pastel px-5 py-2.5 rounded-xl text-white text-sm font-semibold disabled:opacity-40 cursor-pointer"
            >
              Kiểm tra đáp án
            </button>
            <button
              v-else-if="isQuizCorrect"
              type="button"
              @click="resolveCurrentQuiz"
              class="px-5 py-2.5 rounded-xl bg-[#4B745D] hover:bg-[#3d604c] text-white text-sm font-semibold cursor-pointer"
            >
              Đã hiểu · Gỡ khỏi hàng đợi ✓
            </button>
            <button
              v-else
              type="button"
              @click="selectedOptions = []; quizChecked = false"
              class="btn-pastel px-5 py-2.5 rounded-xl text-white text-sm font-semibold cursor-pointer"
            >
              Làm lại câu này
            </button>
          </div>
        </div>
      </template>

      <!-- FLASHCARD REVIEW MODE -->
      <template v-else>
        <div v-if="!currentFlashcard" class="rounded-3xl bg-white/90 border border-[#3B66A8]/15 p-10 text-center space-y-3 shadow-sm">
          <h2 class="font-serif-display text-2xl font-bold text-[#1E242B]">Đã thuộc hết Flashcard cần ôn!</h2>
          <p class="text-sm text-[#5A6570]">Không còn thẻ nào trong hàng đợi ôn tập của phạm vi này.</p>
          <RouterLink to="/" class="btn-pastel inline-flex px-5 py-2.5 rounded-xl text-white text-sm font-semibold no-underline">
            Về trang chủ
          </RouterLink>
        </div>

        <div v-else class="max-w-2xl mx-auto space-y-5">
          <div class="flex items-center justify-between text-xs font-mono text-[#5A6570]">
            <span class="px-3 py-1 rounded-full bg-[#EEF3F8] text-[#3B66A8] font-semibold">
              {{ currentFlashcard.bookTitle }} · {{ currentFlashcard.chapterLabel }}
            </span>
            <span>Thẻ {{ flashIndex + 1 }} / {{ flashcards.length }}</span>
          </div>

          <button
            type="button"
            @click="flashFlipped = !flashFlipped"
            class="w-full min-h-[240px] rounded-3xl bg-white/95 border border-[#3B66A8]/20 p-8 flex flex-col items-center justify-center text-center shadow-sm cursor-pointer transition-all hover:shadow-md"
          >
            <span class="text-xs font-mono uppercase tracking-wider text-[#3B66A8] mb-3">
              {{ flashFlipped ? 'Đáp án · Bấm để lật lại' : 'Mặt trước · Bấm để xem đáp án' }}
            </span>
            <div class="font-serif-display text-xl sm:text-2xl font-bold text-[#1E242B]">
              {{ flashFlipped ? currentFlashcard.backText : currentFlashcard.frontText }}
            </div>
            <div v-if="!flashFlipped && currentFlashcard.hint" class="text-xs text-[#5A6570] mt-3">
              Gợi ý: {{ currentFlashcard.hint }}
            </div>
          </button>

          <div class="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              @click="nextFlashcard"
              class="px-5 py-2.5 rounded-xl bg-white border border-[#CBD5E1] text-sm font-semibold text-[#5A6570] hover:bg-[#F8FAFC] cursor-pointer"
            >
              Vẫn cần ôn · Thẻ sau →
            </button>
            <button
              type="button"
              @click="masterCurrentFlashcard"
              class="px-5 py-2.5 rounded-xl bg-[#4B745D] hover:bg-[#3d604c] text-white text-sm font-semibold cursor-pointer"
            >
              Đã thuộc · Gỡ khỏi hàng đợi ✓
            </button>
          </div>
        </div>
      </template>
    </main>

    <AppFooter />
  </div>
</template>
