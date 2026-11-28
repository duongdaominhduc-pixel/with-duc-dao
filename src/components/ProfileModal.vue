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
  initialTab?: 'skins' | 'profile' | 'stats';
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

const activeTab = ref<'skins' | 'profile' | 'stats'>(props.initialTab || 'skins');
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
const levelProgress = computed(() => ((stats.value.chapters_completed % 2) / 2) * 100 || 22);

// 5-axis SVG Pentagon Radar values (0.25 .. 1.0)
const radarMetrics = computed(() => {
  const ch = Math.min(1, Math.max(0.28, stats.value.chapters_completed / 8));
  const acc = Math.min(1, Math.max(0.28, accuracyPercent.value / 100));
  const att = Math.min(1, Math.max(0.28, stats.value.total_attempts / 10));
  const fc = Math.min(1, Math.max(0.28, stats.value.total_mastered_flashcards / 20));
  const lv = Math.min(1, Math.max(0.32, studyLevel.value / 5));
  return [
    { label: 'Chương', val: ch },
    { label: 'Chính xác', val: acc },
    { label: 'Chăm chỉ', val: att },
    { label: 'Thẻ nhớ', val: fc },
    { label: 'Cấp độ', val: lv },
  ];
});

function buildPentagonPoints(scales: number[], radius = 54, cx = 75, cy = 72): string {
  return scales
    .map((s, i) => {
      const angle = (-Math.PI / 2) + (i * 2 * Math.PI) / 5;
      const x = cx + Math.cos(angle) * radius * s;
      const y = cy + Math.sin(angle) * radius * s;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

const radarDataPoints = computed(() =>
  buildPentagonPoints(radarMetrics.value.map((m) => m.val))
);

function cycleSkin(delta: number) {
  const idx = SKIN_CATALOG.findIndex((s) => s.id === previewSkinId.value);
  const nextIdx = (idx + delta + SKIN_CATALOG.length) % SKIN_CATALOG.length;
  previewSkinId.value = SKIN_CATALOG[nextIdx].id;
  equipMessage.value = '';
}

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
        class="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-[#1E242B]/50 backdrop-blur-md overscroll-contain"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        @click.self="emit('close')"
      >
        <div
          id="profile-modal-card"
          class="showcase-shell relative w-full max-w-[1040px] max-h-[92dvh] flex flex-col rounded-[30px] border border-white/70 shadow-[0_32px_90px_-20px_rgba(30,36,43,0.55)] overflow-hidden"
        >
          <!-- Top Navigation Strip (like Character Showcase Header) -->
          <header class="relative z-20 shrink-0 px-4 sm:px-7 py-3.5 bg-white/75 backdrop-blur-md border-b border-[rgba(59,102,168,0.12)] flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-1.5 sm:gap-2" role="tablist">
              <button
                type="button"
                role="tab"
                :aria-selected="activeTab === 'skins'"
                @click="activeTab = 'skins'"
                class="px-4 h-9 rounded-full font-mono text-xs font-bold tracking-wider uppercase transition-all cursor-pointer"
                :class="
                  activeTab === 'skins'
                    ? 'bg-[#3B66A8] text-white shadow-[0_6px_16px_-6px_rgba(59,102,168,0.65)]'
                    : 'text-[#5A6570] hover:text-[#1E242B] hover:bg-white/70'
                "
              >
                KHO SKIN
              </button>
              <button
                type="button"
                role="tab"
                :aria-selected="activeTab === 'profile'"
                @click="activeTab = 'profile'"
                class="px-4 h-9 rounded-full font-mono text-xs font-bold tracking-wider uppercase transition-all cursor-pointer"
                :class="
                  activeTab === 'profile'
                    ? 'bg-[#3B66A8] text-white shadow-[0_6px_16px_-6px_rgba(59,102,168,0.65)]'
                    : 'text-[#5A6570] hover:text-[#1E242B] hover:bg-white/70'
                "
              >
                HỒ SƠ
              </button>
              <button
                type="button"
                role="tab"
                :aria-selected="activeTab === 'stats'"
                @click="activeTab = 'stats'"
                class="px-4 h-9 rounded-full font-mono text-xs font-bold tracking-wider uppercase transition-all cursor-pointer"
                :class="
                  activeTab === 'stats'
                    ? 'bg-[#3B66A8] text-white shadow-[0_6px_16px_-6px_rgba(59,102,168,0.65)]'
                    : 'text-[#5A6570] hover:text-[#1E242B] hover:bg-white/70'
                "
              >
                THÀNH TÍCH
              </button>
            </div>

            <div class="flex items-center gap-2.5 ml-auto">
              <span
                class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-mono font-semibold text-white shadow-xs"
                :style="{ backgroundColor: avatarColor }"
              >
                LV.{{ studyLevel }} · {{ friendGroup }}
              </span>
              <button
                id="profile-modal-close"
                type="button"
                @click="emit('close')"
                class="w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-[rgba(59,102,168,0.18)] text-[#1E242B] flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
                aria-label="Đóng cửa sổ hồ sơ"
              >
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </header>

          <!-- Main 3-Zone Hero Showcase Body -->
          <div class="relative z-10 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-7">
            <div v-if="loading" class="py-20 text-center font-mono text-sm text-[#5A6570]">
              Đang tải sân khấu Hồ sơ &amp; Skin...
            </div>

            <div v-else class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center min-h-[460px]">
              <!-- ZONE 1 (LEFT): Identity + Study Radar Chart -->
              <div class="lg:col-span-3 space-y-5 order-2 lg:order-1">
                <div>
                  <span class="inline-block font-mono text-[10px] tracking-widest uppercase px-2.5 py-0.5 rounded-full bg-white/85 text-[#3B66A8] border border-[#3B66A8]/20 mb-2">
                    {{ friendGroup }}
                  </span>
                  <h2 id="profile-modal-title" class="font-serif-display text-3xl sm:text-4xl font-extrabold text-[#1E242B] leading-none tracking-tight break-words">
                    {{ displayName || 'ĐỨC ĐÀO' }}
                  </h2>
                  <p class="font-mono text-xs font-semibold text-[#3B66A8] mt-1.5 uppercase tracking-wide">
                    {{ shownSkin.name }}
                  </p>
                </div>

                <!-- Study Skill Bar -->
                <div class="bg-white/75 backdrop-blur-sm rounded-2xl p-3.5 border border-white shadow-xs">
                  <div class="flex items-center justify-between font-mono text-[11px] font-bold text-[#1E242B] mb-1.5">
                    <span>ĐỘ CHÍNH XÁC</span>
                    <span class="text-[#3B66A8]">{{ accuracyPercent }}%</span>
                  </div>
                  <div class="w-full h-2 rounded-full bg-[#DCE6F2] overflow-hidden">
                    <div
                      class="h-full rounded-full bg-gradient-to-r from-[#60A5FA] via-[#3B66A8] to-[#4B745D] transition-all duration-500"
                      :style="{ width: `${Math.max(8, accuracyPercent)}%` }"
                    ></div>
                  </div>
                </div>

                <!-- Pentagon Study Radar Chart (inspired by YENA reference) -->
                <div class="bg-white/75 backdrop-blur-sm rounded-2xl p-3.5 border border-white shadow-xs flex flex-col items-center">
                  <span class="font-mono text-[10px] uppercase tracking-widest text-[#5A6570] mb-1">
                    CHỈ SỐ HỌC TẬP
                  </span>
                  <svg viewBox="0 0 150 144" class="w-full max-w-[175px] overflow-visible" aria-hidden="true">
                    <!-- Concentric pentagon grids -->
                    <polygon
                      v-for="scale in [1, 0.68, 0.36]"
                      :key="scale"
                      :points="buildPentagonPoints([scale, scale, scale, scale, scale])"
                      fill="none"
                      stroke="#93C5FD"
                      stroke-opacity="0.55"
                      stroke-width="1"
                    />
                    <!-- Data polygon -->
                    <polygon
                      :points="radarDataPoints"
                      fill="rgba(59, 102, 168, 0.28)"
                      stroke="#3B66A8"
                      stroke-width="2"
                      stroke-linejoin="round"
                    />
                    <!-- Axis Labels -->
                    <text x="75" y="10" text-anchor="middle" class="fill-[#1E242B] font-mono text-[8px] font-semibold">CHƯƠNG</text>
                    <text x="139" y="54" text-anchor="start" class="fill-[#1E242B] font-mono text-[8px] font-semibold">ĐÚNG</text>
                    <text x="115" y="133" text-anchor="middle" class="fill-[#1E242B] font-mono text-[8px] font-semibold">CHĂM</text>
                    <text x="35" y="133" text-anchor="middle" class="fill-[#1E242B] font-mono text-[8px] font-semibold">THẺ</text>
                    <text x="11" y="54" text-anchor="end" class="fill-[#1E242B] font-mono text-[8px] font-semibold">LV.{{ studyLevel }}</text>
                  </svg>
                </div>
              </div>

              <!-- ZONE 2 (CENTER): Full-Height Hero Chibi Spotlight -->
              <div class="lg:col-span-5 relative flex flex-col items-center justify-center order-1 lg:order-2 py-2">
                <!-- Giant Subtle Watermark Behind Character (like ERIN / SELECT ITEM) -->
                <div
                  class="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
                  aria-hidden="true"
                >
                  <span class="font-serif-display font-extrabold text-[64px] sm:text-[84px] leading-none tracking-tight text-[#3B66A8]/[0.08] uppercase -rotate-6 text-center">
                    ĐỨC ĐÀO
                  </span>
                </div>

                <!-- Glowing Vertical Portal Card Behind Chibi -->
                <div class="relative w-full max-w-[330px] rounded-[28px] bg-gradient-to-b from-white/85 via-[#EFF6FF]/75 to-white/90 border-2 border-white shadow-[0_24px_50px_-24px_rgba(59,102,168,0.4)] px-4 pt-6 pb-5 flex flex-col items-center">
                  <!-- Active Badge -->
                  <div class="w-full flex items-center justify-between mb-2">
                    <span class="font-mono text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#EEF3F8] text-[#3B66A8]">
                      {{ shownPose.toUpperCase() }}
                    </span>
                    <span
                      v-if="activeSkinId === shownSkin.id"
                      class="font-mono text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#166534]"
                    >
                      ✓ ĐANG MẶC
                    </span>
                  </div>

                  <!-- Left / Right Cycle Arrows + Chibi Character -->
                  <div class="relative w-full flex items-center justify-center min-h-[260px] sm:min-h-[300px]">
                    <button
                      v-if="activeTab === 'skins'"
                      type="button"
                      @click="cycleSkin(-1)"
                      class="absolute left-0 z-10 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-[rgba(59,102,168,0.2)] text-[#3B66A8] font-bold flex items-center justify-center shadow-xs cursor-pointer transition-transform hover:scale-110"
                      aria-label="Skin trước"
                    >
                      ‹
                    </button>

                    <img
                      :key="`${shownSkin.id}-${shownPose}`"
                      :src="getPoseSrc(shownPose, shownSkin.id)"
                      :alt="shownSkin.name"
                      class="h-[245px] sm:h-[285px] w-auto max-w-[230px] object-contain drop-shadow-[0_18px_22px_rgba(59,102,168,0.28)] transition-all duration-200"
                      @error="handlePoseError($event, shownPose, shownSkin.id)"
                    />

                    <button
                      v-if="activeTab === 'skins'"
                      type="button"
                      @click="cycleSkin(1)"
                      class="absolute right-0 z-10 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-[rgba(59,102,168,0.2)] text-[#3B66A8] font-bold flex items-center justify-center shadow-xs cursor-pointer transition-transform hover:scale-110"
                      aria-label="Skin tiếp theo"
                    >
                      ›
                    </button>
                  </div>

                  <!-- Soft Floor Glow -->
                  <div class="w-40 h-3 rounded-full bg-gradient-to-r from-[#93C5FD]/60 via-[#3B66A8]/35 to-[#6EE7B7]/60 -mt-1 mb-3"></div>

                  <!-- Pose Selector Pills -->
                  <div class="flex flex-wrap justify-center gap-1.5">
                    <button
                      v-for="p in POSE_LABELS"
                      :key="p.key"
                      type="button"
                      @click="previewPose = p.key; activeTab = 'skins'"
                      class="px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold border transition-colors cursor-pointer"
                      :class="
                        shownPose === p.key && activeTab === 'skins'
                          ? 'bg-[#3B66A8] text-white border-[#3B66A8]'
                          : 'bg-white/90 text-[#5A6570] border-[rgba(30,36,43,0.12)] hover:border-[#3B66A8]'
                      "
                    >
                      {{ p.label }}
                    </button>
                  </div>
                </div>
              </div>

              <!-- ZONE 3 (RIGHT): Dynamic Panel per Tab -->
              <div class="lg:col-span-4 order-3 flex flex-col justify-between gap-4">
                <!-- TAB 1: KHO SKIN (Hex/Portrait Selector + Speech Bubble + Equip CTA) -->
                <template v-if="activeTab === 'skins'">
                  <div class="bg-white/80 backdrop-blur-sm rounded-2xl p-4 border border-white shadow-xs">
                    <div class="flex items-center justify-between mb-3">
                      <span class="font-mono text-[11px] font-bold uppercase tracking-wider text-[#3B66A8]">
                        CHỌN BỘ SKIN ({{ SKIN_CATALOG.length }}/5)
                      </span>
                      <span class="font-mono text-[10px] text-[#4B745D] font-semibold">Mở sẵn</span>
                    </div>

                    <div class="grid grid-cols-3 gap-2.5">
                      <button
                        v-for="skin in SKIN_CATALOG"
                        :key="skin.id"
                        type="button"
                        @click="previewSkinId = skin.id; equipMessage = ''"
                        class="group relative rounded-2xl p-2 border-2 transition-all cursor-pointer flex flex-col items-center bg-white"
                        :class="
                          previewSkinId === skin.id
                            ? 'border-[#3B66A8] ring-2 ring-[#3B66A8]/25 -translate-y-0.5 shadow-sm'
                            : 'border-[rgba(59,102,168,0.12)] hover:border-[#3B66A8]/50'
                        "
                        :title="skin.name"
                      >
                        <span
                          v-if="activeSkinId === skin.id"
                          class="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-[#4B745D] ring-2 ring-white"
                        ></span>
                        <div
                          class="w-14 h-14 rounded-xl flex items-center justify-center overflow-hidden p-1 mb-1"
                          :style="{ backgroundColor: skin.accentBg }"
                        >
                          <img
                            :src="getPoseSrc('card', skin.id)"
                            :alt="skin.name"
                            class="w-full h-full object-contain group-hover:scale-105 transition-transform"
                            @error="handlePoseError($event, 'card', skin.id)"
                          />
                        </div>
                        <span class="font-serif-display text-[11px] font-bold text-[#1E242B] leading-tight text-center line-clamp-2">
                          {{ skin.name }}
                        </span>
                      </button>
                    </div>
                  </div>

                  <!-- Speech Bubble / About Card (like Image 1 NOTE & Image 2 ABOUT) -->
                  <div class="bg-white/85 backdrop-blur-sm rounded-2xl p-4 border border-dashed border-[#3B66A8]/35 relative">
                    <span class="inline-block font-mono text-[10px] font-bold uppercase tracking-widest text-[#3B66A8] mb-1">
                      NOTE · PHONG CÁCH
                    </span>
                    <p class="text-xs sm:text-[13px] text-[#1E242B] leading-relaxed">
                      {{ previewSkin.tagline }}
                    </p>
                    <p v-if="bio" class="mt-2 pt-2 border-t border-dashed border-[rgba(30,36,43,0.1)] text-xs italic text-[#5A6570]">
                      “{{ bio }}”
                    </p>
                  </div>

                  <div class="space-y-2">
                    <p v-if="equipMessage" class="text-xs font-medium text-[#4B745D] text-center">{{ equipMessage }}</p>
                    <button
                      type="button"
                      :disabled="equipLoading || activeSkinId === previewSkin.id"
                      @click="handleEquipSkin"
                      class="w-full h-12 rounded-2xl btn-pastel text-white font-serif-display text-base font-bold tracking-wide cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
                    >
                      {{
                        equipLoading
                          ? 'Đang trang bị...'
                          : activeSkinId === previewSkin.id
                            ? '✓ ĐANG MẶC SKIN NÀY'
                            : 'TRANG BỊ SKIN NÀY!'
                      }}
                    </button>
                  </div>
                </template>

                <!-- TAB 2: HỒ SƠ (Edit Form) -->
                <form v-else-if="activeTab === 'profile'" class="bg-white/85 backdrop-blur-sm rounded-2xl p-5 border border-white shadow-xs space-y-4" @submit.prevent="handleSaveProfile">
                  <div>
                    <label for="modal-prof-name" class="block text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6570] mb-1.5">
                      Tên hiển thị (2–40 ký tự)
                    </label>
                    <input
                      id="modal-prof-name"
                      v-model="displayName"
                      type="text"
                      minlength="2"
                      maxlength="40"
                      required
                      class="w-full h-10 px-3.5 rounded-xl border border-[rgba(30,36,43,0.16)] bg-white text-sm"
                    />
                  </div>

                  <div>
                    <div class="flex items-center justify-between mb-1.5">
                      <label for="modal-prof-bio" class="text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6570]">Châm ngôn / Note</label>
                      <span class="font-mono text-[11px] text-[#5A6570]">{{ bio.length }}/160</span>
                    </div>
                    <textarea
                      id="modal-prof-bio"
                      v-model="bio"
                      rows="3"
                      maxlength="160"
                      placeholder="Ví dụ: Ôn mỗi ngày 1 chương, không học đại!"
                      class="w-full p-3 rounded-xl border border-[rgba(30,36,43,0.16)] bg-white text-sm resize-none"
                    ></textarea>
                  </div>

                  <div>
                    <span class="block text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6570] mb-2">Màu chủ đạo</span>
                    <div class="flex flex-wrap items-center gap-2">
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

                  <p v-if="saveError" class="text-xs font-medium text-[#B91C1C]">{{ saveError }}</p>
                  <p v-if="saveSuccess" class="text-xs font-medium text-[#4B745D]">{{ saveSuccess }}</p>

                  <button
                    type="submit"
                    :disabled="saveLoading"
                    class="w-full h-11 rounded-2xl btn-pastel text-white font-serif-display text-base font-bold cursor-pointer disabled:opacity-60"
                  >
                    {{ saveLoading ? 'Đang lưu...' : 'LƯU HỒ SƠ' }}
                  </button>
                </form>

                <!-- TAB 3: THÀNH TÍCH -->
                <div v-else class="space-y-3.5">
                  <div class="bg-white/85 backdrop-blur-sm rounded-2xl p-4 border border-white shadow-xs">
                    <div class="flex justify-between items-center text-xs font-mono text-[#5A6570] mb-2">
                      <span>CẤP ĐỘ: <strong class="text-[#3B66A8]">LV.{{ studyLevel }}</strong></span>
                      <span>{{ Math.round(levelProgress) }}% → Lv.{{ studyLevel + 1 }}</span>
                    </div>
                    <div class="w-full h-2.5 rounded-full bg-[#DCE6F2] overflow-hidden">
                      <div class="h-full rounded-full bg-gradient-to-r from-[#60A5FA] via-[#3B66A8] to-[#4B745D]" :style="{ width: `${levelProgress}%` }"></div>
                    </div>
                  </div>

                  <div class="grid grid-cols-2 gap-3">
                    <div class="bg-white/85 rounded-2xl p-4 border border-white shadow-xs">
                      <p class="font-mono text-[10px] text-[#5A6570] mb-1">CHƯƠNG ĐÃ LÀM</p>
                      <p class="font-serif-display text-3xl font-bold text-[#3B66A8]">{{ stats.chapters_completed }}</p>
                    </div>
                    <div class="bg-white/85 rounded-2xl p-4 border border-white shadow-xs">
                      <p class="font-mono text-[10px] text-[#5A6570] mb-1">TỔNG ĐIỂM</p>
                      <p class="font-serif-display text-3xl font-bold text-[#4B745D]">
                        {{ stats.total_best_score }}<span class="text-sm font-mono text-[#5A6570]">/{{ stats.total_questions_scored }}</span>
                      </p>
                    </div>
                    <div class="bg-white/85 rounded-2xl p-4 border border-white shadow-xs">
                      <p class="font-mono text-[10px] text-[#5A6570] mb-1">LƯỢT LÀM QUIZ</p>
                      <p class="font-serif-display text-3xl font-bold text-[#B45309]">{{ stats.total_attempts }}</p>
                    </div>
                    <div class="bg-white/85 rounded-2xl p-4 border border-white shadow-xs">
                      <p class="font-mono text-[10px] text-[#5A6570] mb-1">THẺ ĐÃ THUỘC</p>
                      <p class="font-serif-display text-3xl font-bold text-[#6D28D9]">{{ stats.total_mastered_flashcards }}</p>
                    </div>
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
.showcase-shell {
  background:
    radial-gradient(circle at 50% 35%, rgba(191, 219, 254, 0.55), transparent 58%),
    radial-gradient(circle at 12% 85%, rgba(254, 243, 199, 0.45), transparent 45%),
    radial-gradient(circle at 88% 82%, rgba(209, 250, 229, 0.45), transparent 45%),
    linear-gradient(155deg, #eef5fc 0%, #f8fafc 55%, #fafbf7 100%);
}
.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 200ms ease;
}
.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
