<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import AppHeader from '../components/AppHeader.vue';
import AppFooter from '../components/AppFooter.vue';
import ParallaxSky from '../components/ParallaxSky.vue';
import {
  getSession,
  getMyProfile,
  updateMyProfile,
  getMyStudyStats,
  profileState,
  type StudyStats,
} from '../services/authService';
import {
  SKIN_CATALOG,
  resolveSkinById,
  type SkinId,
  type SkinPose,
} from '../lib/skinCatalog';
import { useSkinStore } from '../stores/skinStore';

const AVATAR_SWATCHES = [
  '#3B66A8',
  '#4B745D',
  '#B45309',
  '#0E7490',
  '#9F1239',
  '#7C3AED',
];

const POSE_LABELS: Array<{ key: SkinPose; label: string }> = [
  { key: 'card', label: 'Chân dung' },
  { key: 'hi', label: 'Vẫy chào' },
  { key: 'walk', label: 'Đi bộ' },
  { key: 'study', label: 'Học bài' },
  { key: 'peek', label: 'Ngó đầu' },
];

const { activeSkinId, activeSkin, getPoseSrc, handlePoseError } = useSkinStore();

const activeTab = ref<'profile' | 'skins' | 'stats'>('profile');
const loading = ref(true);

// Profile form fields
const displayName = ref('');
const bio = ref('');
const avatarColor = ref('#3B66A8');
const friendGroup = ref('Bạn bè');
const saveLoading = ref(false);
const saveError = ref('');
const saveSuccess = ref('');

// Skin switcher state
const previewSkinId = ref<SkinId>(activeSkinId.value);
const previewPose = ref<SkinPose>('card');
const equipLoading = ref(false);
const equipMessage = ref('');

// Study stats
const stats = ref<StudyStats>({
  chapters_completed: 0,
  total_attempts: 0,
  total_best_score: 0,
  total_questions_scored: 0,
  total_mastered_flashcards: 0,
});

const previewSkin = computed(() => resolveSkinById(previewSkinId.value));
const accuracyPercent = computed(() =>
  stats.value.total_questions_scored > 0
    ? Math.round((stats.value.total_best_score / stats.value.total_questions_scored) * 100)
    : 0
);
const studyLevel = computed(() => Math.max(1, 1 + Math.floor(stats.value.chapters_completed / 2)));
const levelProgress = computed(() => ((stats.value.chapters_completed % 2) / 2) * 100 || 15);

onMounted(async () => {
  const session = await getSession();
  if (session?.user) {
    const [profile, studyStats] = await Promise.all([
      getMyProfile(session.user.id),
      getMyStudyStats(),
    ]);
    if (profile) {
      displayName.value = profile.display_name;
      bio.value = profile.bio;
      avatarColor.value = profile.avatar_color;
      friendGroup.value = profile.friend_group;
      previewSkinId.value = profile.equipped_skin_id;
    }
    stats.value = studyStats;
  }
  loading.value = false;
});

async function handleSaveProfile() {
  saveError.value = '';
  saveSuccess.value = '';
  saveLoading.value = true;

  const res = await updateMyProfile({
    display_name: displayName.value,
    bio: bio.value,
    avatar_color: avatarColor.value,
    equipped_skin_id: activeSkinId.value,
  });

  saveLoading.value = false;
  if (!res.ok) {
    saveError.value = res.message || 'Không thể lưu hồ sơ.';
    return;
  }
  if (res.profile) {
    displayName.value = res.profile.display_name;
    bio.value = res.profile.bio;
    avatarColor.value = res.profile.avatar_color;
  }
  saveSuccess.value = '✓ Đã lưu hồ sơ lên Supabase!';
}

async function handleEquipSkin() {
  equipMessage.value = '';
  equipLoading.value = true;
  const currentName = (profileState.value?.display_name || displayName.value || 'Học viên').trim();
  const currentBio = profileState.value?.bio ?? bio.value ?? '';
  const currentColor = profileState.value?.avatar_color || avatarColor.value || '#3B66A8';

  const res = await updateMyProfile({
    display_name: currentName,
    bio: currentBio,
    avatar_color: currentColor,
    equipped_skin_id: previewSkinId.value,
  });

  equipLoading.value = false;
  if (!res.ok) {
    equipMessage.value = res.message || 'Không thể trang bị Skin lúc này.';
    return;
  }
  equipMessage.value = `✓ Đã trang bị "${previewSkin.value.name}" cho toàn web!`;
}
</script>

<template>
  <div class="min-h-[100dvh] flex flex-col">
    <ParallaxSky variant="subpage" />
    <AppHeader />

    <main class="relative z-10 flex-1 fluid-wrap py-8 md:py-12">
      <div v-if="loading" class="py-12 text-center font-mono text-sm text-[#5A6570]">
        Đang tải hồ sơ &amp; kho Skin...
      </div>

      <!-- Cozy Pastel Gingham Notebook Window (inspired by Reference Images 1 & 2) -->
      <div v-else class="max-w-[1060px] mx-auto">
        <div class="notebook-window rounded-[28px] border-2 border-[#93C5FD]/60 bg-white/95 shadow-[0_24px_60px_-28px_rgba(59,102,168,0.3)] overflow-hidden">
          <!-- Gingham Pastel Window Bar -->
          <div class="gingham-bar px-4 sm:px-6 py-3.5 border-b border-[#93C5FD]/40 flex flex-wrap items-center justify-between gap-3">
            <div class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/95 border border-dashed border-[#3B66A8]/40 font-mono text-xs text-[#3B66A8] shadow-xs">
              <span class="w-2 h-2 rounded-full bg-[#4B745D]"></span>
              <span>withducdao · {{ displayName || 'học viên' }}</span>
            </div>

            <div class="flex items-center gap-2">
              <span class="px-3 py-1 rounded-full bg-white/90 border border-[#3B66A8]/20 font-mono text-[11px] font-semibold text-[#3B66A8]">
                Lv.{{ studyLevel }} · {{ friendGroup }}
              </span>
              <RouterLink
                to="/"
                class="h-8 px-3.5 rounded-full bg-white/95 border border-dashed border-[#3B66A8]/35 text-xs font-semibold text-[#1E242B] hover:border-[#3B66A8] inline-flex items-center no-underline transition-colors"
              >
                ← Trang chủ
              </RouterLink>
            </div>
          </div>

          <!-- Folder Tabs Strip -->
          <div class="bg-[#EEF3F8]/70 px-4 sm:px-6 pt-3 flex flex-wrap items-end gap-2 border-b border-[rgba(59,102,168,0.14)]" role="tablist">
            <button
              type="button"
              role="tab"
              :aria-selected="activeTab === 'profile'"
              @click="activeTab = 'profile'"
              class="folder-tab px-5 h-10 rounded-t-2xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all cursor-pointer"
              :class="activeTab === 'profile' ? 'bg-white text-[#1E242B] border-t border-x border-[rgba(59,102,168,0.18)] -mb-px' : 'text-[#5A6570] hover:text-[#1E242B]'"
            >
              <svg class="w-4 h-4 text-[#3B66A8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <span>Hồ sơ</span>
            </button>

            <button
              type="button"
              role="tab"
              :aria-selected="activeTab === 'skins'"
              @click="activeTab = 'skins'"
              class="folder-tab px-5 h-10 rounded-t-2xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all cursor-pointer"
              :class="activeTab === 'skins' ? 'bg-white text-[#1E242B] border-t border-x border-[rgba(59,102,168,0.18)] -mb-px' : 'text-[#5A6570] hover:text-[#1E242B]'"
            >
              <svg class="w-4 h-4 text-[#B45309]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" />
              </svg>
              <span>Kho Skin ({{ SKIN_CATALOG.length }}/{{ SKIN_CATALOG.length }})</span>
            </button>

            <button
              type="button"
              role="tab"
              :aria-selected="activeTab === 'stats'"
              @click="activeTab = 'stats'"
              class="folder-tab px-5 h-10 rounded-t-2xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all cursor-pointer"
              :class="activeTab === 'stats' ? 'bg-white text-[#1E242B] border-t border-x border-[rgba(59,102,168,0.18)] -mb-px' : 'text-[#5A6570] hover:text-[#1E242B]'"
            >
              <svg class="w-4 h-4 text-[#4B745D]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z" />
              </svg>
              <span>Thành tích</span>
            </button>
          </div>

          <!-- TAB 1: PROFILE INFO & EDIT -->
          <div v-if="activeTab === 'profile'" class="p-6 sm:p-9 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <!-- Left Mascot Card -->
            <div class="md:col-span-4 flex flex-col items-center text-center space-y-4 md:border-r md:border-dashed md:border-[rgba(59,102,168,0.2)] md:pr-6">
              <div
                class="w-40 h-40 rounded-full p-2 border-2 border-dashed border-[#3B66A8]/45 shadow-sm flex items-center justify-center overflow-hidden"
                :style="{ backgroundColor: `${avatarColor}18` }"
              >
                <img
                  :src="getPoseSrc('card')"
                  :alt="activeSkin.name"
                  class="w-full h-full object-contain"
                  @error="handlePoseError($event, 'card')"
                />
              </div>

              <div>
                <span class="inline-block font-mono text-[11px] px-3 py-1 rounded-full bg-[#EEF3F8] text-[#3B66A8] font-semibold mb-1.5">
                  {{ activeSkin.name }}
                </span>
                <p class="font-serif-display text-2xl font-bold text-[#1E242B]">{{ displayName || 'Học viên' }}</p>
                <p class="text-xs font-mono text-[#5A6570]">Nhóm: {{ friendGroup }}</p>
              </div>

              <div class="w-full space-y-2.5 pt-1">
                <button
                  type="button"
                  @click="activeTab = 'skins'"
                  class="w-full h-10 rounded-full bg-[#EEF3F8] hover:bg-[#E0EAF5] border border-dashed border-[#3B66A8]/45 text-xs font-semibold text-[#3B66A8] cursor-pointer transition-colors"
                >
                  Đổi Skin Chibi Đức Đào →
                </button>
                <button
                  type="button"
                  @click="activeTab = 'stats'"
                  class="w-full h-10 rounded-full bg-[#ECFDF5] hover:bg-[#DCFCE7] border border-dashed border-[#4B745D]/45 text-xs font-semibold text-[#166534] cursor-pointer transition-colors"
                >
                  Xem bảng thành tích →
                </button>
              </div>
            </div>

            <!-- Right Edit Form -->
            <form class="md:col-span-8 space-y-5" @submit.prevent="handleSaveProfile">
              <div>
                <h1 class="font-serif-display text-2xl sm:text-3xl font-bold text-[#1E242B]">
                  Chỉnh sửa Hồ sơ
                </h1>
                <p class="text-sm text-[#5A6570]">
                  Tên hiển thị và màu đại diện của bạn sẽ xuất hiện trên bảng xếp hạng bạn bè.
                </p>
              </div>

              <div>
                <label for="prof-name" class="block text-sm font-medium text-[#1E242B] mb-1.5">Tên hiển thị (2–40 ký tự)</label>
                <input
                  id="prof-name"
                  v-model="displayName"
                  type="text"
                  minlength="2"
                  maxlength="40"
                  required
                  class="w-full h-11 px-4 rounded-xl border border-[rgba(30,36,43,0.18)] bg-white text-[15px]"
                />
              </div>

              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <label for="prof-bio" class="text-sm font-medium text-[#1E242B]">Châm ngôn / Bio</label>
                  <span class="font-mono text-[11px] text-[#5A6570]">{{ bio.length }}/160</span>
                </div>
                <textarea
                  id="prof-bio"
                  v-model="bio"
                  rows="3"
                  maxlength="160"
                  placeholder="Ví dụ: Ôn mỗi ngày 1 chương, không học đại!"
                  class="w-full p-3.5 rounded-xl border border-[rgba(30,36,43,0.18)] bg-white text-[15px] resize-none"
                ></textarea>
              </div>

              <div>
                <span class="block text-sm font-medium text-[#1E242B] mb-2">Màu chủ đạo Avatar</span>
                <div class="flex flex-wrap items-center gap-2.5">
                  <button
                    v-for="hex in AVATAR_SWATCHES"
                    :key="hex"
                    type="button"
                    @click="avatarColor = hex"
                    class="w-9 h-9 rounded-full border-2 transition-transform cursor-pointer"
                    :class="avatarColor === hex ? 'scale-110 border-[#1E242B] ring-2 ring-[#3B66A8]/30' : 'border-white shadow-xs hover:scale-105'"
                    :style="{ backgroundColor: hex }"
                    :aria-label="`Chọn màu ${hex}`"
                  ></button>
                </div>
              </div>

              <p v-if="saveError" class="text-xs font-medium text-[#B91C1C]">{{ saveError }}</p>
              <p v-if="saveSuccess" class="text-xs font-medium text-[#4B745D]">{{ saveSuccess }}</p>

              <div class="pt-2">
                <button
                  type="submit"
                  :disabled="saveLoading"
                  class="h-11 px-7 rounded-full btn-pastel text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {{ saveLoading ? 'Đang lưu...' : 'Lưu hồ sơ' }}
                </button>
              </div>
            </form>
          </div>

          <!-- TAB 2: FULL-SET SKIN SWITCHER (Inspired by Reference Image 2) -->
          <div v-else-if="activeTab === 'skins'" class="p-6 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            <!-- Left: Skin Grid -->
            <div class="lg:col-span-7 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 class="font-serif-display text-2xl font-bold text-[#1E242B]">Bộ sưu tập Chibi Đức Đào</h2>
                  <p class="text-xs text-[#5A6570]">Chọn 1 bộ để thay đổi toàn bộ Chibi trên trang chủ và lộ trình học.</p>
                </div>
                <span class="font-mono text-xs font-semibold px-3 py-1 rounded-full bg-[#ECFDF5] text-[#166534] border border-[#4B745D]/25">
                  Đã mở: {{ SKIN_CATALOG.length }}/{{ SKIN_CATALOG.length }}
                </span>
              </div>

              <div class="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                <button
                  v-for="skin in SKIN_CATALOG"
                  :key="skin.id"
                  type="button"
                  @click="previewSkinId = skin.id; equipMessage = ''"
                  class="skin-card group relative rounded-2xl p-3 border-2 text-left transition-all cursor-pointer flex flex-col items-center"
                  :class="
                    previewSkinId === skin.id
                      ? 'border-[#3B66A8] bg-[#EEF3F8]/70 shadow-sm -translate-y-0.5'
                      : 'border-[rgba(30,36,43,0.12)] bg-white hover:border-[#3B66A8]/45'
                  "
                >
                  <span
                    v-if="activeSkinId === skin.id"
                    class="absolute top-2 right-2 font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#4B745D] text-white"
                  >
                    Đang mặc
                  </span>

                  <div
                    class="w-24 h-24 rounded-2xl mb-2.5 flex items-center justify-center overflow-hidden p-1.5"
                    :style="{ backgroundColor: skin.accentBg }"
                  >
                    <img
                      :src="getPoseSrc('card', skin.id)"
                      :alt="skin.name"
                      class="w-full h-full object-contain group-hover:scale-105 transition-transform"
                      @error="handlePoseError($event, 'card', skin.id)"
                    />
                  </div>

                  <p class="font-serif-display text-sm font-bold text-[#1E242B] text-center leading-snug">
                    {{ skin.name }}
                  </p>
                </button>
              </div>
            </div>

            <!-- Right: Live Chibi Preview Stage -->
            <div class="lg:col-span-5 rounded-3xl border border-[rgba(59,102,168,0.18)] bg-gradient-to-b from-[#EEF3F8] via-[#FAFBF7] to-white p-5 sm:p-6 text-center space-y-4">
              <div class="flex items-center justify-between gap-2">
                <span class="font-mono text-[11px] uppercase tracking-wider text-[#3B66A8] font-semibold">
                  XEM TRƯỚC SKIN
                </span>
                <span
                  v-if="activeSkinId === previewSkin.id"
                  class="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#166534] font-semibold"
                >
                  ✓ Đang trang bị
                </span>
              </div>

              <!-- Preview Character Stage -->
              <div class="relative py-4 flex flex-col items-center justify-center min-h-[210px]">
                <img
                  :key="`${previewSkin.id}-${previewPose}`"
                  :src="getPoseSrc(previewPose, previewSkin.id)"
                  :alt="`${previewSkin.name} - ${previewPose}`"
                  class="w-40 h-40 object-contain drop-shadow-[0_14px_18px_rgba(59,102,168,0.2)] transition-all"
                  @error="handlePoseError($event, previewPose, previewSkin.id)"
                />
                <!-- Cute pastel book pedestal -->
                <div class="w-36 h-3 rounded-full bg-gradient-to-r from-[#93C5FD]/60 via-[#60A5FA]/50 to-[#A7F3D0]/60 -mt-1"></div>
              </div>

              <!-- Pose Switcher Pills -->
              <div class="flex flex-wrap justify-center gap-1.5">
                <button
                  v-for="p in POSE_LABELS"
                  :key="p.key"
                  type="button"
                  @click="previewPose = p.key"
                  class="px-3 py-1 rounded-full text-[11px] font-mono font-medium border transition-colors cursor-pointer"
                  :class="
                    previewPose === p.key
                      ? 'bg-[#3B66A8] text-white border-[#3B66A8]'
                      : 'bg-white text-[#5A6570] border-[rgba(30,36,43,0.14)] hover:border-[#3B66A8]'
                  "
                >
                  {{ p.label }}
                </button>
              </div>

              <div>
                <h3 class="font-serif-display text-xl font-bold text-[#1E242B]">{{ previewSkin.name }}</h3>
                <p class="text-xs text-[#5A6570] mt-1">{{ previewSkin.tagline }}</p>
              </div>

              <p v-if="equipMessage" class="text-xs font-medium text-[#4B745D]">{{ equipMessage }}</p>

              <button
                type="button"
                :disabled="equipLoading || activeSkinId === previewSkin.id"
                @click="handleEquipSkin"
                class="w-full h-11 rounded-full btn-pastel text-white text-sm font-semibold cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
              >
                {{
                  equipLoading
                    ? 'Đang trang bị...'
                    : activeSkinId === previewSkin.id
                      ? 'Đang mặc bộ này'
                      : 'Trang bị Skin này'
                }}
              </button>
            </div>
          </div>

          <!-- TAB 3: STUDY STATS -->
          <div v-else class="p-6 sm:p-9 space-y-6">
            <div class="flex flex-wrap items-center justify-between gap-4 bg-[#FAFBF7] border border-dashed border-[#3B66A8]/30 rounded-2xl p-5">
              <div class="flex items-center gap-4">
                <div class="w-14 h-14 rounded-2xl bg-[#EEF3F8] flex items-center justify-center overflow-hidden p-1">
                  <img
                    :src="getPoseSrc('study')"
                    alt=""
                    class="w-full h-full object-contain"
                    @error="handlePoseError($event, 'study')"
                  />
                </div>
                <div>
                  <span class="font-mono text-xs text-[#3B66A8] font-semibold">CẤP ĐỘ HỌC TẬP</span>
                  <h2 class="font-serif-display text-2xl font-bold text-[#1E242B]">
                    Level {{ studyLevel }} · {{ displayName || 'Học viên' }}
                  </h2>
                </div>
              </div>
              <div class="w-full sm:w-56">
                <div class="flex justify-between font-mono text-[11px] text-[#5A6570] mb-1.5">
                  <span>TIẾN TỚI LEVEL {{ studyLevel + 1 }}</span>
                  <span>{{ Math.round(levelProgress) }}%</span>
                </div>
                <div class="w-full h-2.5 rounded-full bg-[#EEF3F8] overflow-hidden">
                  <div class="h-full rounded-full bg-gradient-to-r from-[#60A5FA] to-[#4B745D]" :style="{ width: `${levelProgress}%` }"></div>
                </div>
              </div>
            </div>

            <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div class="rounded-2xl bg-[#EEF3F8]/75 border border-[#3B66A8]/15 p-5">
                <p class="font-mono text-xs text-[#5A6570] mb-1">CHƯƠNG ĐÃ LÀM</p>
                <p class="font-serif-display text-4xl font-bold text-[#3B66A8]">{{ stats.chapters_completed }}</p>
              </div>
              <div class="rounded-2xl bg-[#ECFDF5]/85 border border-[#4B745D]/20 p-5">
                <p class="font-mono text-xs text-[#5A6570] mb-1">TỔNG ĐIỂM QUIZ</p>
                <p class="font-serif-display text-4xl font-bold text-[#4B745D]">
                  {{ stats.total_best_score }}<span class="text-lg font-mono text-[#5A6570]">/{{ stats.total_questions_scored }}</span>
                </p>
              </div>
              <div class="rounded-2xl bg-[#FEF3C7]/75 border border-[#D97706]/20 p-5">
                <p class="font-mono text-xs text-[#5A6570] mb-1">ĐỘ CHÍNH XÁC</p>
                <p class="font-serif-display text-4xl font-bold text-[#B45309]">{{ accuracyPercent }}%</p>
              </div>
              <div class="rounded-2xl bg-[#F3E8FF]/75 border border-[#7C3AED]/20 p-5">
                <p class="font-mono text-xs text-[#5A6570] mb-1">FLASHCARD ĐÃ THUỘC</p>
                <p class="font-serif-display text-4xl font-bold text-[#6D28D9]">{{ stats.total_mastered_flashcards }}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>

    <AppFooter />
  </div>
</template>

<style scoped>
.gingham-bar {
  background-color: #fef9c3;
  background-image:
    linear-gradient(90deg, rgba(147, 197, 253, 0.25) 50%, transparent 50%),
    linear-gradient(rgba(147, 197, 253, 0.25) 50%, transparent 50%);
  background-size: 24px 24px;
}
</style>
