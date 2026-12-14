<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { getSession, getMyProfile, signOut, profileState } from '../services/authService';
import ProfileModal from './ProfileModal.vue';
import NotificationBell from './NotificationBell.vue';
import { getRetentionSummary, retentionSummaryState } from '../services/retentionService';
import { publicAssetUrl } from '../lib/publicAsset';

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
  <header class="sticky top-0 z-40 w-full bg-[#3B66A8]/95 backdrop-blur-md border-b border-[#3B66A8]/20 shadow-sm">
    <div class="container-fluid h-[72px] flex items-center justify-between gap-4">
      <RouterLink to="/" class="flex items-center gap-3 no-underline text-white" aria-label="Trang chủ WithĐứcĐào">
        <img
          :src="publicAssetUrl('assets/logo.webp')"
          alt="Logo WithĐứcĐào"
          class="w-10 h-10 rounded-xl object-cover border border-white/30 shadow-sm"
        />
        <span class="font-serif-display text-2xl sm:text-[28px] font-semibold text-white">WithĐứcĐào</span>
      </RouterLink>

      <nav aria-label="Điều hướng chính" class="flex items-center gap-2 sm:gap-3.5">
        <RouterLink
          to="/#bookshelf"
          class="hidden md:inline-flex h-10 px-3.5 rounded-full items-center font-label text-label-lg text-white/90 hover:text-white hover:bg-white/15 no-underline transition-colors duration-state-change"
        >
          <span data-design-text-token="label-lg">Kệ sách</span>
        </RouterLink>
        <RouterLink
          to="/#retention"
          class="hidden md:inline-flex h-10 px-3.5 rounded-full items-center font-label text-label-lg text-white/90 hover:text-white hover:bg-white/15 no-underline transition-colors duration-state-change"
        >
          <span data-design-text-token="label-lg">Ôn tập</span>
        </RouterLink>
        <button
          type="button"
          id="navAboutBtn"
          class="hidden md:inline-flex h-10 px-3.5 rounded-full items-center font-label text-label-lg text-white/90 hover:text-white hover:bg-white/15 no-underline transition-colors duration-state-change cursor-pointer"
          @click="router.push('/about')"
        >
          <span data-design-text-token="label-lg">Về web</span>
        </button>

        <!-- Streak Pill -->
        <RouterLink
          to="/#retention"
          class="inline-flex h-9 sm:h-10 pl-1.5 pr-3 rounded-full items-center gap-1.5 bg-amber-wash/70 text-amber-gold border border-amber-gold/30 font-mono text-mono-md shadow-sm no-underline hover:brightness-105 transition-all duration-state-change shrink-0"
          aria-label="Xem nhịp học và ôn tập"
        >
          <img
            :src="publicAssetUrl('assets/atelier/mascot-flame-sprout.webp')"
            alt="Streak"
            class="w-5 h-5 sm:w-6 sm:h-6 object-contain mix-blend-multiply pointer-events-none select-none"
          />
          <span data-design-text-token="mono-md" id="navStreakLabel" class="whitespace-nowrap">{{ currentStreak }} ngày</span>
        </RouterLink>

        <!-- Notification Bell -->
        <NotificationBell @open-skins="profileModalTab = 'skins'; showProfileModal = true" />

        <!-- User Profile Pill -->
        <button
          id="profileBtn"
          type="button"
          @click="profileModalTab = 'profile'; showProfileModal = true"
          class="inline-flex h-9 sm:h-10 pl-1.5 pr-2 sm:pr-3.5 rounded-full items-center gap-2 font-mono text-mono-md bg-white/15 hover:bg-white/25 border border-white/30 text-white transition-all duration-state-change shrink-0 cursor-pointer"
          title="Mở Hồ sơ & Đổi Skin Chibi"
        >
          <span class="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white/20 border border-white/50 flex items-center justify-center font-bold text-white shrink-0" aria-hidden="true">
            {{ profile ? profile.display_name.charAt(0).toUpperCase() : 'Đ' }}
          </span>
          <span data-design-text-token="mono-md" class="hidden sm:inline">{{ profile ? profile.display_name : 'ducddmk24406' }}</span>
        </button>
        <button
          type="button"
          @click="handleSignOut"
          class="h-9 sm:h-10 px-3.5 sm:px-4 rounded-full bg-white text-[#3B5984] hover:bg-[#F8FAFC] font-label text-label-md font-semibold inline-flex items-center transition-all duration-state-change shadow-sm hover:-translate-y-0.5 cursor-pointer shrink-0"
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
