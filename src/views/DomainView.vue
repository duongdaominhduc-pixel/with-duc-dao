<script setup lang="ts">
import { ref, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppHeader from '../components/AppHeader.vue';
import AppFooter from '../components/AppFooter.vue';
import ParallaxSky from '../components/ParallaxSky.vue';
import { getDomainsWithStats, getBooksByDomain, resolveBookCover, type DomainItem, type BookItem } from '../services/catalogService';

const route = useRoute();
const router = useRouter();
const allDomains = ref<DomainItem[]>([]);
const currentDomain = ref<Omit<DomainItem, 'bookCount'> | null>(null);
const books = ref<BookItem[]>([]);
const loading = ref(true);

async function loadDomain(slug: string) {
  loading.value = true;
  const res = await getBooksByDomain(slug);
  currentDomain.value = res.domain;
  books.value = res.books;
  loading.value = false;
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

    <main class="relative z-10 flex-1 fluid-wrap py-10 md:py-14">
      <nav aria-label="Breadcrumb" class="flex items-center gap-2 text-xs font-mono text-[#5A6570] mb-6">
        <RouterLink to="/" class="hover:text-[#1E242B] no-underline text-[#5A6570]">TRANG CHỦ</RouterLink>
        <span>/</span>
        <span class="text-[#3B66A8]">{{ (currentDomain?.title || String(route.params.slug)).toUpperCase() }}</span>
      </nav>

      <div class="flex flex-wrap items-center gap-2 mb-8" role="tablist" aria-label="Chuyển nhanh lĩnh vực">
        <button
          v-for="d in allDomains"
          :key="d.id"
          type="button"
          @click="router.push(`/domain/${d.slug}`)"
          :class="d.slug === route.params.slug
            ? 'btn-pastel text-white shadow-sm'
            : 'border border-[rgba(30,36,43,0.14)] bg-white text-[#1E242B] hover:border-[#3B66A8]'"
          class="h-10 px-4 rounded-full text-sm font-medium transition-all cursor-pointer"
        >
          {{ d.title }}
        </button>
      </div>

      <div class="pb-8 border-b border-[rgba(30,36,43,0.1)] mb-10">
        <h1 class="font-serif-display font-semibold mb-2" style="font-size: clamp(2rem, 4vw, 3.4rem);">
          {{ currentDomain?.title || 'Đang tải...' }}
        </h1>
        <p class="text-base md:text-lg text-[#5A6570] max-w-2xl">{{ currentDomain?.description }}</p>
      </div>

      <div v-if="loading" class="py-12 text-center font-mono text-sm text-[#5A6570]">Đang tải danh sách sách...</div>

      <div v-else-if="books.length === 0" class="bg-white/90 border border-dashed border-[rgba(30,36,43,0.2)] rounded-2xl p-10 text-center text-[#5A6570]">
        Thư mục <strong>{{ currentDomain?.title }}</strong> hiện chưa có sách. Bạn có thể thêm sách và câu hỏi qua repo sau!
      </div>

      <section v-else aria-label="Danh sách sách trong lĩnh vực" class="grid gap-7" style="grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr));">
        <RouterLink
          v-for="b in books"
          :key="b.id"
          :to="`/book/${b.slug}`"
          class="book-card p-5 sm:p-6 no-underline text-[#1E242B] flex flex-col sm:flex-row gap-6 items-start bg-white border border-[rgba(30,36,43,0.12)] rounded-[18px] shadow-[0_16px_36px_-24px_rgba(30,36,43,0.18)] hover:-translate-y-0.5 hover:border-[#3B66A8] transition-all"
        >
          <img :src="resolveBookCover(b.slug)" :alt="b.title" class="w-full sm:w-32 aspect-[3/4] object-cover rounded-xl shrink-0 border border-[rgba(30,36,43,0.08)]" />
          <div class="flex-1 flex flex-col justify-between h-full">
            <div>
              <span class="font-mono text-xs px-2.5 py-0.5 rounded-full bg-[#EEF3F8] text-[#3B66A8] inline-block mb-2">
                {{ b.slug === 'sql-cookbook' ? 'Có chương mẫu' : 'Khung sẵn sàng' }}
              </span>
              <h2 class="font-serif-display text-2xl font-semibold mb-1">{{ b.title }}</h2>
              <p class="text-xs font-mono text-[#5A6570] mb-3">{{ b.author }}</p>
              <p class="text-sm text-[#5A6570] mb-4">{{ b.description }}</p>
            </div>
            <span class="text-sm font-medium text-[#3B66A8]">Mở mục lục chương →</span>
          </div>
        </RouterLink>
      </section>
    </main>

    <AppFooter />
  </div>
</template>
