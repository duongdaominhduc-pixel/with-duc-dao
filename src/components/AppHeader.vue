<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { getSession, getMyProfile, signOut, profileState } from '../services/authService';
import { useSkinStore } from '../stores/skinStore';
import ProfileModal from './ProfileModal.vue';

const router = useRouter();
const { getPoseSrc, handlePoseError } = useSkinStore();
const profile = computed(() => profileState.value);
const showProfileModal = ref(false);

onMounted(async () => {
  if (!profileState.value) {
    const session = await getSession();
    if (session?.user) {
      await getMyProfile(session.user.id);
    }
  }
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
        <button
          id="open-profile-btn"
          type="button"
          @click="showProfileModal = true"
          class="inline-flex h-10 pl-1.5 pr-3.5 rounded-full items-center gap-2 text-xs font-mono bg-white/15 hover:bg-white/25 border border-white/30 text-white transition-all cursor-pointer"
          title="Mở Hồ sơ & Đổi Skin Chibi"
        >
          <span
            class="w-7 h-7 rounded-full overflow-hidden border border-white/60 flex items-center justify-center shrink-0"
            :style="{ backgroundColor: profile?.avatar_color || '#3B66A8' }"
          >
            <img
              :src="getPoseSrc('card')"
              alt=""
              class="w-full h-full object-cover"
              @error="handlePoseError($event, 'card')"
            />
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

    <ProfileModal :open="showProfileModal" @close="showProfileModal = false" />
  </header>
</template>
