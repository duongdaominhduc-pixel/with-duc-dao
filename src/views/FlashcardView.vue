<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import AppFooter from '../components/AppFooter.vue';
import ParallaxSky from '../components/ParallaxSky.vue';
import FriendsBoard from '../components/FriendsBoard.vue';
import { getSession } from '../services/authService';
import {
  getChapterContext,
  getFlashcardsByChapter,
  saveFlashcardMastery,
  type ChapterContext,
  type FlashcardItem,
} from '../services/studyService';
import { saveFlashcardStates } from '../services/retentionService';

const route = useRoute();
const chapterId = String(route.params.chapterId || '');

const chapter = ref<ChapterContext | null>(null);
const flashcards = ref<FlashcardItem[]>([]);
const masteredIds = ref<string[]>([]);
const reviewIds = ref<string[]>([]);
const loading = ref(true);

const currentIndex = ref(0);
const isFlipped = ref(false);
const isCompleted = ref(false);
const isSaving = ref(false);
const saveMessage = ref('');

const currentCard = computed(() => flashcards.value[currentIndex.value] || null);
const isCurrentMastered = computed(() =>
  currentCard.value ? masteredIds.value.includes(currentCard.value.id) : false
);
const isCurrentReview = computed(() =>
  currentCard.value ? reviewIds.value.includes(currentCard.value.id) : false
);
const backToBookPath = computed(() =>
  chapter.value?.book ? `/book/${chapter.value.book.slug}` : '/'
);

onMounted(async () => {
  const session = await getSession();
  const [ctx, fcRes] = await Promise.all([
    getChapterContext(chapterId),
    getFlashcardsByChapter(chapterId, session?.user?.id || null),
  ]);
  chapter.value = ctx;
  flashcards.value = fcRes.flashcards;
  masteredIds.value = fcRes.masteredIds;
  if (session?.user) {
    const { getRetentionSummary } = await import('../services/retentionService');
    const row = (await getRetentionSummary()).progressRows.find((r) => r.chapter_id === chapterId);
    reviewIds.value = row?.review_flashcard_ids ? [...row.review_flashcard_ids] : [];
  }
  loading.value = false;
});

function flipCard() {
  if (!currentCard.value) return;
  isFlipped.value = !isFlipped.value;
}

async function markCard(mastered: boolean) {
  if (!currentCard.value) return;
  const cardId = currentCard.value.id;
  let nextIds = masteredIds.value;
  let nextReview = reviewIds.value;
  let changed = false;

  if (mastered && !nextIds.includes(cardId)) {
    nextIds = [...nextIds, cardId];
    changed = true;
  } else if (!mastered && nextIds.includes(cardId)) {
    nextIds = nextIds.filter((id) => id !== cardId);
    changed = true;
  }

  if (mastered) {
    if (nextReview.includes(cardId)) {
      nextReview = nextReview.filter((id) => id !== cardId);
      changed = true;
    }
  } else if (!nextReview.includes(cardId)) {
    nextReview = [...nextReview, cardId];
    changed = true;
  }

  if (changed) {
    masteredIds.value = nextIds;
    reviewIds.value = nextReview;
    isSaving.value = true;
    const [legacy, states] = await Promise.all([
      saveFlashcardMastery(chapterId, nextIds),
      saveFlashcardStates(chapterId, nextIds, nextReview).then(
        () => ({ ok: true }),
        (e) => ({ ok: false, errorMessage: e instanceof Error ? e.message : 'Lỗi đồng bộ' }),
      ),
    ]);
    isSaving.value = false;
    const legacyMsg = (legacy as { errorMessage?: string }).errorMessage || '';
    const statesMsg = (states as { errorMessage?: string }).errorMessage || '';
    saveMessage.value =
      legacy.ok && states.ok
        ? '✓ Đã đồng bộ Supabase'
        : legacy.ok || states.ok
          ? '✓ Đã đồng bộ Supabase'
          : legacyMsg || statesMsg || 'Lỗi đồng bộ';
  }

  isFlipped.value = false;
  if (currentIndex.value + 1 < flashcards.value.length) {
    currentIndex.value += 1;
  } else {
    isCompleted.value = true;
  }
}

function restartDeck() {
  currentIndex.value = 0;
  isFlipped.value = false;
  isCompleted.value = false;
}
</script>

<template>
  <div class="min-h-[100dvh] flex flex-col">
    <ParallaxSky variant="subpage" />

    <header class="sticky top-0 z-40 bg-gradient-to-r from-[#4E6E96]/95 to-[#5C7FA8]/95 backdrop-blur-md border-b border-[#3D597D]/40 shadow-[0_8px_22px_-12px_rgba(45,68,99,0.4)] text-white">
      <div class="w-full max-w-[1040px] mx-auto px-[clamp(16px,4vw,48px)] h-[68px] flex items-center justify-between gap-4">
        <RouterLink :to="backToBookPath" class="text-sm font-medium text-white/85 hover:text-white no-underline">
          ← Quay lại sách
        </RouterLink>
        <span class="font-serif-display text-xl font-semibold truncate">
          {{ chapter ? `Flashcard · Chương ${chapter.chapter_number}` : 'Flashcard' }}
        </span>
        <span id="fc-counter" class="font-mono text-sm shrink-0">
          {{ flashcards.length > 0 ? `${String(currentIndex + 1).padStart(2, '0')} / ${String(flashcards.length).padStart(2, '0')}` : '00 / 00' }}
        </span>
      </div>
    </header>

    <main class="relative z-10 flex-1 w-full max-w-[820px] mx-auto px-[clamp(16px,4vw,48px)] py-10 md:py-14 space-y-12">
      <div v-if="loading" class="py-12 text-center font-mono text-sm text-[#5A6570]">
        Đang tải thẻ Flashcard từ Supabase...
      </div>

      <div v-else-if="flashcards.length === 0" class="bg-white/90 border border-dashed border-[rgba(30,36,43,0.2)] rounded-2xl p-10 text-center text-[#5A6570]">
        Chương này chưa có thẻ Flashcard.
        <RouterLink :to="backToBookPath" class="underline text-[#3B66A8] ml-1">Quay lại mục lục sách</RouterLink>.
      </div>

      <section v-else-if="!isCompleted && currentCard" aria-labelledby="fc-heading">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h1 id="fc-heading" class="font-mono text-xs text-[#5A6570]">
            ĐÃ NHỚ: <strong class="text-[#4B745D]">{{ masteredIds.length }} / {{ flashcards.length }}</strong> THẺ
          </h1>
          <span v-if="isSaving" class="font-mono text-xs text-[#3B66A8]">Đang lưu...</span>
          <span v-else-if="saveMessage" class="font-mono text-xs text-[#4B745D]">{{ saveMessage }}</span>
        </div>

        <div class="perspective">
          <div
            id="card"
            class="flip-card"
            :class="{ 'is-flipped': isFlipped }"
            role="button"
            tabindex="0"
            aria-label="Lật thẻ Flashcard"
            @click="flipCard"
            @keydown.space.prevent="flipCard"
          >
            <div class="flip-face">
              <div class="flex items-center gap-2 mb-4">
                <span id="fc-hint" class="font-mono text-xs text-[#5A6570]">
                  MẶT TRƯỚC{{ currentCard.hint ? ` · ${currentCard.hint.toUpperCase()}` : '' }}
                </span>
                <span v-if="isCurrentMastered" class="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#4B745D]">
                  Đã nhớ
                </span>
                <span v-else-if="isCurrentReview" class="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[#FEF2F2] text-[#B91C1C]">
                  Cần ôn lại
                </span>
              </div>
              <span id="fc-front" class="font-serif-display font-semibold mb-5" style="font-size: clamp(1.8rem, 4vw, 2.8rem);">
                {{ currentCard.front_text }}
              </span>
              <span class="font-mono text-xs text-[#3B66A8]">Nhấn vào thẻ hoặc phím Space để lật</span>
            </div>

            <div class="flip-face flip-back">
              <span class="font-mono text-xs text-[#CBD5E1] mb-4">MẶT SAU · GIẢI NGHĨA</span>
              <p id="fc-back" class="text-base sm:text-xl max-w-md leading-relaxed">
                {{ currentCard.back_text }}
              </p>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-6">
          <button
            type="button"
            class="h-12 rounded-full border border-[rgba(30,36,43,0.18)] bg-white text-[#1E242B] font-medium text-sm hover:border-[#3B66A8] cursor-pointer"
            @click="markCard(false)"
          >
            Cần ôn lại
          </button>
          <button
            type="button"
            class="h-12 rounded-full btn-pastel text-white shadow-sm font-medium text-sm cursor-pointer"
            @click="markCard(true)"
          >
            Đã nhớ ✓
          </button>
        </div>
      </section>

      <section v-else class="text-center py-10 bg-white/95 border border-[rgba(30,36,43,0.12)] rounded-2xl p-8 shadow-[0_18px_45px_-28px_rgba(30,36,43,0.18)]">
        <p class="font-mono text-xs uppercase tracking-wider text-[#3B66A8] mb-2">HOÀN THÀNH DECK FLASHCARD</p>
        <h2 class="font-serif-display text-5xl font-semibold mb-3">
          {{ masteredIds.length }} / {{ flashcards.length }} Đã nhớ
        </h2>
        <p class="text-[#5A6570] mb-8 text-sm">Trạng thái ghi nhớ thẻ đã được lưu vào hồ sơ học tập của bạn.</p>
        <div class="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            class="h-11 px-6 rounded-full border border-[rgba(30,36,43,0.2)] text-sm font-medium hover:border-[#3B66A8] cursor-pointer"
            @click="restartDeck"
          >
            Ôn lại từ thẻ đầu
          </button>
          <RouterLink
            :to="`/quiz/${chapterId}`"
            class="h-11 px-6 rounded-full btn-pastel text-white text-sm font-medium inline-flex items-center no-underline"
          >
            Làm Quiz chương →
          </RouterLink>
        </div>
      </section>

      <FriendsBoard :chapter-id="chapterId" :chapter-number="chapter?.chapter_number" />
    </main>

    <AppFooter />
  </div>
</template>

<style scoped>
.perspective {
  perspective: 1200px;
}
.flip-card {
  position: relative;
  width: 100%;
  min-height: 280px;
  transform-style: preserve-3d;
  transition: transform 520ms cubic-bezier(0.22, 1, 0.36, 1);
  cursor: pointer;
}
.flip-card.is-flipped {
  transform: rotateY(180deg);
}
.flip-face {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
  background: #ffffff;
  border: 1px solid rgba(30, 36, 43, 0.14);
  border-radius: 20px;
  padding: clamp(20px, 4vw, 36px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  box-shadow: 0 22px 50px -30px rgba(59, 102, 168, 0.25);
}
.flip-back {
  transform: rotateY(180deg);
  background: linear-gradient(135deg, #273b59 0%, #3b66a8 100%);
  color: #fafbf7;
}
</style>
