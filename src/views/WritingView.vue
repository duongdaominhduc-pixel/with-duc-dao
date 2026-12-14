<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import AppHeader from '../components/AppHeader.vue';
import ParallaxSky from '../components/ParallaxSky.vue';
import { loadChapterContent } from '../lib/contentLoader';
import { getChapterContext, type ChapterContext } from '../services/studyService';
import type { ChapterWritingData } from '../types/writing';

const route = useRoute();
const chapterId = computed(() => String(route.params.chapterId || ''));
const chapter = ref<ChapterContext | null>(null);
const writing = ref<ChapterWritingData | null>(null);
const loading = ref(true);
const loadError = ref('');

const backToBookPath = computed(() =>
  chapter.value?.book ? `/book/${chapter.value.book.slug}` : '/',
);

watch(
  chapterId,
  async (id) => {
    loading.value = true;
    loadError.value = '';
    chapter.value = null;
    writing.value = null;
    try {
      const [chapterResult, content] = await Promise.all([
        getChapterContext(id),
        loadChapterContent(id),
      ]);
      chapter.value = chapterResult;
      writing.value = content?.writing ?? null;
    } catch (error) {
      loadError.value =
        error instanceof Error ? error.message : 'Không tải được dữ liệu Writing Lab.';
    } finally {
      loading.value = false;
    }
  },
  { immediate: true },
);
</script>

<template>
  <div class="min-h-[100dvh] flex flex-col">
    <ParallaxSky variant="subpage" />
    <AppHeader />

    <main class="relative z-10 flex-1 fluid-wrap py-8 md:py-12">
      <div class="mb-6 flex items-center justify-between gap-3">
        <RouterLink
          :to="backToBookPath"
          class="inline-flex items-center gap-2 text-sm font-medium text-[#3B66A8] no-underline hover:text-[#1E242B]"
        >
          ← Quay lại sách
        </RouterLink>
        <div class="min-w-0 text-right">
          <h1 class="truncate font-serif-display text-lg font-bold text-[#1E242B] sm:text-xl">
            {{ writing?.title || 'Writing Lab' }}
          </h1>
          <p v-if="writing" class="font-mono text-[10px] text-[#5A6570] sm:text-xs">
            {{ writing.task_type.replace('_', ' ').toUpperCase() }} · {{ writing.word_limit.min }}–{{ writing.word_limit.max }} TỪ · {{ writing.estimated_minutes }} PHÚT
          </p>
        </div>
      </div>

      <div v-if="loading" class="py-12 text-center font-mono text-sm text-[#5A6570]">
        Đang tải bài viết...
      </div>
      <div v-else-if="loadError" role="alert" class="rounded-2xl border border-[#B91C1C]/20 bg-white/90 p-8 text-center text-sm text-[#B91C1C]">
        {{ loadError }}
      </div>
      <div v-else-if="!writing" class="rounded-2xl border border-dashed border-[rgba(30,36,43,0.2)] bg-white/90 p-8 text-center text-[#5A6570]">
        <p class="font-serif-display text-lg font-bold text-[#1E242B]">Chương này chưa có dữ liệu Writing Lab.</p>
        <p class="mt-2 text-sm">
          Học phần sẽ hiện nút Writing Lab ngay khi chapter JSON có trường <span class="font-mono">writing</span>.
        </p>
        <RouterLink :to="backToBookPath" class="mt-4 inline-flex text-[#3B66A8] underline">Quay lại mục lục sách</RouterLink>
      </div>

      <template v-else>
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#8B5CF6]/35 bg-[#F5F3FF] text-[#5B21B6] font-mono text-[11px] font-semibold mb-4">
          <span aria-hidden="true">✎</span> Writing Lab · {{ writing.task_type.replace('_', ' ') }}
        </span>

        <div class="rounded-3xl bg-white/95 border border-[rgba(59,102,168,0.14)] p-5 sm:p-8 shadow-[0_20px_50px_-30px_rgba(59,102,168,0.22)] space-y-8">
          <section>
            <h2 class="font-serif-display text-xl font-bold text-[#1E242B] mb-2">Đề bài</h2>
            <p class="whitespace-pre-line text-sm leading-7 text-[#27313A]">{{ writing.prompt_text }}</p>
            <p class="mt-3 font-mono text-[11px] text-[#5A6570]">
              Giới hạn: {{ writing.word_limit.min }}–{{ writing.word_limit.max }} từ · Ước lượng: {{ writing.estimated_minutes }} phút
            </p>
            <p v-if="writing.selection_rationale" class="mt-2 text-xs leading-relaxed text-[#5A6570]">
              {{ writing.selection_rationale }}
            </p>
          </section>
          <section v-if="writing.outline.length">
            <h2 class="font-serif-display text-xl font-bold text-[#1E242B] mb-3">Dàn ý gợi ý</h2>
            <ol class="space-y-3">
              <li
                v-for="item in writing.outline"
                :key="item.part"
                class="rounded-2xl border border-[rgba(30,36,43,0.1)] bg-[#FAFBF7] p-3 sm:p-4"
              >
                <p class="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#3B66A8]">{{ item.part }}</p>
                <p class="mt-1 text-sm font-semibold text-[#1E242B]">{{ item.label }}</p>
                <p class="mt-1 text-xs leading-relaxed text-[#5A6570]">{{ item.hint }}</p>
              </li>
            </ol>
          </section>

          <section v-if="writing.key_terms.length">
            <h2 class="font-serif-display text-xl font-bold text-[#1E242B] mb-3">Từ vựng then chốt</h2>
            <dl class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div v-for="term in writing.key_terms" :key="term.term" class="rounded-xl border border-[rgba(30,36,43,0.1)] bg-white p-3">
                <dt class="text-sm font-semibold text-[#1E242B]">{{ term.term }}</dt>
                <dd class="mt-0.5 text-xs leading-relaxed text-[#5A6570]">{{ term.meaning }}</dd>
              </div>
            </dl>
          </section>

          <section>
            <h2 class="font-serif-display text-xl font-bold text-[#1E242B] mb-3">Rubric trọng tâm</h2>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div class="rounded-xl border border-[rgba(30,36,43,0.1)] bg-white p-3">
                <p class="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#3B66A8]">Task Response</p>
                <p class="mt-1 text-xs leading-relaxed text-[#27313A]">{{ writing.rubric_focus.task_response }}</p>
              </div>
              <div class="rounded-xl border border-[rgba(30,36,43,0.1)] bg-white p-3">
                <p class="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#3B66A8]">Coherence &amp; Cohesion</p>
                <p class="mt-1 text-xs leading-relaxed text-[#27313A]">{{ writing.rubric_focus.coherence_cohesion }}</p>
              </div>
              <div class="rounded-xl border border-[rgba(30,36,43,0.1)] bg-white p-3">
                <p class="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#3B66A8]">Lexical Resource</p>
                <p class="mt-1 text-xs leading-relaxed text-[#27313A]">{{ writing.rubric_focus.lexical_resource }}</p>
              </div>
              <div class="rounded-xl border border-[rgba(30,36,43,0.1)] bg-white p-3">
                <p class="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#3B66A8]">Grammatical Range &amp; Accuracy</p>
                <p class="mt-1 text-xs leading-relaxed text-[#27313A]">{{ writing.rubric_focus.grammatical_range_accuracy }}</p>
              </div>
            </div>
          </section>

          <section>
            <h2 class="font-serif-display text-xl font-bold text-[#1E242B] mb-3">Bài mẫu band 8.5</h2>
            <div class="rounded-2xl border border-[#8B5CF6]/25 bg-[#FAF8FF] p-4 sm:p-5">
              <p class="whitespace-pre-line text-sm leading-7 text-[#27313A]">{{ writing.band_85_sample.text }}</p>
              <p class="mt-3 font-mono text-[11px] text-[#5A6570]">{{ writing.band_85_sample.word_count }} từ</p>
              <p class="mt-2 text-xs leading-relaxed text-[#5A6570]">{{ writing.band_85_sample.examiner_notes }}</p>
            </div>
          </section>

          <p class="rounded-xl border border-dashed border-[#8B5CF6]/30 bg-[#F5F3FF] px-4 py-3 text-xs leading-relaxed text-[#5B21B6]">
            Writing Lab đang ở giai đoạn chuẩn bị dữ liệu — khu vực luyện viết và chấm điểm sẽ mở sau khi học phần UEL được import.
          </p>
        </div>
      </template>
    </main>
  </div>
</template>
