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

const completedCount = computed(() => chapters.value.filter((c) => (c.progress?.attempts_count || 0) > 0).length);
const completionPercent = computed(() =>
  chapters.value.length > 0 ? Math.round((completedCount.value / chapters.value.length) * 100) : 0
);

onMounted(async () => {
  const session = await getSession();
  const res = await getBookWithChapters(String(route.params.slug || ''), session?.user?.id || null);
  if (res) {
    book.value = res.book;
    chapters.value = res.chapters;
  }
  loading.value = false;
});
</script>

<template>
  <div class="min-h-[100dvh] flex flex-col">
    <ParallaxSky variant="subpage" />
    <AppHeader />

    <main class="relative z-10 flex-1 fluid-wrap py-10 md:py-14">
      <div v-if="loading" class="py-12 text-center font-mono text-sm text-[#5A6570]">Đang tải mục lục sách...</div>

      <div v-else-if="!book" class="bg-white/90 border border-dashed border-[rgba(30,36,43,0.2)] rounded-2xl p-10 text-center text-[#5A6570]">
        Không tìm thấy cuốn sách này. <RouterLink to="/" class="underline text-[#3B66A8]">Quay lại trang chủ</RouterLink>.
      </div>

      <template v-else>
        <nav aria-label="Breadcrumb" class="flex flex-wrap items-center gap-2 text-xs font-mono text-[#5A6570] mb-8">
          <RouterLink to="/" class="hover:text-[#1E242B] no-underline text-[#5A6570]">TRANG CHỦ</RouterLink>
          <span>/</span>
          <RouterLink v-if="book.domain" :to="`/domain/${book.domain.slug}`" class="hover:text-[#1E242B] no-underline text-[#5A6570]">
            {{ book.domain.title.toUpperCase() }}
          </RouterLink>
          <span>/</span>
          <span class="text-[#3B66A8]">{{ book.title.toUpperCase() }}</span>
        </nav>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <aside class="lg:col-span-4 bg-white border border-[rgba(30,36,43,0.12)] rounded-2xl p-5 shadow-[0_18px_40px_-26px_rgba(30,36,43,0.2)]">
            <img :src="resolveBookCover(book.slug)" :alt="book.title" class="w-full aspect-[4/3] object-cover rounded-xl mb-5" />
            <h1 class="font-serif-display text-3xl font-semibold mb-1">{{ book.title }}</h1>
            <p class="text-xs font-mono text-[#5A6570] mb-4">{{ book.author }}</p>
            <p class="text-sm text-[#5A6570] mb-6">{{ book.description }}</p>

            <div class="mb-4">
              <div class="flex justify-between text-xs font-mono text-[#5A6570] mb-2">
                <span>TIẾN ĐỘ SÁCH</span>
                <span>{{ completedCount }} / {{ chapters.length }} CHƯƠNG ({{ completionPercent }}%)</span>
              </div>
              <div class="w-full h-2 bg-[#EEF3F8] rounded-full overflow-hidden">
                <div class="h-full bg-gradient-to-r from-[#60A5FA] via-[#3B66A8] to-[#4B745D] rounded-full transition-all" :style="{ width: `${completionPercent}%` }"></div>
              </div>
            </div>
          </aside>

          <section aria-labelledby="chapters-title" class="lg:col-span-8 space-y-4">
            <div class="flex items-baseline justify-between pb-3 border-b border-[rgba(30,36,43,0.12)]">
              <h2 id="chapters-title" class="font-serif-display text-3xl font-semibold">Mục lục Chương</h2>
              <span class="font-mono text-xs text-[#5A6570]">{{ String(chapters.length).padStart(2, '0') }} CHƯƠNG</span>
            </div>

            <div v-if="chapters.length === 0" class="bg-white/90 border border-dashed border-[rgba(30,36,43,0.2)] rounded-2xl p-10 text-center text-[#5A6570]">
              Đang cập nhật chương &amp; câu hỏi từ repo cho cuốn sách này.
            </div>

            <article
              v-for="ch in chapters"
              :key="ch.id"
              class="bg-white border border-[rgba(30,36,43,0.12)] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 hover:-translate-y-0.5 hover:border-[#3B66A8] transition-all"
            >
              <div>
                <div class="flex flex-wrap items-center gap-2.5 mb-2">
                  <span class="font-mono text-xs text-[#3B66A8] font-medium">CHƯƠNG {{ String(ch.chapter_number).padStart(2, '0') }}</span>
                  <span v-if="ch.progress && ch.progress.attempts_count > 0" class="font-mono text-xs px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#4B745D]">
                    Best: {{ ch.progress.best_score }}/{{ ch.progress.total_questions }}
                  </span>
                </div>
                <h3 class="font-serif-display text-2xl font-semibold mb-1">{{ ch.title }}</h3>
                <p class="text-xs font-mono text-[#5A6570]">
                  {{ String(ch.questionCount).padStart(2, '0') }} CÂU HỎI QUIZ · {{ String(ch.flashcardCount).padStart(2, '0') }} FLASHCARDS
                </p>
              </div>
              <div class="flex flex-wrap items-center gap-2.5 shrink-0">
                <RouterLink
                  v-if="ch.flashcardCount > 0"
                  :to="`/flashcards/${ch.id}`"
                  class="h-11 px-5 rounded-full border border-[rgba(30,36,43,0.16)] text-[#1E242B] hover:border-[#3B66A8] text-sm font-medium inline-flex items-center no-underline transition-colors"
                >
                  Flashcard
                </RouterLink>
                <button
                  v-else
                  type="button"
                  disabled
                  class="h-11 px-5 rounded-full border border-[rgba(30,36,43,0.16)] text-[#5A6570] text-sm font-medium opacity-60 cursor-not-allowed"
                >
                  Chưa có Flashcard
                </button>

                <RouterLink
                  v-if="ch.questionCount > 0"
                  :to="`/quiz/${ch.id}`"
                  class="h-11 px-6 rounded-full btn-pastel text-white text-sm font-medium inline-flex items-center no-underline"
                >
                  Làm Quiz →
                </RouterLink>
                <button
                  v-else
                  type="button"
                  disabled
                  class="h-11 px-6 rounded-full btn-pastel text-white text-sm font-medium opacity-60 cursor-not-allowed"
                >
                  Chưa có Quiz
                </button>
              </div>
            </article>
          </section>
        </div>
      </template>
    </main>

    <AppFooter />
  </div>
</template>
