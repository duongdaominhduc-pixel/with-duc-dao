<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppHeader from '../components/AppHeader.vue';
import AppFooter from '../components/AppFooter.vue';
import ParallaxSky from '../components/ParallaxSky.vue';
import BookShelf3D from '../components/domain/BookShelf3D.vue';
import BookPreviewSheet from '../components/domain/BookPreviewSheet.vue';
import {
  getLanguageBooksEnriched,
  getLanguagesWithStats,
  type DomainItem,
  type EnrichedBookItem,
} from '../services/catalogService';
import type { LanguageItem } from '../lib/languages';

const route = useRoute();
const router = useRouter();

const languages = ref<Array<LanguageItem & { bookCount: number }>>([]);
const currentLanguage = ref<LanguageItem | null>(null);
const books = ref<EnrichedBookItem[]>([]);
const loading = ref(true);
const loadError = ref('');
const activeIndex = ref(0);
const previewBook = ref<EnrichedBookItem | null>(null);
const previewOriginRect = ref<DOMRect | null>(null);

const shelfCollections = computed<DomainItem[]>(() =>
  languages.value.map((language) => ({
    id: language.id,
    slug: language.slug,
    title: language.title,
    description: language.description,
    accent_color: language.accent_color,
    order_index: language.order_index,
    bookCount: language.bookCount,
  }))
);

async function loadLanguage(slug: string) {
  loading.value = true;
  loadError.value = '';
  previewBook.value = null;
  previewOriginRect.value = null;
  activeIndex.value = 0;

  try {
    const result = await getLanguageBooksEnriched(slug);
    currentLanguage.value = result.language;
    books.value = result.books;
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : 'Không tải được tủ sách ngôn ngữ.';
  } finally {
    loading.value = false;
  }
}

function handleSelectLanguage(slug: string) {
  if (slug !== route.params.slug) {
    router.push(`/language/${slug}`);
  }
}

function handleOpenBook(payload: { book: EnrichedBookItem; coverRect: DOMRect | null }) {
  previewOriginRect.value = payload.coverRect;
  previewBook.value = payload.book;
}

function handleEnterBook(bookSlug: string) {
  previewBook.value = null;
  router.push(`/book/${bookSlug}`);
}

onMounted(async () => {
  try {
    languages.value = await getLanguagesWithStats();
    await loadLanguage(String(route.params.slug || 'english'));
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : 'Không tải được tủ sách ngôn ngữ.';
    loading.value = false;
  }
});

watch(
  () => route.params.slug,
  (newSlug) => {
    if (newSlug) loadLanguage(String(newSlug));
  }
);
</script>

<template>
  <div class="min-h-[100dvh] flex flex-col">
    <ParallaxSky variant="subpage" />
    <AppHeader />

    <main class="relative z-10 flex-1 flex flex-col items-center py-6 md:py-10">
      <div class="w-full max-w-5xl px-4 mb-5 flex flex-col items-center text-center">
        <nav aria-label="Breadcrumb" class="flex items-center gap-2 text-xs font-mono text-[#5A6570] mb-3">
          <RouterLink to="/" class="hover:text-[#1E242B] no-underline text-[#5A6570]">TRANG CHỦ</RouterLink>
          <span>/</span>
          <RouterLink to="/#languages" class="hover:text-[#1E242B] no-underline text-[#5A6570]">NGÔN NGỮ</RouterLink>
          <span>/</span>
          <span class="text-[#3B66A8]">{{ (currentLanguage?.title || String(route.params.slug)).toUpperCase() }}</span>
        </nav>

        <p class="font-mono text-xs tracking-[0.18em] text-[#5A6570] mb-2">
          {{ currentLanguage?.flag }} LANGUAGE BOOKSHELF
        </p>
        <h1 class="font-serif-display font-bold text-[#1E242B] mb-1.5" style="font-size: clamp(1.75rem, 3.4vw, 2.8rem);">
          {{ currentLanguage?.title || 'Ngôn ngữ không tồn tại' }}
        </h1>
        <p v-if="currentLanguage" class="text-sm md:text-base text-[#5A6570] max-w-2xl">
          {{ currentLanguage.description }}
        </p>
      </div>

      <div v-if="loadError" role="alert" class="w-full max-w-5xl px-4 py-12 text-center text-sm text-[#B91C1C]">
        {{ loadError }}
      </div>

      <div v-else-if="loading" class="w-full max-w-5xl px-4 py-16 text-center font-mono text-sm text-[#5A6570]">
        Đang sắp xếp kệ sách...
      </div>

      <div v-else-if="!currentLanguage" class="w-full max-w-xl px-4 py-12 text-center">
        <p class="text-[#5A6570] mb-5">Mục ngôn ngữ này không có trong thư viện.</p>
        <RouterLink to="/#languages" class="text-[#3B66A8] no-underline font-medium">← Về chọn ngôn ngữ</RouterLink>
      </div>

      <div v-else-if="books.length === 0" class="w-full max-w-5xl px-4 flex flex-col items-center">
        <div
          role="tablist"
          aria-label="Chuyển nhanh ngôn ngữ"
          class="flex flex-wrap justify-center gap-2 mb-8"
        >
          <button
            v-for="language in languages"
            :key="language.id"
            type="button"
            role="tab"
            :aria-selected="language.slug === String(route.params.slug)"
            @click="handleSelectLanguage(language.slug)"
            :class="language.slug === String(route.params.slug)
              ? 'btn-pastel text-white shadow-sm'
              : 'border border-[rgba(30,36,43,0.14)] bg-white text-[#1E242B] hover:border-[#3B66A8]'"
            class="h-9 px-3.5 rounded-full text-xs md:text-sm font-medium transition-all cursor-pointer"
          >
            {{ language.flag }} {{ language.title }}
          </button>
        </div>

        <div class="w-full max-w-xl bg-white/90 border border-dashed border-[rgba(30,36,43,0.2)] rounded-2xl p-10 text-center text-[#5A6570]">
          <p class="text-4xl mb-4" aria-hidden="true">{{ currentLanguage.flag }}</p>
          <p class="mb-4">
            Kệ sách <strong>{{ currentLanguage.title }}</strong> đang được biên soạn. Sách mới sẽ xuất hiện tại đây!
          </p>
          <RouterLink
            to="/#languages"
            class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#3B66A8] text-white text-sm font-medium no-underline hover:opacity-90 transition"
          >
            ← Về chọn ngôn ngữ
          </RouterLink>
        </div>
      </div>

      <BookShelf3D
        v-else
        :domains="shelfCollections"
        :current-domain-slug="String(route.params.slug)"
        :current-domain-accent="currentLanguage.accent_color"
        collection-label="ngôn ngữ"
        :books="books"
        v-model:active-index="activeIndex"
        @select-domain="handleSelectLanguage"
        @open-book="handleOpenBook"
      />
    </main>

    <BookPreviewSheet
      :book="previewBook"
      :domain-name="currentLanguage?.title || ''"
      :origin-rect="previewOriginRect"
      @close="previewBook = null"
      @enter-book="handleEnterBook"
    />

    <AppFooter />
  </div>
</template>
