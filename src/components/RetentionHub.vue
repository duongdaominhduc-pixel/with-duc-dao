<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { getRetentionSummary, retentionSummaryState } from '../services/retentionService';
import { publicAssetUrl } from '../lib/publicAsset';

const summary = computed(() => retentionSummaryState.value);

onMounted(() => {
  getRetentionSummary();
});

function toVnIso(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

const weekDays = computed(() => {
  const labels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  const todayStr = summary.value?.todayDate || toVnIso(new Date());
  const today = new Date(`${todayStr}T00:00:00`);
  const jsDay = today.getDay(); // 0=Sun..6=Sat
  const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
  const activeSet = new Set(summary.value?.activeWeekDates || []);

  return labels.map((label, idx) => {
    const d = new Date(today);
    d.setDate(today.getDate() + mondayOffset + idx);
    const iso = toVnIso(d);
    return {
      label,
      iso,
      done: activeSet.has(iso),
      isToday: iso === todayStr,
    };
  });
});

const bookChips = computed(() => {
  if (!summary.value) return [];
  return Object.values(summary.value.byBook).filter(
    (b) => b.wrongQuizCount + b.reviewFlashcardCount > 0
  );
});
</script>

<template>
  <section v-if="summary" class="fluid-wrap pt-6 pb-2">
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <!-- Left: Study Streak & Weekly Rhythm -->
      <div class="lg:col-span-5 rounded-3xl bg-white/90 backdrop-blur-md border border-[#3B66A8]/15 p-6 shadow-sm flex flex-col justify-between gap-4">
        <div class="flex items-center gap-3.5">
          <div class="w-16 h-16 rounded-2xl bg-[#FEF3C7]/75 border border-[#F59E0B]/30 flex items-center justify-center shrink-0 shadow-sm">
            <img
              :src="publicAssetUrl('assets/streak-sprout.png')"
              alt="Streak Mascot"
              class="w-14 h-14 object-contain mix-blend-multiply"
            />
          </div>
          <div>
            <div class="text-xs font-mono uppercase tracking-wider text-[#B45309] font-semibold">
              Nhịp học hàng tuần
            </div>
            <div class="flex items-baseline gap-2 mt-0.5">
              <span class="font-serif-display text-4xl font-bold text-[#1E242B]">
                {{ summary.currentStreak }}
              </span>
              <span class="text-sm font-semibold text-[#5A6570]">ngày liên tiếp</span>
            </div>
            <div class="text-xs font-mono text-[#5A6570] mt-0.5">
              Kỷ lục cá nhân: {{ summary.longestStreak }} ngày
            </div>
          </div>
        </div>

        <div class="grid grid-cols-7 gap-2">
          <div
            v-for="day in weekDays"
            :key="day.iso"
            :class="[
              'rounded-xl py-2 text-center border',
              day.done
                ? 'bg-[#ECFDF5] border-[#4B745D]/30 text-[#4B745D]'
                : day.isToday
                  ? 'bg-[#FFFBEB] border-2 border-dashed border-[#F59E0B] text-[#B45309]'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#5A6570] opacity-70',
            ]"
          >
            <div class="text-[11px] font-mono font-semibold">{{ day.label }}</div>
            <div class="text-xs mt-0.5 font-semibold">
              {{ day.done ? '✓' : day.isToday ? 'Nay' : '·' }}
            </div>
          </div>
        </div>

        <div class="text-xs text-[#5A6570] bg-[#FAFBF7] rounded-xl px-3.5 py-2.5 border border-[#E2E8F0]">
          Chỉ cần nộp 1 Quiz, 1 bài Reading hoặc ôn 5 Flashcard mỗi ngày để giữ chuỗi.
        </div>
      </div>

      <!-- Right: Continue Learning + Global Review Queue -->
      <div class="lg:col-span-7 space-y-5">
        <!-- Continue Learning -->
        <div class="rounded-3xl bg-white/90 backdrop-blur-md border border-[#3B66A8]/15 p-6 shadow-sm">
          <div class="flex items-center justify-between gap-2 mb-2.5">
            <div class="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#4B745D] font-semibold">
              <span class="w-2 h-2 rounded-full bg-[#4B745D]" />
              Đang học dở
            </div>
          </div>

          <div v-if="summary.continueItem" class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div class="space-y-1.5">
              <h2 class="font-serif-display text-xl sm:text-2xl font-bold text-[#1E242B]">
                {{ summary.continueItem.bookTitle }} · Chương {{ summary.continueItem.chapterNumber }}
              </h2>
              <p class="text-sm text-[#5A6570]">{{ summary.continueItem.chapterTitle }}</p>
              <div class="flex flex-wrap gap-2 pt-1">
                <span class="px-2.5 py-1 rounded-lg bg-[#ECFDF5] text-[#4B745D] border border-[#4B745D]/20 text-xs font-mono font-medium">
                  Quiz {{ summary.continueItem.bestScore }}/{{ summary.continueItem.totalQuestions }}
                </span>
                <span class="px-2.5 py-1 rounded-lg bg-[#EEF3F8] text-[#3B66A8] border border-[#3B66A8]/20 text-xs font-mono font-medium">
                  Flashcard {{ summary.continueItem.masteredFlashcards }}/{{ summary.continueItem.totalFlashcards }}
                </span>
              </div>
            </div>
            <RouterLink
              :to="`/book/${summary.continueItem.bookSlug}`"
              class="btn-pastel px-5 py-2.5 rounded-xl text-white text-sm font-semibold no-underline shrink-0 self-start sm:self-center"
            >
              Học tiếp ngay →
            </RouterLink>
          </div>

          <div v-else class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p class="text-sm text-[#5A6570]">
              Chọn một cuốn sách trên kệ bên dưới để bắt đầu chương học đầu tiên của bạn hôm nay.
            </p>
          </div>
        </div>

        <!-- Global Review Queue -->
        <div class="rounded-3xl bg-gradient-to-br from-[#FFFBEB] via-white to-[#EEF3F8] border border-[#F59E0B]/30 p-6 shadow-sm">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div class="space-y-2">
              <div class="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-[#FEF2F2] text-[#B91C1C] border border-[#B91C1C]/20 text-xs font-mono font-semibold">
                Góc ôn tập tổng hợp (Tất cả sách)
              </div>
              <h2 class="font-serif-display text-xl sm:text-2xl font-bold text-[#1E242B]">
                <template v-if="summary.totalWrongQuizzes + summary.totalReviewFlashcards === 0">
                  Tuyệt vời! Bạn đã dọn sạch toàn bộ câu sai
                </template>
                <template v-else>
                  Còn {{ summary.totalWrongQuizzes }} câu Quiz từng sai · {{ summary.totalReviewFlashcards }} Flashcard cần ôn
                </template>
              </h2>
              <div v-if="bookChips.length > 0" class="flex flex-wrap gap-2">
                <span
                  v-for="b in bookChips"
                  :key="b.bookSlug"
                  class="px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-xs font-mono text-[#1E242B]"
                >
                  {{ b.bookTitle }}: <strong>{{ b.wrongQuizCount + b.reviewFlashcardCount }}</strong> mục
                </span>
              </div>
            </div>

            <RouterLink
              v-if="summary.totalWrongQuizzes + summary.totalReviewFlashcards > 0"
              to="/review"
              class="btn-pastel px-5 py-3 rounded-xl text-white text-sm font-semibold no-underline shrink-0 self-start sm:self-center"
            >
              Ôn nhanh 5 phút →
            </RouterLink>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
