<script setup lang="ts">
import { ref, watch, onMounted } from 'vue';
import {
  getChapterLeaderboard,
  formatRelativeStudyDate,
  type LeaderboardEntry,
} from '../services/socialService';

const props = defineProps<{
  chapterId: string;
  chapterNumber?: number;
  refreshKey?: number;
}>();

const entries = ref<LeaderboardEntry[]>([]);
const loading = ref(true);

async function loadBoard() {
  loading.value = true;
  entries.value = await getChapterLeaderboard(props.chapterId);
  loading.value = false;
}

onMounted(loadBoard);
watch(() => [props.chapterId, props.refreshKey], loadBoard);
</script>

<template>
  <section id="friends-board" aria-labelledby="friends-heading" class="pt-10 border-t border-[rgba(30,36,43,0.12)] text-left">
    <div class="flex flex-wrap items-baseline justify-between gap-2 mb-6">
      <h2 id="friends-heading" class="font-serif-display text-3xl font-semibold">Học cùng bạn bè</h2>
      <span class="font-mono text-xs text-[#5A6570]">
        BẢNG TIẾN ĐỘ CHƯƠNG {{ chapterNumber ? String(chapterNumber).padStart(2, '0') : '' }}
      </span>
    </div>

    <div v-if="loading" class="bg-white/90 border border-[rgba(30,36,43,0.12)] rounded-2xl p-6 text-center font-mono text-xs text-[#5A6570]">
      Đang tải bảng tiến độ bạn bè...
    </div>

    <div
      v-else-if="entries.length === 0"
      class="bg-white/90 border border-dashed border-[rgba(30,36,43,0.18)] rounded-2xl p-6 text-center text-sm text-[#5A6570]"
    >
      Chưa có lượt hoàn thành nào — hãy là người đầu tiên!
    </div>

    <div v-else class="bg-white border border-[rgba(30,36,43,0.12)] rounded-2xl divide-y divide-[rgba(30,36,43,0.08)]">
      <div
        v-for="(entry, idx) in entries"
        :key="`${entry.display_name}-${idx}`"
        class="px-5 sm:px-6 py-4 flex items-center justify-between gap-3"
      >
        <div class="flex items-center gap-3.5">
          <span class="font-serif-display italic text-xl text-[#5A6570] w-5">
            {{ String(idx + 1).padStart(2, '0') }}
          </span>
          <span
            class="w-9 h-9 rounded-full text-white shadow-sm font-mono text-xs flex items-center justify-center shrink-0"
            :style="{ backgroundColor: entry.avatar_color }"
          >
            {{ entry.initial }}
          </span>
          <div>
            <p class="font-medium text-[15px] text-[#1E242B]">{{ entry.display_name }}</p>
            <p class="text-xs font-mono text-[#5A6570]">
              {{ entry.attempts_count }} lượt làm · {{ formatRelativeStudyDate(entry.last_studied_at) }}
            </p>
          </div>
        </div>
        <span
          class="font-mono text-sm font-medium"
          :class="entry.percent === 100 ? 'text-[#4B745D]' : 'text-[#1E242B]'"
        >
          {{ entry.best_score }} / {{ entry.total_questions }} ({{ entry.percent }}%)
        </span>
      </div>
    </div>
  </section>
</template>
