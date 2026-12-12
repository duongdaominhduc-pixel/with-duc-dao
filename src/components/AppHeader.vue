<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { getSession, getMyProfile, signOut, profileState } from '../services/authService';
import ProfileModal from './ProfileModal.vue';
import NotificationBell from './NotificationBell.vue';
import { getRetentionSummary, retentionSummaryState } from '../services/retentionService';

const router = useRouter();
const profile = computed(() => profileState.value);
const showProfileModal = ref(false);
const profileModalTab = ref<'profile' | 'skins' | 'stats'>('profile');
const retentionSummary = computed(() => retentionSummaryState.value);
const currentStreak = computed(() => retentionSummary.value?.currentStreak ?? 0);

onMounted(async () => {
  if (!profileState.value) {
    const session = await getSession();
    if (session?.user) {
      await getMyProfile(session.user.id);
    }
  }
  getRetentionSummary();
});

async function handleSignOut() {
  await signOut();
  router.push('/auth');
}
</script>

<template>
  <header
    class="sticky top-0 z-40 bg-gradient-to-r from-[#4E6E96]/95 to-[#5C7FA8]/95 backdrop-blur-md border-b border-[#3D597D]/40 shadow-[0_8px_22px_-12px_rgba(45,68,99,0.4)] text-white"
  >
    <div class="fluid-wrap h-[72px] flex items-center justify-between gap-4">
      <RouterLink to="/" class="flex items-center gap-3 no-underline text-white" aria-label="Trang chủ WithĐứcĐào">
        <img
          src="/assets/logo.webp"
          alt="Logo WithĐứcĐào"
          class="w-10 h-10 rounded-xl object-cover border border-white/30 shadow-sm"
        />
        <span class="font-serif-display text-2xl sm:text-[28px] font-semibold text-white">WithĐứcĐào</span>
      </RouterLink>

      <nav aria-label="Điều hướng chính" class="flex items-center gap-2 sm:gap-3.5">
        <RouterLink
          to="/#domains"
          class="hidden md:inline-flex h-10 px-4 rounded-full items-center text-sm font-medium text-white/85 hover:text-white hover:bg-white/15 no-underline transition-colors"
        >
          Lĩnh vực
        </RouterLink>
        <RouterLink
          to="/#languages"
          class="hidden md:inline-flex h-10 px-4 rounded-full items-center text-sm font-medium text-white/85 hover:text-white hover:bg-white/15 no-underline transition-colors"
        >
          Ngôn ngữ
        </RouterLink>
        <RouterLink
          to="/#contribute-banner"
          class="hidden md:inline-flex h-10 px-4 rounded-full items-center text-sm font-medium text-white/85 hover:text-white hover:bg-white/15 no-underline transition-colors"
        >
          Đóng góp
        </RouterLink>
        <NotificationBell @open-skins="profileModalTab = 'skins'; showProfileModal = true" />
        <div
          class="inline-flex h-10 items-center gap-2 rounded-full bg-[#FEF3C7]/70 border border-[#F59E0B]/40 px-2 py-0.5 text-[#B45309] text-xs font-semibold shrink-0 whitespace-nowrap"
          title="Chuỗi học liên tiếp"
        >
          <img
            src="/assets/streak-sprout.png"
            alt="Streak"
            class="w-6 h-6 object-contain mix-blend-multiply"
          />
          <span>{{ currentStreak }} ngày</span>
        </div>
        <button
          id="open-profile-btn"
          type="button"
          @click="profileModalTab = 'profile'; showProfileModal = true"
          class="inline-flex h-10 pl-1.5 pr-3.5 rounded-full items-center gap-2 text-xs font-mono bg-white/15 hover:bg-white/25 border border-white/30 text-white transition-all cursor-pointer"
          title="Mở Hồ sơ & Đổi Skin Chibi"
        >
          <span
            class="w-7 h-7 rounded-full bg-white/20 border border-white/50 flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <svg class="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </span>
          <span v-if="profile" class="max-w-[110px] sm:max-w-none truncate">{{ profile.display_name }}</span>
          <span v-else>Hồ sơ</span>
          <span v-if="profile" class="hidden sm:inline opacity-75">· {{ profile.friend_group }}</span>
        </button>
        <button
          type="button"
          @click="handleSignOut"
          class="h-10 px-4 sm:px-5 rounded-full bg-white text-[#3B5984] hover:bg-[#F8FAFC] text-sm font-semibold inline-flex items-center transition-all shadow-sm hover:-translate-y-0.5 cursor-pointer"
        >
          Đăng xuất
        </button>
      </nav>
    </div>

    <ProfileModal
      :open="showProfileModal"
      :initial-tab="profileModalTab"
      @close="showProfileModal = false"
    />
  </header>
</template>
