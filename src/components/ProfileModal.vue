<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from 'vue';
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

const props = defineProps<{
  open: boolean;
  initialTab?: 'profile' | 'skins' | 'stats';
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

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

const activeTab = ref<'profile' | 'skins' | 'stats'>(props.initialTab || 'skins');
const loading = ref(false);

const displayName = ref('');
const bio = ref('');
const avatarColor = ref('#3B66A8');
const friendGroup = ref('Bạn bè');
const saveLoading = ref(false);
const saveError = ref('');
const saveSuccess = ref('');

const previewSkinId = ref<SkinId>(activeSkinId.value);
const previewPose = ref<SkinPose>('card');
const equipLoading = ref(false);
const equipMessage = ref('');

const stats = ref<StudyStats>({
  chapters_completed: 0,
  total_attempts: 0,
  total_best_score: 0,
  total_questions_scored: 0,
  total_mastered_flashcards: 0,
});

const previewSkin = computed(() => resolveSkinById(previewSkinId.value));
const shownSkin = computed(() =>
  activeTab.value === 'skins' ? previewSkin.value : activeSkin.value
);
const shownPose = computed<SkinPose>(() =>
  activeTab.value === 'skins' ? previewPose.value : 'card'
);

const accuracyPercent = computed(() =>
  stats.value.total_questions_scored > 0
    ? Math.round((stats.value.total_best_score / stats.value.total_questions_scored) * 100)
    : 0
);
const studyLevel = computed(() => Math.max(1, 1 + Math.floor(stats.value.chapters_completed / 2)));
const levelProgress = computed(() => ((stats.value.chapters_completed % 2) / 2) * 100 || 18);

let previousHtmlOverflow = '';
let previousBodyOverflow = '';
let previousBodyPosition = '';
let previousBodyTop = '';
let previousBodyLeft = '';
let previousBodyRight = '';
let previousBodyWidth = '';
let previousBodyPaddingRight = '';
let lockedScrollY = 0;
let isScrollLocked = false;

function lockBackgroundScroll() {
  if (isScrollLocked || typeof document === 'undefined') return;
  lockedScrollY = window.scrollY || document.documentElement.scrollTop || 0;
  const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

  previousHtmlOverflow = document.documentElement.style.overflow;
  previousBodyOverflow = document.body.style.overflow;
  previousBodyPosition = document.body.style.position;
  previousBodyTop = document.body.style.top;
  previousBodyLeft = document.body.style.left;
  previousBodyRight = document.body.style.right;
  previousBodyWidth = document.body.style.width;
  previousBodyPaddingRight = document.body.style.paddingRight;

  document.documentElement.style.overflow = 'hidden';
  document.body.style.overflow = 'hidden';
  document.body.style.position = 'fixed';
  document.body.style.top = `-${lockedScrollY}px`;
  document.body.style.left = '0';
  document.body.style.right = '0';
  document.body.style.width = '100%';
  if (scrollbarWidth > 0) {
    document.body.style.paddingRight = `${scrollbarWidth}px`;
  }
  isScrollLocked = true;
}

function unlockBackgroundScroll() {
  if (!isScrollLocked || typeof document === 'undefined') return;
  document.documentElement.style.overflow = previousHtmlOverflow;
  document.body.style.overflow = previousBodyOverflow;
  document.body.style.position = previousBodyPosition;
  document.body.style.top = previousBodyTop;
  document.body.style.left = previousBodyLeft;
  document.body.style.right = previousBodyRight;
  document.body.style.width = previousBodyWidth;
  document.body.style.paddingRight = previousBodyPaddingRight;
  isScrollLocked = false;
  window.scrollTo(0, lockedScrollY);
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.open) {
    emit('close');
  }
}

async function hydrateData() {
  loading.value = true;
  saveError.value = '';
  saveSuccess.value = '';
  equipMessage.value = '';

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
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      if (props.initialTab) activeTab.value = props.initialTab;
      lockBackgroundScroll();
      window.addEventListener('keydown', onKeydown);
      hydrateData();
    } else {
      unlockBackgroundScroll();
      window.removeEventListener('keydown', onKeydown);
    }
  },
  { immediate: true }
);

onUnmounted(() => {
  unlockBackgroundScroll();
  window.removeEventListener('keydown', onKeydown);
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
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="open"
        id="profile-modal-backdrop"
        class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#1E242B]/45 backdrop-blur-sm overscroll-contain"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        @click.self="emit('close')"
      >
        <div
          id="profile-modal-card"
          class="relative w-full max-w-[940px] max-h-[90dvh] flex flex-col rounded-[28px] bg-[#FAFBF7] border border-[rgba(59,102,168,0.2)] shadow-[0_30px_80px_-20px_rgba(30,36,43,0.45)] overflow-hidden"
        >
          <!-- Editorial Atelier Top Bar -->
          <div class="shrink-0 px-5 sm:px-7 py-4 bg-white/90 border-b border-[rgba(59,102,168,0.12)] flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <span class="washi-tape px-3 py-1 rounded-sm font-mono text-[11px] font-semibold text-[#3B66A8] -rotate-1 shrink-0">
                ATELIER PROFILE
              </span>
              <h2 id="profile-modal-title" class="font-serif-display text-xl sm:text-2xl font-bold text-[#1E242B] truncate">
                {{ displayName || 'Học viên WithĐứcĐào' }}
              </h2>
            </div>

            <button
              id="profile-modal-close"
              type="button"
              @click="emit('close')"
              class="w-9 h-9 rounded-full bg-[#EEF3F8]/80 hover:bg-[#E2EAF4] text-[#1E242B] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label="Đóng cửa sổ hồ sơ"
            >
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          <!-- Modal Body (scrollable independently, overscroll-contain) -->
          <div class="flex-1 overflow-y-auto overscroll-contain">
            <div v-if="loading" class="py-16 text-center font-mono text-sm text-[#5A6570]">
              Đang tải hồ sơ &amp; kho Skin...
            </div>

            <div v-else class="grid grid-cols-1 md:grid-cols-12 min-h-[480px]">
              <!-- LEFT COLUMN: Editorial Chibi Showcase Pedestal -->
              <aside class="md:col-span-5 p-6 sm:p-7 bg-gradient-to-b from-[#EEF4FB]/90 via-[#F7FAFC] to-[#FAFBF7] border-b md:border-b-0 md:border-r border-[rgba(59,102,168,0.12)] flex flex-col justify-between gap-5">
                <div class="space-y-4">
                  <!-- Identity Strip -->
                  <div class="flex items-center justify-between gap-2">
                    <span
                      class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-mono font-semibold text-white shadow-xs"
                      :style="{ backgroundColor: avatarColor }"
                    >
                      Lv.{{ studyLevel }} · {{ friendGroup }}
                    </span>
                    <span
                      v-if="activeSkinId === shownSkin.id"
                      class="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#166534] border border-[#4B745D]/25 font-medium"
                    >
                      ✓ Đang mặc
                    </span>
                  </div>

                  <!-- Floating Chibi Stage -->
                  <div class="relative rounded-3xl bg-white/85 border border-[rgba(59,102,168,0.12)] p-5 flex flex-col items-center justify-center min-h-[230px] shadow-[0_14px_32px_-22px_rgba(59,102,168,0.35)]">
                    <svg class="absolute top-3 right-3 w-5 h-5 text-[#93C5FD]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
                    </svg>
                    <img
                      :key="`${shownSkin.id}-${shownPose}`"
                      :src="getPoseSrc(shownPose, shownSkin.id)"
                      :alt="shownSkin.name"
                      class="w-40 h-40 object-contain drop-shadow-[0_14px_18px_rgba(59,102,168,0.2)] transition-all duration-200"
                      @error="handlePoseError($event, shownPose, shownSkin.id)"
                    />
                    <div class="w-32 h-2.5 rounded-full bg-gradient-to-r from-[#BFDBFE]/70 via-[#93C5FD]/50 to-[#A7F3D0]/70 mt-1"></div>

                    <!-- Pose switcher when viewing Skins -->
                    <div v-if="activeTab === 'skins'" class="flex flex-wrap justify-center gap-1.5 mt-4">
                      <button
                        v-for="p in POSE_LABELS"
                        :key="p.key"
                        type="button"
                        @click="previewPose = p.key"
                        class="px-2.5 py-1 rounded-full text-[11px] font-mono font-medium border transition-colors cursor-pointer"
                        :class="
                          previewPose === p.key
                            ? 'bg-[#3B66A8] text-white border-[#3B66A8]'
                            : 'bg-white text-[#5A6570] border-[rgba(30,36,43,0.14)] hover:border-[#3B66A8]'
                        "
                      >
                        {{ p.label }}
                      </button>
                    </div>
                  </div>

                  <div class="text-center px-2">
                    <h3 class="font-serif-display text-xl font-bold text-[#1E242B]">
                      {{ shownSkin.name }}
                    </h3>
                    <p class="text-xs text-[#5A6570] mt-0.5 leading-relaxed">
                      {{ activeTab === 'skins' ? shownSkin.tagline : (bio || 'Chưa có châm ngôn — hãy viết vài dòng giới thiệu nhé!') }}
                    </p>
                  </div>
                </div>

                <!-- Compact 3-Metric Atelier Strip -->
                <div class="grid grid-cols-3 gap-2 pt-3 border-t border-[rgba(59,102,168,0.12)] text-center">
                  <div class="rounded-2xl bg-white/80 py-2 px-1 border border-[rgba(59,102,168,0.08)]">
                    <div class="font-serif-display text-lg font-bold text-[#3B66A8]">{{ stats.chapters_completed }}</div>
                    <div class="text-[10px] font-mono text-[#5A6570]">CHƯƠNG</div>
                  </div>
                  <div class="rounded-2xl bg-white/80 py-2 px-1 border border-[rgba(59,102,168,0.08)]">
                    <div class="font-serif-display text-lg font-bold text-[#4B745D]">{{ accuracyPercent }}%</div>
                    <div class="text-[10px] font-mono text-[#5A6570]">CHÍNH XÁC</div>
                  </div>
                  <div class="rounded-2xl bg-white/80 py-2 px-1 border border-[rgba(59,102,168,0.08)]">
                    <div class="font-serif-display text-lg font-bold text-[#B45309]">{{ stats.total_mastered_flashcards }}</div>
                    <div class="text-[10px] font-mono text-[#5A6570]">THẺ NHỚ</div>
                  </div>
                </div>
              </aside>

              <!-- RIGHT COLUMN: Tabs & Controls -->
              <section class="md:col-span-7 p-6 sm:p-7 flex flex-col">
                <!-- Clean Segmented Tab Switcher -->
                <div class="grid grid-cols-3 p-1 bg-[#EEF3F8]/80 border border-[rgba(59,102,168,0.12)] rounded-2xl mb-6" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    :aria-selected="activeTab === 'skins'"
                    @click="activeTab = 'skins'"
                    class="h-9 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer"
                    :class="activeTab === 'skins' ? 'bg-white text-[#1E242B] shadow-xs' : 'text-[#5A6570] hover:text-[#1E242B]'"
                  >
                    Kho Skin ({{ SKIN_CATALOG.length }})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    :aria-selected="activeTab === 'profile'"
                    @click="activeTab = 'profile'"
                    class="h-9 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer"
                    :class="activeTab === 'profile' ? 'bg-white text-[#1E242B] shadow-xs' : 'text-[#5A6570] hover:text-[#1E242B]'"
                  >
                    Hồ sơ
                  </button>
                  <button
                    type="button"
                    role="tab"
                    :aria-selected="activeTab === 'stats'"
                    @click="activeTab = 'stats'"
                    class="h-9 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer"
                    :class="activeTab === 'stats' ? 'bg-white text-[#1E242B] shadow-xs' : 'text-[#5A6570] hover:text-[#1E242B]'"
                  >
                    Thành tích
                  </button>
                </div>

                <!-- TAB: KHO SKIN -->
                <div v-if="activeTab === 'skins'" class="flex-1 flex flex-col justify-between space-y-5">
                  <div>
                    <div class="flex items-center justify-between gap-2 mb-3">
                      <p class="text-xs text-[#5A6570]">Chọn nguyên bộ Skin Đức Đào để xem trước &amp; áp dụng toàn web:</p>
                      <span class="font-mono text-[11px] font-semibold text-[#4B745D]">{{ SKIN_CATALOG.length }}/{{ SKIN_CATALOG.length }} Đã mở</span>
                    </div>

                    <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <button
                        v-for="skin in SKIN_CATALOG"
                        :key="skin.id"
                        type="button"
                        @click="previewSkinId = skin.id; equipMessage = ''"
                        class="group relative rounded-2xl p-3 border text-center transition-all cursor-pointer flex flex-col items-center bg-white"
                        :class="
                          previewSkinId === skin.id
                            ? 'border-[#3B66A8] ring-2 ring-[#3B66A8]/20 shadow-sm -translate-y-0.5'
                            : 'border-[rgba(30,36,43,0.12)] hover:border-[#3B66A8]/45'
                        "
                      >
                        <span
                          v-if="activeSkinId === skin.id"
                          class="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-[#4B745D] ring-2 ring-white"
                          title="Đang mặc"
                        ></span>

                        <div
                          class="w-16 h-16 rounded-2xl mb-2 flex items-center justify-center overflow-hidden p-1"
                          :style="{ backgroundColor: skin.accentBg }"
                        >
                          <img
                            :src="getPoseSrc('card', skin.id)"
                            :alt="skin.name"
                            class="w-full h-full object-contain group-hover:scale-105 transition-transform"
                            @error="handlePoseError($event, 'card', skin.id)"
                          />
                        </div>
                        <span class="font-serif-display text-xs font-bold text-[#1E242B] leading-tight">
                          {{ skin.name }}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div class="pt-3 border-t border-[rgba(59,102,168,0.12)] space-y-2">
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
                            ? 'Đang mặc bộ Skin này'
                            : `Trang bị "${previewSkin.name}"`
                      }}
                    </button>
                  </div>
                </div>

                <!-- TAB: HỒ SƠ -->
                <form v-else-if="activeTab === 'profile'" class="flex-1 flex flex-col justify-between space-y-4" @submit.prevent="handleSaveProfile">
                  <div class="space-y-4">
                    <div>
                      <label for="modal-prof-name" class="block text-xs font-mono uppercase tracking-wider text-[#5A6570] mb-1.5">Tên hiển thị (2–40 ký tự)</label>
                      <input
                        id="modal-prof-name"
                        v-model="displayName"
                        type="text"
                        minlength="2"
                        maxlength="40"
                        required
                        class="w-full h-11 px-4 rounded-xl border border-[rgba(30,36,43,0.16)] bg-white text-[15px]"
                      />
                    </div>

                    <div>
                      <div class="flex items-center justify-between mb-1.5">
                        <label for="modal-prof-bio" class="text-xs font-mono uppercase tracking-wider text-[#5A6570]">Châm ngôn học tập</label>
                        <span class="font-mono text-[11px] text-[#5A6570]">{{ bio.length }}/160</span>
                      </div>
                      <textarea
                        id="modal-prof-bio"
                        v-model="bio"
                        rows="3"
                        maxlength="160"
                        placeholder="Ví dụ: Ôn mỗi ngày 1 chương, không học đại!"
                        class="w-full p-3.5 rounded-xl border border-[rgba(30,36,43,0.16)] bg-white text-[15px] resize-none"
                      ></textarea>
                    </div>

                    <div>
                      <span class="block text-xs font-mono uppercase tracking-wider text-[#5A6570] mb-2">Màu chủ đạo</span>
                      <div class="flex flex-wrap items-center gap-2.5">
                        <button
                          v-for="hex in AVATAR_SWATCHES"
                          :key="hex"
                          type="button"
                          @click="avatarColor = hex"
                          class="w-8 h-8 rounded-full border-2 transition-transform cursor-pointer"
                          :class="avatarColor === hex ? 'scale-110 border-[#1E242B] ring-2 ring-[#3B66A8]/30' : 'border-white shadow-xs hover:scale-105'"
                          :style="{ backgroundColor: hex }"
                          :aria-label="`Chọn màu ${hex}`"
                        ></button>
                      </div>
                    </div>
                  </div>

                  <div class="pt-3 border-t border-[rgba(59,102,168,0.12)] space-y-2">
                    <p v-if="saveError" class="text-xs font-medium text-[#B91C1C]">{{ saveError }}</p>
                    <p v-if="saveSuccess" class="text-xs font-medium text-[#4B745D]">{{ saveSuccess }}</p>
                    <button
                      type="submit"
                      :disabled="saveLoading"
                      class="w-full h-11 rounded-full btn-pastel text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {{ saveLoading ? 'Đang lưu...' : 'Lưu thông tin hồ sơ' }}
                    </button>
                  </div>
                </form>

                <!-- TAB: THÀNH TÍCH -->
                <div v-else class="space-y-4">
                  <div class="rounded-2xl bg-white border border-[rgba(59,102,168,0.14)] p-4">
                    <div class="flex justify-between items-center text-xs font-mono text-[#5A6570] mb-2">
                      <span>CẤP ĐỘ HIỆN TẠI: <strong class="text-[#3B66A8]">LEVEL {{ studyLevel }}</strong></span>
                      <span>{{ Math.round(levelProgress) }}% tới Lv.{{ studyLevel + 1 }}</span>
                    </div>
                    <div class="w-full h-2.5 rounded-full bg-[#EEF3F8] overflow-hidden">
                      <div class="h-full rounded-full bg-gradient-to-r from-[#60A5FA] via-[#3B66A8] to-[#4B745D]" :style="{ width: `${levelProgress}%` }"></div>
                    </div>
                  </div>

                  <div class="grid grid-cols-2 gap-3.5">
                    <div class="rounded-2xl bg-white border border-[rgba(59,102,168,0.14)] p-4">
                      <p class="font-mono text-[11px] text-[#5A6570] mb-1">CHƯƠNG ĐÃ LÀM</p>
                      <p class="font-serif-display text-3xl font-bold text-[#3B66A8]">{{ stats.chapters_completed }}</p>
                    </div>
                    <div class="rounded-2xl bg-white border border-[rgba(75,116,93,0.2)] p-4">
                      <p class="font-mono text-[11px] text-[#5A6570] mb-1">TỔNG ĐIỂM QUIZ</p>
                      <p class="font-serif-display text-3xl font-bold text-[#4B745D]">
                        {{ stats.total_best_score }}<span class="text-base font-mono text-[#5A6570]">/{{ stats.total_questions_scored }}</span>
                      </p>
                    </div>
                    <div class="rounded-2xl bg-white border border-[rgba(180,83,9,0.2)] p-4">
                      <p class="font-mono text-[11px] text-[#5A6570] mb-1">LƯỢT LÀM BÀI</p>
                      <p class="font-serif-display text-3xl font-bold text-[#B45309]">{{ stats.total_attempts }}</p>
                    </div>
                    <div class="rounded-2xl bg-white border border-[rgba(124,58,237,0.2)] p-4">
                      <p class="font-mono text-[11px] text-[#5A6570] mb-1">FLASHCARD ĐÃ THUỘC</p>
                      <p class="font-serif-display text-3xl font-bold text-[#6D28D9]">{{ stats.total_mastered_flashcards }}</p>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 200ms ease;
}
.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
