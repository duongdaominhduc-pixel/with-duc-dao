<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { useNotificationStore } from '../stores/notificationStore';
import type { BellNotificationItem } from '../types/notifications';

const emit = defineEmits<{
  (e: 'open-skins'): void;
}>();

const router = useRouter();
const {
  bellNotifications,
  unreadCount,
  loadNotificationsAndChangelog,
  markReleaseSeen,
  markNotificationRead,
  markAllNotificationsRead,
} = useNotificationStore();

const isOpen = ref(false);
const containerRef = ref<HTMLElement | null>(null);

function handleOutsideClick(e: MouseEvent) {
  if (!isOpen.value || !containerRef.value) return;
  if (!containerRef.value.contains(e.target as Node)) {
    isOpen.value = false;
  }
}

onMounted(() => {
  loadNotificationsAndChangelog();
  document.addEventListener('click', handleOutsideClick);
});

onUnmounted(() => {
  document.removeEventListener('click', handleOutsideClick);
});

async function handleItemClick(item: BellNotificationItem) {
  if (item.kind === 'release' && item.version) {
    await markReleaseSeen(item.version);
  } else {
    await markNotificationRead(item.id);
  }

  isOpen.value = false;

  if (item.action?.type === 'open_skins') {
    emit('open-skins');
  } else if (item.action?.type === 'route') {
    router.push(item.action.to);
  }
}
</script>

<template>
  <div ref="containerRef" class="relative">
    <button
      id="open-notifications-btn"
      type="button"
      aria-label="Mở thông báo"
      title="Thông báo &amp; Cập nhật mới"
      @click.stop="isOpen = !isOpen"
      class="relative w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 border border-white/30 flex items-center justify-center text-white transition-all cursor-pointer"
    >
      <svg
        class="w-5 h-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
      <span
        v-if="unreadCount > 0"
        class="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[#EF4444] text-white text-[11px] font-mono font-semibold flex items-center justify-center border-2 border-[#52749E] shadow-sm"
      >
        {{ unreadCount > 9 ? '9+' : unreadCount }}
      </span>
    </button>

    <div
      v-if="isOpen"
      class="absolute right-0 mt-3 w-[310px] sm:w-[360px] rounded-2xl bg-white text-[#1E242B] border border-[#CBD5E1] shadow-2xl overflow-hidden z-50"
    >
      <div class="px-4 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
        <span class="font-serif-display font-bold text-base text-[#1E242B]">Thông báo</span>
        <button
          v-if="unreadCount > 0"
          type="button"
          @click="markAllNotificationsRead"
          class="text-xs font-medium text-[#3B66A8] hover:underline cursor-pointer"
        >
          Đánh dấu đã đọc tất cả
        </button>
      </div>

      <div v-if="bellNotifications.length > 0" class="divide-y divide-[#F1F5F9] max-h-[340px] overflow-y-auto">
        <button
          v-for="item in bellNotifications"
          :key="item.id"
          type="button"
          @click="handleItemClick(item)"
          :class="[
            'w-full text-left px-4 py-3 flex items-start gap-2.5 transition-colors cursor-pointer',
            item.unread ? 'bg-[#EEF3F8]/70 hover:bg-[#EEF3F8]' : 'bg-white hover:bg-[#F8FAFC]',
          ]"
        >
          <span
            :class="[
              'w-2 h-2 rounded-full shrink-0 mt-1.5',
              item.unread ? 'bg-[#3B66A8]' : 'bg-transparent',
            ]"
          />
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between gap-2 mb-1">
              <span
                :class="[
                  'px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold',
                  item.kind === 'release' ? 'bg-[#3B66A8] text-white' : 'bg-[#FEF3C7] text-[#B45309]',
                ]"
              >
                {{ item.badgeLabel }}
              </span>
              <span class="text-[11px] font-mono text-[#5A6570]">{{ item.timeLabel }}</span>
            </div>
            <div class="text-sm font-semibold text-[#1E242B]">{{ item.title }}</div>
            <div class="text-xs text-[#5A6570] mt-0.5 leading-relaxed">{{ item.body }}</div>
          </div>
        </button>
      </div>

      <div v-else class="px-4 py-8 text-center text-sm text-[#5A6570]">
        Hiện chưa có thông báo mới nào.
      </div>

      <div class="px-4 py-2.5 bg-[#FAFBF7] border-t border-[#E2E8F0] text-[11px] text-[#5A6570]">
        Thông báo đã đọc sẽ tự ẩn sau 7 ngày.
      </div>
    </div>
  </div>
</template>
