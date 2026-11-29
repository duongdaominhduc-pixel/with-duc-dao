<script setup lang="ts">
import { ref, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppHeader from '../components/AppHeader.vue';
import AppFooter from '../components/AppFooter.vue';
import ParallaxSky from '../components/ParallaxSky.vue';
import BookShelf3D from '../components/domain/BookShelf3D.vue';
import BookPreviewSheet from '../components/domain/BookPreviewSheet.vue';
import {
  getDomainsWithStats,
  getDomainBooksEnriched,
  type DomainItem,
  type EnrichedBookItem,
} from '../services/catalogService';

const route = useRoute();
const router = useRouter();

const allDomains = ref<DomainItem[]>([]);
const currentDomain = ref<Omit<DomainItem, 'bookCount'> | null>(null);
const books = ref<EnrichedBookItem[]>([]);
const loading = ref(true);

const activeIndex = ref(0);
const previewBook = ref<EnrichedBookItem | null>(null);
const previewOriginRect = ref<DOMRect | null>(null);

async function loadDomain(slug: string) {
  loading.value = true;
  previewBook.value = null;
  previewOriginRect.value = null;
  activeIndex.value = 0;

  const res = await getDomainBooksEnriched(slug);
  currentDomain.value = res.domain;
  books.value = res.books;
  loading.value = false;
}

function handleSelectDomain(slug: string) {
  if (slug !== route.params.slug) {
    router.push(`/domain/${slug}`);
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
  allDomains.value = await getDomainsWithStats();
  await loadDomain(String(route.params.slug || 'sql'));
});

watch(
  () => route.params.slug,
  (newSlug) => {
    if (newSlug) loadDomain(String(newSlug));
  }
);
</script>

<template>
  <div class="min-h-[100dvh] flex flex-col">
    <ParallaxSky variant="subpage" />
    <AppHeader />

    <main class="relative z-10 flex-1 flex flex-col items-center py-6 md:py-10">
      <!-- Breadcrumb & Compact Domain Header -->
      <div class="w-full max-w-5xl px-4 mb-5 flex flex-col items-center text-center">
        <nav aria-label="Breadcrumb" class="flex items-center gap-2 text-xs font-mono text-[#5A6570] mb-3">
          <RouterLink to="/" class="hover:text-[#1E242B] no-underline text-[#5A6570]">TRANG CHỦ</RouterLink>
          <span>/</span>
          <span class="text-[#3B66A8]">{{ (currentDomain?.title || String(route.params.slug)).toUpperCase() }}</span>
        </nav>

        <h1 class="font-serif-display font-bold text-[#1E242B] mb-1.5" style="font-size: clamp(1.75rem, 3.4vw, 2.8rem);">
          {{ currentDomain?.title || 'Đang tải...' }}
        </h1>
        <p v-if="currentDomain?.description" class="text-sm md:text-base text-[#5A6570] max-w-2xl">
          {{ currentDomain.description }}
        </p>
      </div>

      <!-- Loading -->
      <div v-if="loading" class="w-full max-w-5xl px-4 py-16 text-center font-mono text-sm text-[#5A6570]">
        Đang sắp xếp kệ sách...
      </div>

      <!-- Empty State (still shows Domain Switcher) -->
      <div v-else-if="books.length === 0" class="w-full max-w-5xl px-4 flex flex-col items-center">
        <div
          role="tablist"
          aria-label="Chuyển nhanh lĩnh vực"
          class="flex flex-wrap justify-center gap-2 mb-8"
        >
          <button
            v-for="d in allDomains"
            :key="d.id"
            type="button"
            role="tab"
            :aria-selected="d.slug === String(route.params.slug)"
            @click="handleSelectDomain(d.slug)"
            :class="d.slug === String(route.params.slug)
              ? 'btn-pastel text-white shadow-sm'
              : 'border border-[rgba(30,36,43,0.14)] bg-white text-[#1E242B] hover:border-[#3B66A8]'"
            class="h-9 px-3.5 rounded-full text-xs md:text-sm font-medium transition-all cursor-pointer"
          >
            {{ d.title }}
          </button>
        </div>

        <div class="w-full max-w-xl bg-white/90 border border-dashed border-[rgba(30,36,43,0.2)] rounded-2xl p-10 text-center text-[#5A6570]">
          <p class="mb-4">
            Thư mục <strong>{{ currentDomain?.title || String(route.params.slug) }}</strong> hiện chưa có sách. Đang trong quá trình biên soạn!
          </p>
          <RouterLink
            to="/"
            class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#3B66A8] text-white text-sm font-medium no-underline hover:opacity-90 transition"
          >
            ← Về trang chủ
          </RouterLink>
        </div>
      </div>

      <!-- 3D Bookshelf Hero -->
      <BookShelf3D
        v-else
        :domains="allDomains"
        :current-domain-slug="String(route.params.slug)"
        :current-domain-accent="currentDomain?.accent_color"
        :books="books"
        v-model:active-index="activeIndex"
        @select-domain="handleSelectDomain"
        @open-book="handleOpenBook"
      />
    </main>

    <BookPreviewSheet
      :book="previewBook"
      :domain-name="currentDomain?.title || ''"
      :origin-rect="previewOriginRect"
      @close="previewBook = null"
      @enter-book="handleEnterBook"
    />

    <AppFooter />
  </div>
</template>
