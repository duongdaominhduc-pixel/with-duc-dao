<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import { useRoute } from 'vue-router';
import AppHeader from '../components/AppHeader.vue';
import AppFooter from '../components/AppFooter.vue';
import ParallaxSky from '../components/ParallaxSky.vue';
import { useNotificationStore } from '../stores/notificationStore';
import type { ChangelogTag } from '../types/notifications';
import { publicAssetUrl } from '../lib/publicAsset';

const PAGE_SIZE = 4;

const route = useRoute();
const { releases, loadNotificationsAndChangelog } = useNotificationStore();

const activeFilter = ref<'all' | ChangelogTag>('all');
const currentPage = ref(1);
const updatesSectionRef = ref<HTMLElement | null>(null);

const TAG_META: Record<ChangelogTag, { label: string; cls: string }> = {
  new: { label: 'Mới', cls: 'bg-[#EEF3F8] text-[#3B66A8] border-[#3B66A8]/20' },
  improved: { label: 'Cải thiện', cls: 'bg-[#ECFDF5] text-[#4B745D] border-[#4B745D]/20' },
  fixed: { label: 'Sửa lỗi', cls: 'bg-[#FEF3C7] text-[#B45309] border-[#B45309]/20' },
};

const filteredReleases = computed(() => {
  return releases.value
    .map((rel) => ({
      ...rel,
      items:
        activeFilter.value === 'all'
          ? rel.items
          : rel.items.filter((it) => it.tag === activeFilter.value),
    }))
    .filter((rel) => rel.items.length > 0);
});

const totalPages = computed(() => Math.max(1, Math.ceil(filteredReleases.value.length / PAGE_SIZE)));

const pagedReleases = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE;
  return filteredReleases.value.slice(start, start + PAGE_SIZE);
});

watch(totalPages, (tp) => {
  if (currentPage.value > tp) currentPage.value = tp;
});

watch(
  () => route.hash,
  async (hash) => {
    if (hash === '#updates') {
      activeFilter.value = 'all';
      currentPage.value = 1;
      await nextTick();
      updatesSectionRef.value?.scrollIntoView({ behavior: 'smooth' });
    }
  }
);

function setFilter(nextFilter: 'all' | ChangelogTag) {
  activeFilter.value = nextFilter;
  currentPage.value = 1;
}

function goToPage(page: number) {
  if (page < 1 || page > totalPages.value) return;
  currentPage.value = page;
  updatesSectionRef.value?.scrollIntoView({ behavior: 'smooth' });
}

onMounted(async () => {
  await loadNotificationsAndChangelog();
  if (route.hash === '#updates') {
    await nextTick();
    updatesSectionRef.value?.scrollIntoView({ behavior: 'smooth' });
  }
});
</script>

<template>
  <div class="min-h-screen flex flex-col relative">
    <ParallaxSky variant="subpage" />
    <AppHeader />

    <main class="relative z-10 flex-1 w-full px-4 sm:px-6 lg:px-10 py-8 sm:py-12 space-y-12">
      <!-- PART 1: GIỚI THIỆU -->
      <section id="intro" class="space-y-8">
        <div class="rounded-3xl bg-white/90 backdrop-blur-md border border-[#3B66A8]/15 shadow-[0_14px_34px_-22px_rgba(30,36,43,0.25)] p-6 sm:p-10">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div class="space-y-4 max-w-2xl">
              <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EEF3F8] border border-[#3B66A8]/20 text-[#3B66A8] text-xs font-mono font-medium">
                <span class="w-2 h-2 rounded-full bg-[#4B745D]" />
                Góc học tập nhỏ · UEL &amp; Bạn bè
              </div>
              <h1 class="font-serif-display text-3xl sm:text-4xl font-bold text-[#1E242B] leading-tight">
                Học sách chuyên ngành theo cách nhẹ đầu hơn, một chút vui và có bạn đồng hành.
              </h1>
              <p class="text-[15px] sm:text-base text-[#5A6570] leading-relaxed">
                WithĐứcĐào bắt đầu từ một vấn đề rất quen thuộc của sinh viên ngành Hệ thống Thông tin &amp; Dữ liệu: những cuốn sách kinh điển về SQL, Thống kê hay Product Sense rất hay nhưng dày, nhiều thuật ngữ tiếng Anh và đọc xong rất dễ quên. Thay vì đọc lướt rồi để đó, web chia nhỏ từng chương thành các chặng học chủ động để bạn vừa nắm chắc bản chất, vừa ôn lại nhanh trước khi đi làm hay thực tập.
              </p>
              <div class="flex flex-wrap items-center gap-3 pt-1">
                <RouterLink
                  to="/#domains"
                  class="btn-pastel inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-semibold no-underline"
                >
                  Khám phá kệ sách
                </RouterLink>
                <RouterLink
                  to="/contribute"
                  class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#1E242B] text-sm font-semibold no-underline transition-colors"
                >
                  Đề xuất sách mới
                </RouterLink>
              </div>
            </div>

            <div class="shrink-0 self-center md:self-auto">
              <div class="w-44 sm:w-48 rounded-2xl bg-[#EEF3F8] border border-[#3B66A8]/20 p-4 text-center shadow-inner rotate-1">
                <img
                  :src="publicAssetUrl('assets/logo.webp')"
                  alt="WithĐứcĐào"
                  class="w-20 h-20 mx-auto rounded-2xl object-cover border border-[#3B66A8]/15 shadow-sm mb-3"
                />
                <div class="font-serif-display font-bold text-[#1E242B] text-base">9 Lĩnh vực · 11+ Sách</div>
                <div class="text-xs font-mono text-[#5A6570] mt-0.5">Flashcard · Quiz · Reading</div>
              </div>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="rounded-2xl bg-white/90 backdrop-blur-sm border border-[#3B66A8]/15 p-5 flex gap-4 items-start shadow-sm">
            <div class="w-11 h-11 rounded-xl bg-[#EEF3F8] text-[#3B66A8] flex items-center justify-center shrink-0">
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="2" y="4" width="20" height="16" rx="2" />
                <path d="M7 10h10" />
                <path d="M7 14h6" />
              </svg>
            </div>
            <div>
              <h2 class="font-serif-display font-bold text-lg text-[#1E242B]">Flashcard (Active Recall)</h2>
              <p class="text-sm text-[#5A6570] mt-1">Lật thẻ ghi nhớ nhanh cú pháp, công thức và những cặp khái niệm dễ nhầm, đi kèm gợi ý ngắn để tự kiểm tra trí nhớ.</p>
            </div>
          </div>

          <div class="rounded-2xl bg-white/90 backdrop-blur-sm border border-[#3B66A8]/15 p-5 flex gap-4 items-start shadow-sm">
            <div class="w-11 h-11 rounded-xl bg-[#ECFDF5] text-[#4B745D] flex items-center justify-center shrink-0">
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 11l3 3L22 4" />
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              </svg>
            </div>
            <div>
              <h2 class="font-serif-display font-bold text-lg text-[#1E242B]">Quiz 3 cấp độ</h2>
              <p class="text-sm text-[#5A6570] mt-1">Trắc nghiệm đơn và đa lựa chọn từ khái niệm nền tảng, tình huống thực tế đến bẫy edge-case — chấm điểm và giải thích ngay.</p>
            </div>
          </div>

          <div class="rounded-2xl bg-white/90 backdrop-blur-sm border border-[#3B66A8]/15 p-5 flex gap-4 items-start shadow-sm">
            <div class="w-11 h-11 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
              </svg>
            </div>
            <div>
              <h2 class="font-serif-display font-bold text-lg text-[#1E242B]">Reading Lab (IELTS Style)</h2>
              <p class="text-sm text-[#5A6570] mt-1">Biến kiến thức chương thành bài đọc tiếng Anh học thuật kèm 14 dạng câu hỏi IELTS Reading, hỗ trợ highlight và đối chiếu dẫn chứng.</p>
            </div>
          </div>

          <div class="rounded-2xl bg-white/90 backdrop-blur-sm border border-[#3B66A8]/15 p-5 flex gap-4 items-start shadow-sm">
            <div class="w-11 h-11 rounded-xl bg-[#E0F2FE] text-[#0E7490] flex items-center justify-center shrink-0">
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            </div>
            <div>
              <h2 class="font-serif-display font-bold text-lg text-[#1E242B]">Hồ sơ, Radar &amp; Kho Skin Chibi</h2>
              <p class="text-sm text-[#5A6570] mt-1">Theo dõi độ chính xác, số chương đã học qua biểu đồ radar 5 trục và thay đổi diện mạo nhân vật Đức Đào qua 5 bộ skin.</p>
            </div>
          </div>
        </div>

        <div class="rounded-2xl bg-[#ECFDF5]/80 border border-[#4B745D]/20 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-[#1E242B]">
          <div>
            <span class="font-semibold text-[#4B745D]">Cam kết bản quyền &amp; Cộng đồng:</span>
            Mọi câu hỏi, thẻ ghi nhớ và bài đọc đều được diễn đạt lại bằng ví dụ mới kèm link nhà xuất bản gốc. Web duy trì phi lợi nhuận cho nhóm bạn bè cùng học.
          </div>
          <span class="font-mono text-xs px-3 py-1 rounded-full bg-white border border-[#4B745D]/25 text-[#4B745D] shrink-0 self-start sm:self-center">
            100% Free &amp; Ad-free
          </span>
        </div>
      </section>

      <!-- PART 2: NHẬT KÝ CẬP NHẬT (PAGINATED) -->
      <section id="updates" ref="updatesSectionRef" class="scroll-mt-24 space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div class="text-xs font-mono uppercase tracking-wider text-[#3B66A8] font-semibold">Changelog</div>
            <h2 class="font-serif-display text-2xl sm:text-3xl font-bold text-[#1E242B]">Có gì mới trên WithĐứcĐào?</h2>
          </div>

          <div class="flex flex-wrap gap-2">
            <button
              v-for="opt in ([
                { id: 'all', label: 'Tất cả' },
                { id: 'new', label: 'Mới' },
                { id: 'improved', label: 'Cải thiện' },
                { id: 'fixed', label: 'Sửa lỗi' },
              ] as const)"
              :key="opt.id"
              type="button"
              @click="setFilter(opt.id)"
              :class="[
                'px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors',
                activeFilter === opt.id
                  ? 'bg-[#3B66A8] text-white'
                  : 'bg-white border border-[#CBD5E1] text-[#5A6570] hover:border-[#3B66A8]',
              ]"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <div v-if="pagedReleases.length > 0" class="space-y-4">
          <article
            v-for="(rel, idx) in pagedReleases"
            :key="rel.version"
            class="rounded-2xl bg-white/90 backdrop-blur-sm border border-[#3B66A8]/15 p-5 sm:p-6 shadow-sm"
          >
            <div class="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-[#E2E8F0]">
              <div class="flex items-center gap-2.5">
                <span class="px-2.5 py-1 rounded-lg bg-[#3B66A8] text-white font-mono text-xs font-semibold">
                  {{ rel.version }}
                </span>
                <h3 class="font-serif-display font-bold text-lg text-[#1E242B]">{{ rel.title }}</h3>
                <span
                  v-if="currentPage === 1 && idx === 0 && activeFilter === 'all'"
                  class="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#4B745D] text-[11px] font-semibold border border-[#4B745D]/20"
                >
                  Mới nhất
                </span>
              </div>
              <span class="text-xs font-mono text-[#5A6570]">{{ rel.date }}</span>
            </div>

            <ul class="space-y-2.5 list-none p-0 m-0">
              <li v-for="(item, iIdx) in rel.items" :key="iIdx" class="flex items-start gap-2.5 text-sm text-[#1E242B]">
                <span :class="['shrink-0 mt-0.5 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold border', TAG_META[item.tag].cls]">
                  {{ TAG_META[item.tag].label }}
                </span>
                <span class="leading-relaxed">{{ item.text }}</span>
              </li>
            </ul>
          </article>
        </div>

        <div v-else class="rounded-2xl bg-white/80 border border-[#CBD5E1] p-8 text-center text-sm text-[#5A6570]">
          Không có mục cập nhật nào khớp với bộ lọc hiện tại.
        </div>

        <div v-if="filteredReleases.length > 0" class="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <div class="text-xs font-mono text-[#5A6570]">
            Trang {{ currentPage }} / {{ totalPages }} ({{ filteredReleases.length }} bản cập nhật)
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              :disabled="currentPage <= 1"
              @click="goToPage(currentPage - 1)"
              class="px-3.5 py-1.5 rounded-xl bg-white border border-[#CBD5E1] text-xs font-semibold text-[#1E242B] hover:bg-[#F8FAFC] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              ← Trước
            </button>
            <button
              v-for="p in totalPages"
              :key="p"
              type="button"
              @click="goToPage(p)"
              :class="[
                'w-8 h-8 rounded-xl text-xs font-mono font-semibold cursor-pointer transition-colors',
                p === currentPage
                  ? 'bg-[#3B66A8] text-white'
                  : 'bg-white border border-[#CBD5E1] text-[#1E242B] hover:bg-[#F8FAFC]',
              ]"
            >
              {{ p }}
            </button>
            <button
              type="button"
              :disabled="currentPage >= totalPages"
              @click="goToPage(currentPage + 1)"
              class="px-3.5 py-1.5 rounded-xl bg-white border border-[#CBD5E1] text-xs font-semibold text-[#1E242B] hover:bg-[#F8FAFC] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              Sau →
            </button>
          </div>
        </div>
      </section>
    </main>

    <AppFooter />
  </div>
</template>
