<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import AppHeader from '../components/AppHeader.vue';
import AppFooter from '../components/AppFooter.vue';
import ParallaxSky from '../components/ParallaxSky.vue';
import { getSession } from '../services/authService';
import { getBookWithChapters, resolveBookCover, type BookItem, type ChapterItem } from '../services/catalogService';

const route = useRoute();
const book = ref<BookItem | null>(null);
const chapters = ref<ChapterItem[]>([]);
const loading = ref(true);
const expandedChapterId = ref<string | null>(null);

const completedCount = computed(() => chapters.value.filter((c) => (c.progress?.attempts_count || 0) > 0).length);
const completionPercent = computed(() =>
  chapters.value.length > 0 ? Math.round((completedCount.value / chapters.value.length) * 100) : 0
);
const totalQuestionsCount = computed(() =>
  chapters.value.reduce((sum, ch) => sum + (ch.questionCount || 0), 0)
);
const totalFlashcardsCount = computed(() =>
  chapters.value.reduce((sum, ch) => sum + (ch.flashcardCount || 0), 0)
);

// First incomplete chapter becomes the highlighted "current" step on the path
const activeChapterId = computed(() => {
  const firstUnfinished = chapters.value.find((c) => (c.progress?.attempts_count || 0) === 0);
  return firstUnfinished?.id || chapters.value[chapters.value.length - 1]?.id || null;
});

function getChapterStatus(ch: ChapterItem): 'completed' | 'active' | 'upcoming' {
  if ((ch.progress?.attempts_count || 0) > 0) return 'completed';
  if (ch.id === activeChapterId.value) return 'active';
  return 'upcoming';
}

function getConnectorColor(idx: number): string {
  const cur = chapters.value[idx];
  if (!cur) return '#DBE4F0';
  const status = getChapterStatus(cur);
  if (status === 'completed') return '#6BBF9B';
  if (status === 'active') return '#93C5FD';
  return '#DCE6F2';
}

function toggleChapterDetails(chId: string) {
  expandedChapterId.value = expandedChapterId.value === chId ? null : chId;
}

const NODE_PALETTES = [
  { bg: 'from-[#6EE7B7] to-[#34D399]', ring: '#4B745D', iconColor: '#065F46' },
  { bg: 'from-[#93C5FD] to-[#60A5FA]', ring: '#3B66A8', iconColor: '#1E3A8A' },
  { bg: 'from-[#FDE68A] to-[#FBBF24]', ring: '#D97706', iconColor: '#78350F' },
  { bg: 'from-[#FBCFE8] to-[#F472B6]', ring: '#DB2777', iconColor: '#831843' },
  { bg: 'from-[#C4B5FD] to-[#A78BFA]', ring: '#7C3AED', iconColor: '#4C1D95' },
  { bg: 'from-[#A5F3FC] to-[#22D3EE]', ring: '#0891B2', iconColor: '#164E63' },
];

function getNodePalette(idx: number) {
  return NODE_PALETTES[idx % NODE_PALETTES.length];
}

onMounted(async () => {
  const session = await getSession();
  const res = await getBookWithChapters(String(route.params.slug || ''), session?.user?.id || null);
  if (res) {
    book.value = res.book;
    chapters.value = res.chapters;
    expandedChapterId.value = activeChapterId.value;
  }
  loading.value = false;
});
</script>

<template>
  <div class="min-h-[100dvh] flex flex-col">
    <ParallaxSky variant="subpage" />
    <AppHeader />

    <main class="relative z-10 flex-1 fluid-wrap py-8 md:py-12">
      <div v-if="loading" class="py-12 text-center font-mono text-sm text-[#5A6570]">Đang tải mục lục sách...</div>

      <div v-else-if="!book" class="bg-white/90 border border-dashed border-[rgba(30,36,43,0.2)] rounded-2xl p-10 text-center text-[#5A6570]">
        Không tìm thấy cuốn sách này. <RouterLink to="/" class="underline text-[#3B66A8]">Quay lại trang chủ</RouterLink>.
      </div>

      <template v-else>
        <nav aria-label="Breadcrumb" class="flex flex-wrap items-center gap-2 text-xs font-mono text-[#5A6570] mb-7">
          <RouterLink to="/" class="hover:text-[#1E242B] no-underline text-[#5A6570]">TRANG CHỦ</RouterLink>
          <span>/</span>
          <RouterLink v-if="book.domain" :to="`/domain/${book.domain.slug}`" class="hover:text-[#1E242B] no-underline text-[#5A6570]">
            {{ book.domain.title.toUpperCase() }}
          </RouterLink>
          <span>/</span>
          <span class="text-[#3B66A8]">{{ book.title.toUpperCase() }}</span>
        </nav>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <!-- Book Summary Sidebar -->
          <aside class="lg:col-span-4 lg:sticky lg:top-24 bg-white/95 border border-[rgba(59,102,168,0.14)] rounded-3xl p-5 shadow-[0_18px_40px_-26px_rgba(30,36,43,0.2)]">
            <img :src="resolveBookCover(book.slug)" :alt="book.title" class="w-full aspect-[4/3] object-cover rounded-2xl mb-5" />
            <h1 class="font-serif-display text-3xl font-bold mb-1 text-[#1E242B]">{{ book.title }}</h1>
            <p class="text-xs font-mono text-[#5A6570] mb-3">{{ book.author }}</p>
            <p class="text-sm text-[#5A6570] leading-relaxed mb-5">{{ book.description }}</p>

            <div class="grid grid-cols-2 gap-2.5 mb-5">
              <div class="rounded-2xl bg-[#EEF3F8]/80 px-3.5 py-2.5">
                <div class="font-mono text-lg font-bold text-[#3B66A8]">{{ totalQuestionsCount }}</div>
                <div class="text-[11px] font-medium text-[#5A6570]">Câu hỏi Quiz</div>
              </div>
              <div class="rounded-2xl bg-[#ECFDF5]/90 px-3.5 py-2.5">
                <div class="font-mono text-lg font-bold text-[#4B745D]">{{ totalFlashcardsCount }}</div>
                <div class="text-[11px] font-medium text-[#5A6570]">Flashcards</div>
              </div>
            </div>

            <div>
              <div class="flex justify-between text-xs font-mono text-[#5A6570] mb-2">
                <span>TIẾN ĐỘ SÁCH</span>
                <span class="font-semibold text-[#1E242B]">{{ completedCount }}/{{ chapters.length }} CHƯƠNG ({{ completionPercent }}%)</span>
              </div>
              <div class="w-full h-2.5 bg-[#EEF3F8] rounded-full overflow-hidden">
                <div class="h-full bg-gradient-to-r from-[#60A5FA] via-[#3B66A8] to-[#4B745D] rounded-full transition-all duration-500" :style="{ width: `${completionPercent}%` }"></div>
              </div>
            </div>
          </aside>

          <!-- Cute Winding Learning Path -->
          <section aria-labelledby="chapters-title" class="lg:col-span-8">
            <div class="bg-white/90 backdrop-blur-sm border border-[rgba(59,102,168,0.14)] rounded-3xl p-5 sm:p-8 shadow-[0_20px_50px_-30px_rgba(59,102,168,0.22)] relative overflow-hidden">
              <!-- Subtle decorative clouds -->
              <img src="/assets/withducdao-clouds-pack/03-sky-accents/washi-star-cluster.webp" alt="" class="pointer-events-none select-none hidden sm:block absolute top-5 right-6 w-16 opacity-65" aria-hidden="true" />
              <img src="/assets/withducdao-clouds-pack/03-sky-accents/tiny-cloud-heart.webp" alt="" class="pointer-events-none select-none hidden sm:block absolute bottom-6 left-6 w-14 opacity-60" aria-hidden="true" />

              <div class="flex flex-wrap items-center justify-between gap-3 pb-4 mb-6 border-b border-[rgba(59,102,168,0.12)]">
                <div>
                  <span class="inline-block font-mono text-[11px] uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-[#EEF3F8] text-[#3B66A8] font-semibold mb-1.5">
                    LỘ TRÌNH HỌC TẬP
                  </span>
                  <h2 id="chapters-title" class="font-serif-display text-2xl sm:text-3xl font-bold text-[#1E242B]">
                    Bản đồ {{ String(chapters.length).padStart(2, '0') }} Chương
                  </h2>
                </div>
                <div class="flex items-center gap-3 text-[11px] font-mono text-[#5A6570]">
                  <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-[#4B745D]"></span> Đã làm</span>
                  <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-[#3B66A8]"></span> Tiếp theo</span>
                </div>
              </div>

              <div v-if="chapters.length === 0" class="bg-[#FAFBF7] border border-dashed border-[rgba(30,36,43,0.2)] rounded-2xl p-10 text-center text-[#5A6570]">
                Đang cập nhật chương &amp; câu hỏi từ repo cho cuốn sách này.
              </div>

              <!-- Winding Path Nodes -->
              <div v-else class="relative py-2">
                <div
                  v-for="(ch, idx) in chapters"
                  :key="ch.id"
                  class="relative"
                >
                  <!-- Chapter Row: Zig-zag on sm+, stacked clean on mobile -->
                  <div
                    class="relative z-10 flex flex-col sm:flex-row items-center gap-4 sm:gap-6 py-2"
                    :class="idx % 2 === 1 ? 'sm:flex-row-reverse' : ''"
                  >
                    <!-- Node Column (~40% width on sm+ so center aligns with 28% / 72% SVG curve) -->
                    <div class="sm:w-[44%] flex flex-col items-center justify-center relative shrink-0">
                      <!-- "Học tiếp!" Mascot Pill on active chapter -->
                      <div
                        v-if="getChapterStatus(ch) === 'active'"
                        class="mb-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#3B66A8] text-white font-serif-display text-xs font-bold shadow-sm animate-bounce"
                      >
                        <img src="/assets/chibi-peek.webp" alt="" class="w-5 h-5 rounded-full object-cover bg-white" />
                        <span>Học tiếp nè!</span>
                      </div>

                      <!-- Circular Tactile Node -->
                      <button
                        type="button"
                        @click="toggleChapterDetails(ch.id)"
                        class="path-node group relative w-20 h-20 sm:w-[88px] sm:h-[88px] rounded-full p-1.5 transition-transform duration-200 hover:scale-105 active:scale-95 cursor-pointer"
                        :class="`status-${getChapterStatus(ch)}`"
                        :aria-label="`Chương ${ch.chapter_number}: ${ch.title}`"
                      >
                        <div
                          class="w-full h-full rounded-full bg-gradient-to-br flex flex-col items-center justify-center shadow-inner relative"
                          :class="getNodePalette(idx).bg"
                        >
                          <span class="font-mono text-[10px] font-bold uppercase tracking-wider opacity-75" :style="{ color: getNodePalette(idx).iconColor }">
                            CH
                          </span>
                          <span class="font-serif-display text-2xl sm:text-[26px] font-extrabold leading-none" :style="{ color: getNodePalette(idx).iconColor }">
                            {{ String(ch.chapter_number).padStart(2, '0') }}
                          </span>
                        </div>

                        <!-- Completed Star Badge -->
                        <span
                          v-if="getChapterStatus(ch) === 'completed'"
                          class="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-[#4B745D] text-white border-2 border-white flex items-center justify-center shadow-sm"
                          title="Đã hoàn thành"
                        >
                          <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z" />
                          </svg>
                        </span>
                      </button>
                    </div>

                    <!-- Chapter Card Column -->
                    <article
                      class="w-full sm:w-[56%] bg-[#FAFBF7]/95 border rounded-2xl p-4 sm:p-5 transition-all"
                      :class="[
                        getChapterStatus(ch) === 'active'
                          ? 'border-[#3B66A8]/45 shadow-[0_12px_28px_-16px_rgba(59,102,168,0.35)] bg-white'
                          : getChapterStatus(ch) === 'completed'
                            ? 'border-[#4B745D]/35 bg-[#ECFDF5]/35'
                            : 'border-[rgba(30,36,43,0.12)] hover:border-[#3B66A8]/40 bg-white/85',
                      ]"
                    >
                      <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <span class="font-mono text-[11px] font-semibold text-[#3B66A8]">
                          CHƯƠNG {{ String(ch.chapter_number).padStart(2, '0') }}
                        </span>
                        <span
                          v-if="ch.progress && ch.progress.attempts_count > 0"
                          class="font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#166534] border border-[#4B745D]/25"
                        >
                          ★ Best: {{ ch.progress.best_score }}/{{ ch.progress.total_questions }}
                        </span>
                      </div>

                      <h3 class="font-serif-display text-lg sm:text-xl font-bold text-[#1E242B] leading-snug mb-1.5">
                        {{ ch.title }}
                      </h3>

                      <p
                        v-if="ch.summary && (expandedChapterId === ch.id || getChapterStatus(ch) === 'active')"
                        class="text-xs sm:text-[13px] text-[#5A6570] leading-relaxed mb-3"
                      >
                        {{ ch.summary }}
                      </p>

                      <p class="text-[11px] font-mono text-[#5A6570] mb-3.5">
                        {{ String(ch.questionCount).padStart(2, '0') }} CÂU QUIZ · {{ String(ch.flashcardCount).padStart(2, '0') }} FLASHCARDS
                      </p>

                      <div class="flex flex-wrap items-center gap-2">
                        <RouterLink
                          v-if="ch.flashcardCount > 0"
                          :to="`/flashcards/${ch.id}`"
                          class="h-9 px-4 rounded-full border border-[rgba(30,36,43,0.16)] bg-white text-[#1E242B] hover:border-[#3B66A8] text-xs sm:text-sm font-medium inline-flex items-center no-underline transition-colors"
                        >
                          Flashcard
                        </RouterLink>
                        <button
                          v-else
                          type="button"
                          disabled
                          class="h-9 px-4 rounded-full border border-[rgba(30,36,43,0.14)] text-[#5A6570] text-xs font-medium opacity-55 cursor-not-allowed"
                        >
                          Chưa có Flashcard
                        </button>

                        <RouterLink
                          v-if="ch.questionCount > 0"
                          :to="`/quiz/${ch.id}`"
                          class="h-9 px-5 rounded-full btn-pastel text-white text-xs sm:text-sm font-medium inline-flex items-center no-underline"
                        >
                          Làm Quiz →
                        </RouterLink>
                        <button
                          v-else
                          type="button"
                          disabled
                          class="h-9 px-5 rounded-full btn-pastel text-white text-xs font-medium opacity-55 cursor-not-allowed"
                        >
                          Chưa có Quiz
                        </button>
                      </div>
                    </article>
                  </div>

                  <!-- Winding S-curve Connector to Next Chapter -->
                  <div v-if="idx < chapters.length - 1" class="relative z-0 h-10 sm:h-16 w-full flex justify-center sm:block" aria-hidden="true">
                    <!-- Mobile straight dashed connector -->
                    <div
                      class="sm:hidden w-1.5 h-full rounded-full"
                      :style="{ backgroundColor: getConnectorColor(idx) }"
                    ></div>
                    <!-- Desktop/Tablet S-curve path connecting 22% <-> 78% -->
                    <svg class="hidden sm:block w-full h-full overflow-visible" viewBox="0 0 400 72" preserveAspectRatio="none">
                      <path
                        :d="idx % 2 === 0 ? 'M 88 0 C 88 42, 312 30, 312 72' : 'M 312 0 C 312 42, 88 30, 88 72'"
                        fill="none"
                        :stroke="getConnectorColor(idx)"
                        stroke-width="8"
                        stroke-linecap="round"
                      />
                      <path
                        :d="idx % 2 === 0 ? 'M 88 0 C 88 42, 312 30, 312 72' : 'M 312 0 C 312 42, 88 30, 88 72'"
                        fill="none"
                        stroke="#ffffff"
                        stroke-opacity="0.55"
                        stroke-width="2"
                        stroke-dasharray="6 8"
                        stroke-linecap="round"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </template>
    </main>

    <AppFooter />
  </div>
</template>

<style scoped>
.path-node {
  background: #ffffff;
  border: 3px solid #cbd5e1;
  box-shadow: 0 8px 0 #cbd5e1, 0 14px 24px -12px rgba(30, 36, 43, 0.25);
}
.path-node.status-completed {
  border-color: #4b745d;
  box-shadow: 0 8px 0 #4b745d, 0 14px 24px -10px rgba(75, 116, 93, 0.35);
}
.path-node.status-active {
  border-color: #3b66a8;
  box-shadow: 0 8px 0 #3b66a8, 0 0 0 8px rgba(96, 165, 250, 0.22);
}
.path-node:active {
  transform: translateY(4px) scale(0.97);
}
</style>
