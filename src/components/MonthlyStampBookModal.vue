<script setup lang="ts">
import { computed, watch } from 'vue';
import { getRetentionSummary, retentionSummaryState } from '../services/retentionService';
import { publicAssetUrl } from '../lib/publicAsset';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const summary = computed(() => retentionSummaryState.value);
function toVnIso(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}
const stamps = computed(() => {
  if (!summary.value) return [];
  const activeSet = new Set(summary.value.activeWeekDates || []);
  const todayStr = summary.value.todayDate || toVnIso(new Date());
  const today = new Date(`${todayStr}T00:00:00`);
  const jsDay = today.getDay();
  const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
  return ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((label, idx) => {
    const d = new Date(today);
    d.setDate(today.getDate() + mondayOffset + idx);
    const iso = toVnIso(d);
    return { label, iso, done: activeSet.has(iso), isToday: iso === todayStr };
  });
});

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) getRetentionSummary(true);
  },
  { immediate: true }
);
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="open"
        id="stampbook-modal-backdrop"
        class="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-[#1E242B]/50 backdrop-blur-md overscroll-contain"
        role="dialog"
        aria-modal="true"
        aria-labelledby="stampbook-modal-title"
        @click.self="emit('close')"
      >
        <div
          id="stampbook-modal-card"
          class="relative w-full max-w-[640px] max-h-[92dvh] flex flex-col rounded-[28px] border border-white/70 shadow-[0_32px_90px_-20px_rgba(30,36,43,0.55)] overflow-hidden bg-[#FAFBF7]"
        >
          <header class="relative z-20 shrink-0 px-4 sm:px-7 py-3.5 bg-white/75 backdrop-blur-md border-b border-[#3B66A8]/12 flex items-center justify-between gap-3">
            <div class="flex items-center gap-2">
              <img :src="publicAssetUrl('assets/atelier/mascot-flame-sprout.webp')" alt="Streak Mascot" class="w-8 h-8" />
              <span class="font-serif-display text-xl font-bold text-[#1E242B]">Sổ Tem Hàng Tháng</span>
            </div>
            <button
              type="button"
              @click="emit('close')"
              class="w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-[rgba(59,102,168,0.18)] text-[#1E242B] flex items-center justify-center cursor-pointer"
              aria-label="Đóng"
            >
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </header>
          <div class="relative z-10 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-7">
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div class="lg:col-span-5 flex flex-col items-center gap-4">
                <div class="relative bg-white p-2 rounded-xl shadow-lg border border-[#E2E8F0] w-full max-w-xs">
                  <div class="aspect-[4/3] bg-gradient-to-br from-[#DCEBF7] via-white to-[#FEF3C7] rounded-lg overflow-hidden relative">
                    <div class="absolute inset-0 flex items-center justify-center text-center p-4">
                      <span class="font-serif-display text-4xl sm:text-5xl font-extrabold text-[#3B66A8]/80">{{ summary?.todayDate || '' }}</span>
                    </div>
                  </div>
                  <div class="absolute -bottom-3 left-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-gradient-to-br from-[#F5E1B8] to-[#C79E59] border-2 border-white flex items-center justify-center shadow-md">
                    <img :src="publicAssetUrl('assets/atelier/mascot-flame-sprout.webp')" alt="" class="w-6 h-6" />
                  </div>
                </div>
                <div class="text-center">
                  <p class="font-body text-sm text-[#5A6570]">Nhật ký học tập tháng {{ summary?.todayDate?.slice(0, 7) || '' }}</p>
                  <p class="font-mono text-xs text-[#3B66A8] mt-0.5">Tổng {{ summary?.activeWeekDates?.length || 0 }} ngày học</p>
                </div>
              </div>
              <div class="lg:col-span-7 flex flex-col gap-4">
                <div class="bg-white/80 backdrop-blur-sm rounded-2xl p-4 border border-dashed border-[#3B66A8]/35">
                  <div class="flex items-center justify-between mb-3">
                    <span class="font-mono text-[11px] font-bold uppercase tracking-wider text-[#3B66A8]">TUI TEM 14 NGÀY</span>
                    <img :src="publicAssetUrl('assets/atelier/kraft-tag.webp')" alt="T12 2026" class="w-16 h-auto" />
                  </div>
                  <div class="grid grid-cols-7 gap-2">
                    <template v-for="s in stamps" :key="s.iso">
                      <div class="flex flex-col items-center gap-1 p-2 rounded-xl border bg-[#F8FAFC]">
                        <div class="text-[10px] font-mono font-semibold text-[#5A6570]">{{ s.label }}</div>
                        <div class="text-xs font-semibold">{{ s.done ? '✓' : s.isToday ? 'Nay' : '·' }}</div>
                        <img v-if="s.done" :src="publicAssetUrl('assets/atelier/stamp-done.webp')" alt="Đã hoàn thành" class="w-8 h-8" />
                        <img v-else-if="s.isToday" :src="publicAssetUrl('assets/atelier/stamp-today.webp')" alt="Hôm nay" class="w-8 h-8" />
                        <img v-else :src="publicAssetUrl('assets/atelier/stamp-pending.webp')" alt="Chờ" class="w-8 h-8 opacity-50" />
                      </div>
                    </template>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-fade-enter-active,
.modal-fade-leave-active { transition: opacity 200ms ease; }
.modal-fade-enter-from,
.modal-fade-leave-to { opacity: 0; }
</style>
