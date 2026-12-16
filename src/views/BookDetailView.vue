<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue';
import { useRoute } from 'vue-router';
import AppHeader from '../components/AppHeader.vue';
import AppFooter from '../components/AppFooter.vue';
import ParallaxSky from '../components/ParallaxSky.vue';
import { getSession, getMyProfile, profileState } from '../services/authService';
import { getBookWithChapters, resolveBookCover, type BookItem, type ChapterItem } from '../services/catalogService';
import { useSkinStore } from '../stores/skinStore';
import { LANGUAGES } from '../lib/languages';
import type { RetentionSummary } from '../types/retention';
import {
  getBookLeaderboard,
  formatRelativeStudyDate,
  type BookLeaderboardEntry,
} from '../services/socialService';
import { getRetentionSummary } from '../services/retentionService';
import { publicAssetUrl } from '../lib/publicAsset';

interface RoadSegment {
  d: string;
  color: string;
}

const route = useRoute();
const { getPoseSrc, handlePoseError } = useSkinStore();
const book = ref<BookItem | null>(null);
const bookLanguage = computed(() => LANGUAGES.find((language) => language.slug === book.value?.language_slug));
const chapters = ref<ChapterItem[]>([]);
const loading = ref(true);
const expandedChapterId = ref<string | null>(null);
const sidebarTab = ref<'info' | 'leaderboard'>('info');
const leaderboardEntries = ref<BookLeaderboardEntry[]>([]);
const leaderboardLoading = ref(false);
const leaderboardLoaded = ref(false);
const pathContainerRef = ref<HTMLElement | null>(null);
const roadSize = ref({ w: 0, h: 0 });
const roadSegments = ref<RoadSegment[]>([]);
const retentionSummary = ref<RetentionSummary | null>(null);
let resizeObserver: ResizeObserver | null = null;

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

const bookReviewStats = computed(() => {
  if (!book.value || !retentionSummary.value) return null;
  return retentionSummary.value.byBook[book.value.slug] || null;
});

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
  nextTick(measureRoad);
}

async function loadBookLeaderboard(force = false) {
  if (leaderboardLoading.value) return;
  if (leaderboardLoaded.value && !force) return;
  leaderboardLoading.value = true;
  leaderboardEntries.value = await getBookLeaderboard(chapters.value.map((c) => c.id));
  leaderboardLoading.value = false;
  leaderboardLoaded.value = true;
}

function switchSidebarTab(tab: 'info' | 'leaderboard') {
  sidebarTab.value = tab;
  if (tab === 'leaderboard') {
    loadBookLeaderboard(false);
  }
}

function buildRoundedSegment(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  turnY: number,
  gapHeight: number
): string {
  const dx = x2 - x1;
  if (Math.abs(dx) < 2) {
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }
  const dir = dx >= 0 ? 1 : -1;
  const maxTurnRadius = Math.max(6, gapHeight / 2 - 2);
  const r = Math.min(24, Math.abs(dx) / 2, maxTurnRadius);
  return [
    `M ${x1.toFixed(1)} ${y1.toFixed(1)}`,
    `L ${x1.toFixed(1)} ${(turnY - r).toFixed(1)}`,
    `Q ${x1.toFixed(1)} ${turnY.toFixed(1)}, ${(x1 + dir * r).toFixed(1)} ${turnY.toFixed(1)}`,
    `L ${(x2 - dir * r).toFixed(1)} ${turnY.toFixed(1)}`,
    `Q ${x2.toFixed(1)} ${turnY.toFixed(1)}, ${x2.toFixed(1)} ${(turnY + r).toFixed(1)}`,
    `L ${x2.toFixed(1)} ${y2.toFixed(1)}`,
  ].join(' ');
}

function measureRoad() {
  const container = pathContainerRef.value;
  if (!container) return;
  const rows = Array.from(container.querySelectorAll<HTMLElement>('.chapter-path-row'));
  const nodes = Array.from(container.querySelectorAll<HTMLElement>('.path-node'));
  if (nodes.length < 2 || rows.length < 2) {
    roadSegments.value = [];
    return;
  }
  const cRect = container.getBoundingClientRect();
  roadSize.value = { w: Math.round(cRect.width), h: Math.round(cRect.height) };

  const centers = nodes.map((el) => {
    const r = el.getBoundingClientRect();
    return {
      x: r.left - cRect.left + r.width / 2,
      y: r.top - cRect.top + r.height / 2,
    };
  });

  const rowBounds = rows.map((el) => {
    const r = el.getBoundingClientRect();
    return {
      top: r.top - cRect.top,
      bottom: r.bottom - cRect.top,
    };
  });

  const segs: RoadSegment[] = [];
  for (let i = 0; i < centers.length - 1; i++) {
    const rowBottom = rowBounds[i].bottom;
    const nextRowTop = rowBounds[i + 1].top;
    const gapHeight = Math.max(16, nextRowTop - rowBottom);
    const turnY = (rowBottom + nextRowTop) / 2;
    segs.push({
      d: buildRoundedSegment(
        centers[i].x,
        centers[i].y,
        centers[i + 1].x,
        centers[i + 1].y,
        turnY,
        gapHeight
      ),
      color: getConnectorColor(i),
    });
  }
  roadSegments.value = segs;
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

watch(expandedChapterId, () => {
  nextTick(measureRoad);
});

onMounted(async () => {
  const session = await getSession();
  if (session?.user && !profileState.value) {
    await getMyProfile(session.user.id);
  }
  retentionSummary.value = await getRetentionSummary();
  const res = await getBookWithChapters(String(route.params.slug || ''), session?.user?.id || null);
  if (res) {
    book.value = res.book;
    chapters.value = res.chapters;
    expandedChapterId.value = activeChapterId.value;
  }
  loading.value = false;
  await nextTick();
  measureRoad();
  if (pathContainerRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => measureRoad());
    resizeObserver.observe(pathContainerRef.value);
  }
});

onUnmounted(() => {
  resizeObserver?.disconnect();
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
          <RouterLink v-if="route.path.startsWith('/uel/')" to="/" class="hover:text-[#1E242B] no-underline text-[#5A6570]">
            HỌC PHẦN UEL
          </RouterLink>
          <RouterLink v-else-if="bookLanguage" :to="`/language/${bookLanguage.slug}`" class="hover:text-[#1E242B] no-underline text-[#5A6570]">
            {{ bookLanguage.title.toUpperCase() }}
          </RouterLink>
          <RouterLink v-else-if="book.domain" :to="`/domain/${book.domain.slug}`" class="hover:text-[#1E242B] no-underline text-[#5A6570]">
            {{ book.domain.title.toUpperCase() }}
          </RouterLink>
          <span>/</span>
          <span class="text-[#3B66A8]">{{ book.title.toUpperCase() }}</span>
        </nav>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <!-- Book Summary / Leaderboard Sidebar -->
          <aside class="lg:col-span-4 lg:sticky lg:top-24 bg-white/95 border border-[rgba(59,102,168,0.14)] rounded-3xl p-5 shadow-[0_18px_40px_-26px_rgba(30,36,43,0.2)]">
            <!-- Segmented Toggle -->
            <div class="grid grid-cols-2 p-1 bg-[#EEF3F8]/80 border border-[rgba(59,102,168,0.12)] rounded-2xl mb-5" role="tablist" aria-label="Chế độ xem thông tin sách">
              <button
                type="button"
                role="tab"
                :aria-selected="sidebarTab === 'info'"
                @click="switchSidebarTab('info')"
                class="h-9 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                :class="sidebarTab === 'info' ? 'bg-white text-[#1E242B] shadow-xs' : 'text-[#5A6570] hover:text-[#1E242B]'"
              >
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                </svg>
                <span>Thông tin</span>
              </button>
              <button
                type="button"
                role="tab"
                :aria-selected="sidebarTab === 'leaderboard'"
                @click="switchSidebarTab('leaderboard')"
                class="h-9 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                :class="sidebarTab === 'leaderboard' ? 'bg-white text-[#3B66A8] shadow-xs' : 'text-[#5A6570] hover:text-[#3B66A8]'"
              >
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                  <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                  <path d="M4 22h16" />
                  <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
                  <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
                  <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
                </svg>
                <span>Xếp hạng</span>
              </button>
            </div>

            <!-- Tab 1: Book Info -->
            <div v-if="sidebarTab === 'info'">
              <img :src="resolveBookCover(book.slug, book.cover)" :alt="book.title" class="w-full aspect-[4/3] object-cover rounded-2xl mb-4" />
              <span class="inline-block font-mono text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#EEF3F8] text-[#3B66A8] border border-[#3B66A8]/20 mb-2">
                Tài liệu ôn tập độc lập
              </span>
              <h1 class="font-serif-display text-3xl font-bold mb-1 text-[#1E242B]">{{ book.title }}</h1>
              <p class="text-xs font-mono text-[#5A6570] mb-2.5">{{ book.author }}</p>
              <p class="text-sm text-[#5A6570] leading-relaxed mb-5">
                Bộ Quiz &amp; Flashcard biên soạn độc lập theo khung kiến thức sách của {{ book.author || 'tác giả gốc' }}.
              </p>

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

              <a
                v-if="book.official_url"
                :href="book.official_url"
                target="_blank"
                rel="noopener noreferrer"
                class="mt-4 w-full h-9 px-3.5 rounded-xl border border-dashed border-[#3B66A8]/35 bg-[#FAFBF7] hover:border-[#3B66A8] hover:bg-[#EEF3F8]/50 text-xs font-medium text-[#3B66A8] inline-flex items-center justify-center gap-1.5 no-underline transition-colors"
              >
                <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                  <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                </svg>
                <span>Xem sách gốc tại NXB ↗</span>
              </a>
            </div>

            <!-- Tab 2: Friends Leaderboard -->
            <div v-else class="space-y-4">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <h2 class="font-serif-display text-2xl font-bold text-[#1E242B] leading-tight">
                    Học cùng bạn bè
                  </h2>
                  <p class="text-xs text-[#5A6570] mt-0.5">{{ book.title }}</p>
                </div>
                <button
                  type="button"
                  :disabled="leaderboardLoading"
                  @click="loadBookLeaderboard(true)"
                  class="h-8 px-2.5 rounded-xl border border-[rgba(30,36,43,0.14)] text-[11px] font-mono text-[#5A6570] hover:border-[#3B66A8] hover:text-[#3B66A8] cursor-pointer disabled:opacity-50"
                  title="Làm mới bảng xếp hạng"
                >
                  ↻
                </button>
              </div>

              <div v-if="leaderboardLoading" class="py-10 text-center font-mono text-xs text-[#5A6570]">
                Đang tải bảng xếp hạng...
              </div>

              <div
                v-else-if="leaderboardEntries.length === 0"
                class="rounded-2xl bg-[#FAFBF7] border border-dashed border-[rgba(30,36,43,0.18)] p-6 text-center text-xs text-[#5A6570]"
              >
                Chưa có ai hoàn thành chương nào trong sách này — hãy là người đầu tiên!
              </div>

              <div v-else class="divide-y divide-[rgba(30,36,43,0.08)]">
                <div
                  v-for="(entry, idx) in leaderboardEntries"
                  :key="`${entry.display_name}-${idx}`"
                  class="py-3 flex items-center justify-between gap-2.5"
                >
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span
                      class="w-6 h-6 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0"
                      :class="
                        idx === 0
                          ? 'bg-[#FEF3C7] text-[#B45309]'
                          : idx === 1
                            ? 'bg-[#E2E8F0] text-[#334155]'
                            : idx === 2
                              ? 'bg-[#FFEDD5] text-[#C2410C]'
                              : 'bg-[#F8FAFC] text-[#5A6570]'
                      "
                    >
                      {{ idx + 1 }}
                    </span>
                    <span
                      class="w-8 h-8 rounded-full text-white shadow-xs font-mono text-xs font-semibold flex items-center justify-center shrink-0"
                      :style="{ backgroundColor: entry.avatar_color }"
                    >
                      {{ entry.initial }}
                    </span>
                    <div class="min-w-0">
                      <p class="font-medium text-sm text-[#1E242B] truncate">{{ entry.display_name }}</p>
                      <p class="text-[11px] font-mono text-[#5A6570] truncate">
                        {{ entry.chapters_completed }}/{{ chapters.length }} ch · {{ formatRelativeStudyDate(entry.last_studied_at) }}
                      </p>
                    </div>
                  </div>
                  <div class="text-right shrink-0">
                    <div class="font-mono text-xs font-bold text-[#1E242B]">
                      {{ entry.total_best_score }}/{{ entry.total_questions }}
                    </div>
                    <div
                      class="font-mono text-[10px] font-semibold"
                      :class="entry.percent >= 80 ? 'text-[#4B745D]' : 'text-[#5A6570]'"
                    >
                      {{ entry.percent }}%
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </aside>

          <!-- Cute Winding Learning Path -->
          <section aria-labelledby="chapters-title" class="lg:col-span-8">
            <!-- Per-Book Review Banner: ôn tập riêng cuốn này (nằm trong cột phải, phía trên lộ trình) -->
            <div
              v-if="bookReviewStats && bookReviewStats.wrongQuizCount + bookReviewStats.reviewFlashcardCount > 0"
              class="-mt-4 -mb-2 rounded-3xl bg-gradient-to-br from-[#FFFBEB] via-white to-[#EEF3F8] border border-[#F59E0B]/30 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <p class="font-serif-display text-lg sm:text-xl font-bold text-[#1E242B]">
                Riêng cuốn này còn {{ bookReviewStats.wrongQuizCount }} câu Quiz sai · {{ bookReviewStats.reviewFlashcardCount }} Flashcard cần ôn lại
              </p>
              <RouterLink
                :to="`/review?book=${book.slug}`"
                class="btn-pastel px-5 py-3 rounded-xl text-white text-sm font-semibold no-underline shrink-0 self-start sm:self-center"
              >
                Ôn riêng cuốn này →
              </RouterLink>
            </div>
            <div
              v-else-if="bookReviewStats && bookReviewStats.studiedChapters > 0"
              class="-mt-4 -mb-2 rounded-3xl bg-white/90 backdrop-blur-md border border-[#4B745D]/25 p-5 sm:p-6 shadow-sm"
            >
              <p class="font-serif-display text-lg sm:text-xl font-bold text-[#4B745D]">
                Bạn đã dọn sạch toàn bộ câu sai của cuốn này ✓
              </p>
            </div>

            <div class="bg-white/90 backdrop-blur-sm border border-[rgba(59,102,168,0.14)] rounded-3xl p-5 sm:p-8 shadow-[0_20px_50px_-30px_rgba(59,102,168,0.22)] relative overflow-hidden">
              <!-- Subtle decorative clouds -->
              <img :src="publicAssetUrl('assets/withducdao-clouds-pack/03-sky-accents/washi-star-cluster.webp')" alt="" class="pointer-events-none select-none hidden sm:block absolute top-5 right-6 w-16 opacity-65" aria-hidden="true" />
              <img :src="publicAssetUrl('assets/withducdao-clouds-pack/03-sky-accents/tiny-cloud-heart.webp')" alt="" class="pointer-events-none select-none hidden sm:block absolute bottom-6 left-6 w-14 opacity-60" aria-hidden="true" />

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
              <div v-else ref="pathContainerRef" class="relative py-6 space-y-14 sm:space-y-16">
                <!-- Exact 1:1 Pixel SVG Road Layer (behind nodes, never squished) -->
                <svg
                  v-if="roadSegments.length > 0 && roadSize.w > 0"
                  class="absolute inset-0 w-full h-full pointer-events-none z-0 overflow-visible"
                  :viewBox="`0 0 ${roadSize.w} ${roadSize.h}`"
                  aria-hidden="true"
                >
                  <g v-for="(seg, sIdx) in roadSegments" :key="sIdx">
                    <!-- Soft outer border -->
                    <path
                      :d="seg.d"
                      fill="none"
                      stroke="#ffffff"
                      stroke-width="18"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                    <!-- Main road color -->
                    <path
                      :d="seg.d"
                      fill="none"
                      :stroke="seg.color"
                      stroke-width="12"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                    <!-- Subtle dashed lane -->
                    <path
                      :d="seg.d"
                      fill="none"
                      stroke="#ffffff"
                      stroke-opacity="0.65"
                      stroke-width="2"
                      stroke-dasharray="6 9"
                      stroke-linecap="round"
                    />
                  </g>
                </svg>

                <div
                  v-for="(ch, idx) in chapters"
                  :key="ch.id"
                  class="chapter-path-row relative z-10"
                >
                  <!-- Chapter Row: Zig-zag on sm+, stacked clean on mobile -->
                  <div
                    class="flex flex-col sm:flex-row items-center gap-4 sm:gap-6"
                    :class="idx % 2 === 1 ? 'sm:flex-row-reverse' : ''"
                  >
                    <!-- Node Column -->
                    <div class="sm:w-[44%] flex flex-col items-center justify-center relative shrink-0">
                      <!-- "Học tiếp!" Mascot Pill floating above active node (doesn't shift road center) -->
                      <div
                        v-if="getChapterStatus(ch) === 'active'"
                        class="absolute -top-9 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#3B66A8] text-white font-serif-display text-xs font-bold shadow-md animate-bounce"
                      >
                        <img :src="getPoseSrc('peek')" alt="" class="w-5 h-5 rounded-full object-cover bg-white" @error="handlePoseError($event, 'peek')" />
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
                        {{ String(ch.questionCount).padStart(2, '0') }} CÂU QUIZ · {{ String(ch.flashcardCount).padStart(2, '0') }} FLASHCARDS<span v-if="ch.readingCount"> · {{ String(ch.readingCount).padStart(2, '0') }} CÂU READING</span><span v-if="ch.writing"> · VIẾT BÀI</span>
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

                        <RouterLink
                          v-if="ch.readingCount && ch.readingCount > 0"
                          :to="`/reading/${ch.id}`"
                          class="h-9 px-4 rounded-full border border-[#4B745D]/35 bg-[#ECFDF5] text-[#356047] hover:border-[#4B745D] text-xs sm:text-sm font-medium inline-flex items-center no-underline transition-colors"
                        >
                          Reading Lab
                        </RouterLink>

                        <RouterLink
                          v-if="ch.writing"
                          :to="`/writing/${ch.id}`"
                          class="h-9 px-4 rounded-full border border-[#8B5CF6]/35 bg-[#F5F3FF] text-[#5B21B6] hover:border-[#8B5CF6] text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 no-underline transition-colors"
                        >
                          <span class="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-white/80 border border-[#8B5CF6]/30">✎</span>
                          Writing Lab
                        </RouterLink>
                      </div>
                    </article>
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
