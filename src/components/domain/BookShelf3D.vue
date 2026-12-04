<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue';
import { resolveBookCover, type DomainItem, type EnrichedBookItem } from '../../services/catalogService';

const props = defineProps<{
  domains: DomainItem[];
  currentDomainSlug: string;
  currentDomainAccent?: string;
  collectionLabel?: string;
  books: EnrichedBookItem[];
  activeIndex: number;
}>();

const emit = defineEmits<{
  (e: 'update:activeIndex', index: number): void;
  (e: 'select-domain', slug: string): void;
  (e: 'open-book', payload: { book: EnrichedBookItem; coverRect: DOMRect | null }): void;
}>();

// Responsive geometry
const isMobile = ref(false);
const prefersReducedMotion = ref(false);
const isFinePointer = ref(false);

const bookDims = computed(() =>
  isMobile.value
    ? { spineW: 48, coverW: 184, height: 276, spineStep: 62, openPush: 92 }
    : { spineW: 62, coverW: 236, height: 356, spineStep: 78, openPush: 118 }
);

// Domain switcher pill indicator
const tabRefs = ref<Record<string, HTMLElement | null>>({});
const tabBarRef = ref<HTMLElement | null>(null);
const pillStyle = ref({ left: '0px', top: '0px', width: '0px', height: '0px', opacity: 0 });

function updateDomainPill() {
  const activeEl = tabRefs.value[props.currentDomainSlug];
  if (!activeEl) {
    pillStyle.value = { left: '0px', top: '0px', width: '0px', height: '0px', opacity: 0 };
    return;
  }
  pillStyle.value = {
    left: `${activeEl.offsetLeft}px`,
    top: `${activeEl.offsetTop}px`,
    width: `${activeEl.offsetWidth}px`,
    height: `${activeEl.offsetHeight}px`,
    opacity: 1,
  };
}

watch(
  () => [props.currentDomainSlug, props.domains.length],
  () => nextTick(updateDomainPill),
  { immediate: true }
);

// Shelf physics state
const stageRef = ref<HTMLElement | null>(null);
const bookEls = ref<Record<string, HTMLElement | null>>({});
const coverEls = ref<Record<string, HTMLElement | null>>({});

let s = 0; // current continuous index
let v = 0; // velocity
let targetS = 0;
let rafId = 0;
let lastTime = 0;

// Dragging state
const isDragging = ref(false);
let dragStartX = 0;
let dragStartS = 0;
let dragLastX = 0;
let dragMoved = false;

// Hover & cursor state
const hoveredBookId = ref<string | null>(null);
const cursorInside = ref(false);
const cursorMode = ref<'default' | 'spine' | 'cover'>('default');
let mouseX = 0;
let mouseY = 0;
let cursorX = 0;
let cursorY = 0;
let normMouseX = 0;
let normMouseY = 0;
const cursorEl = ref<HTMLElement | null>(null);

const activeBook = computed(() => props.books[props.activeIndex] || props.books[0] || null);
const isLoopMode = computed(() => props.books.length >= 6);

function clampTarget(val: number): number {
  const n = props.books.length;
  if (n <= 1) return 0;
  if (isLoopMode.value) return val;
  return Math.max(0, Math.min(n - 1, val));
}

function normalizeDelta(d: number, n: number): number {
  if (!isLoopMode.value || n <= 1) return d;
  let wrapped = ((d % n) + n) % n;
  if (wrapped > n / 2) wrapped -= n;
  return wrapped;
}

function goToIndex(idx: number) {
  const n = props.books.length;
  if (n === 0) return;
  const clampedIdx = isLoopMode.value ? ((idx % n) + n) % n : Math.max(0, Math.min(n - 1, idx));
  if (isLoopMode.value) {
    const currentMod = ((Math.round(targetS) % n) + n) % n;
    let diff = clampedIdx - currentMod;
    if (diff > n / 2) diff -= n;
    if (diff < -n / 2) diff += n;
    targetS = Math.round(targetS) + diff;
  } else {
    targetS = clampedIdx;
  }
  if (clampedIdx !== props.activeIndex) {
    emit('update:activeIndex', clampedIdx);
  }
  if (prefersReducedMotion.value) {
    s = targetS;
    v = 0;
    applyTransforms();
  }
}

function stepBook(delta: number) {
  if (props.books.length <= 1) return;
  const next = isLoopMode.value
    ? Math.round(targetS) + delta
    : clampTarget(Math.round(targetS) + delta);
  goToIndex(isLoopMode.value ? ((next % props.books.length) + props.books.length) % props.books.length : next);
}

function openBookByItem(book: EnrichedBookItem) {
  const coverEl = coverEls.value[book.id];
  const coverRect = coverEl ? coverEl.getBoundingClientRect() : null;
  emit('open-book', { book, coverRect });
}

function handleBookClick(book: EnrichedBookItem, index: number) {
  if (dragMoved) return;
  if (index === props.activeIndex) {
    openBookByItem(book);
  } else {
    goToIndex(index);
  }
}

function applyTransforms() {
  const n = props.books.length;
  if (n === 0) return;
  const dims = bookDims.value;

  // Report nearest snapped active index while dragging
  if (isDragging.value) {
    const nearestRaw = Math.round(s);
    const nearest = ((nearestRaw % n) + n) % n;
    if (nearest !== props.activeIndex && nearest >= 0 && nearest < n) {
      emit('update:activeIndex', nearest);
    }
  }

  for (let i = 0; i < n; i++) {
    const book = props.books[i];
    const el = bookEls.value[book.id];
    if (!el) continue;

    const d = normalizeDelta(i - s, n);
    const absD = Math.abs(d);

    // Openness: 1 when centered, 0 when >= 0.85 away
    const openness = Math.max(0, Math.min(1, 1 - absD / 0.85));
    const easedOpen = openness * openness * (3 - 2 * openness);

    // Neighbor parting via tanh
    const x = d * dims.spineStep + Math.tanh(d * 2.2) * dims.openPush;

    // 3D rotation: 90deg (spine facing front) -> 0deg (cover facing front)
    const rotYBase = (1 - easedOpen) * 90;
    const isHovered = hoveredBookId.value === book.id;

    // Subtle mouse parallax only on active open cover when fine pointer & motion enabled
    const parallaxY =
      !prefersReducedMotion.value && easedOpen > 0.7 && isFinePointer.value
        ? normMouseX * 7 * easedOpen
        : 0;
    const parallaxX =
      !prefersReducedMotion.value && easedOpen > 0.7 && isFinePointer.value
        ? -normMouseY * 5 * easedOpen
        : 0;

    const rotY = rotYBase + parallaxY;
    const rotZ = -3.4 * easedOpen;
    const translateZ = easedOpen * 86 + (isHovered && easedOpen < 0.3 ? 14 : 0);
    const translateY = -10 * easedOpen + (isHovered ? -8 : 0);
    const scale = 0.94 + 0.08 * easedOpen;

    el.style.transform = `translate3d(${x.toFixed(2)}px, ${translateY.toFixed(2)}px, ${translateZ.toFixed(2)}px) rotateX(${parallaxX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
    el.style.zIndex = String(Math.round(100 - absD * 10 + easedOpen * 50));
  }
}

function tick(now: number) {
  if (!lastTime) lastTime = now;
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (!isDragging.value && !prefersReducedMotion.value) {
    // Damped spring toward targetS
    const stiffness = 135;
    const damping = 18;
    const force = (targetS - s) * stiffness;
    v = (v + force * dt) * Math.exp(-damping * dt);
    s += v * dt;

    if (Math.abs(targetS - s) < 0.0008 && Math.abs(v) < 0.0008) {
      s = targetS;
      v = 0;
    }
  }

  applyTransforms();

  // Smooth custom cursor follow
  if (cursorEl.value && isFinePointer.value && !prefersReducedMotion.value) {
    cursorX += (mouseX - cursorX) * Math.min(1, dt * 18);
    cursorY += (mouseY - cursorY) * Math.min(1, dt * 18);
    cursorEl.value.style.transform = `translate3d(${cursorX.toFixed(1)}px, ${cursorY.toFixed(1)}px, 0) translate(-50%, -50%)`;
  }

  rafId = requestAnimationFrame(tick);
}

// Pointer drag handlers
function onPointerDown(e: PointerEvent) {
  if ((e.target as HTMLElement)?.closest('button, a')) return;
  if (props.books.length <= 1 || e.button !== 0) return;
  isDragging.value = true;
  dragMoved = false;
  dragStartX = e.clientX;
  dragLastX = e.clientX;
  dragStartS = s;
  v = 0;
  (e.currentTarget as HTMLElement)?.setPointerCapture?.(e.pointerId);
}

function onPointerMove(e: PointerEvent) {
  const rect = stageRef.value?.getBoundingClientRect();
  if (rect) {
    mouseX = e.clientX - rect.left;
    mouseY = e.clientY - rect.top;
    normMouseX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    normMouseY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
  }

  if (!isDragging.value) return;
  const dx = e.clientX - dragStartX;
  if (Math.abs(dx) > 6) dragMoved = true;

  const sensitivity = isMobile.value ? 110 : 150;
  let nextS = dragStartS - dx / sensitivity;
  if (!isLoopMode.value) {
    const max = Math.max(0, props.books.length - 1);
    if (nextS < 0) nextS *= 0.35;
    if (nextS > max) nextS = max + (nextS - max) * 0.35;
  }
  s = nextS;
  v = ((dragLastX - e.clientX) / sensitivity) * 40;
  dragLastX = e.clientX;
}

function onPointerUp(e: PointerEvent) {
  if (!isDragging.value) return;
  isDragging.value = false;
  (e.currentTarget as HTMLElement)?.releasePointerCapture?.(e.pointerId);
  targetS = clampTarget(Math.round(s + v * 0.08));
  setTimeout(() => {
    dragMoved = false;
  }, 40);
}

function onWheel(e: WheelEvent) {
  if (props.books.length <= 1) return;
  const dominant = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  if (Math.abs(dominant) < 4) return;
  e.preventDefault();
  stepBook(dominant > 0 ? 1 : -1);
}

function onKeyDown(e: KeyboardEvent) {
  const tag = (e.target as HTMLElement)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;

  if (e.key === 'ArrowLeft') {
    e.preventDefault();
    stepBook(-1);
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    stepBook(1);
  } else if (e.key === 'Enter' && activeBook.value && document.activeElement === stageRef.value) {
    e.preventDefault();
    openBookByItem(activeBook.value);
  }
}

function syncEnvMedia() {
  isMobile.value = window.innerWidth < 768;
  prefersReducedMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  isFinePointer.value = window.matchMedia('(pointer: fine)').matches;
  nextTick(updateDomainPill);
}

watch(
  () => props.books,
  () => {
    s = 0;
    v = 0;
    targetS = 0;
    hoveredBookId.value = null;
    nextTick(() => applyTransforms());
  }
);

watch(
  () => props.activeIndex,
  (idx) => {
    if (Math.round(targetS) !== idx && !isDragging.value) {
      goToIndex(idx);
    }
  }
);

onMounted(() => {
  syncEnvMedia();
  window.addEventListener('resize', syncEnvMedia);
  window.addEventListener('keydown', onKeyDown);
  rafId = requestAnimationFrame(tick);
});

onUnmounted(() => {
  cancelAnimationFrame(rafId);
  window.removeEventListener('resize', syncEnvMedia);
  window.removeEventListener('keydown', onKeyDown);
});
</script>

<template>
  <div class="flex flex-col items-center w-full select-none">
    <!-- Domain Switcher Bar -->
    <div class="w-full max-w-6xl px-4 mb-6 md:mb-8 flex justify-center">
      <div
        ref="tabBarRef"
        role="tablist"
        :aria-label="`Chuyển nhanh ${collectionLabel || 'lĩnh vực'}`"
        class="relative inline-flex flex-wrap items-center justify-center gap-1.5 p-2 rounded-[24px] bg-white/85 border border-[rgba(30,36,43,0.1)] shadow-[0_8px_24px_-16px_rgba(30,36,43,0.16)] backdrop-blur-sm"
      >
        <!-- Sliding cobalt pill -->
        <span
          aria-hidden="true"
          class="absolute rounded-full bg-[#3B66A8] shadow-sm transition-all duration-300 ease-out pointer-events-none"
          :style="{
            left: pillStyle.left,
            top: pillStyle.top,
            width: pillStyle.width,
            height: pillStyle.height,
            opacity: pillStyle.opacity,
          }"
        />
        <button
          v-for="d in domains"
          :key="d.id"
          :ref="(el) => (tabRefs[d.slug] = el as HTMLElement | null)"
          type="button"
          role="tab"
          :aria-selected="d.slug === currentDomainSlug"
          @click="emit('select-domain', d.slug)"
          class="relative z-10 shrink-0 h-9 px-3.5 rounded-full text-xs md:text-sm font-medium transition-colors cursor-pointer flex items-center gap-1.5"
          :class="d.slug === currentDomainSlug ? 'text-white' : 'text-[#1E242B] hover:text-[#3B66A8]'"
        >
          <span>{{ d.title }}</span>
          <span
            class="font-mono text-[10px] px-1.5 py-0.2 rounded-full"
            :class="d.slug === currentDomainSlug ? 'bg-white/20 text-white' : 'bg-[#EEF3F8] text-[#5A6570]'"
          >
            {{ d.bookCount }}
          </span>
        </button>
      </div>
    </div>

    <!-- 3D Shelf Stage -->
    <div
      ref="stageRef"
      tabindex="0"
      aria-label="Kệ sách 3D — dùng phím mũi tên trái phải hoặc kéo để chọn sách, nhấn Enter để mở"
      class="relative w-full max-w-6xl outline-none overflow-hidden py-6 md:py-10"
      :class="isFinePointer && !prefersReducedMotion && cursorInside ? 'cursor-none' : 'cursor-grab active:cursor-grabbing'"
      :style="{ height: isMobile ? '360px' : '456px' }"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @pointerenter="cursorInside = true"
      @pointerleave="cursorInside = false; hoveredBookId = null; cursorMode = 'default'"
      @wheel="onWheel"
    >
      <!-- Subtle ground shelf line -->
      <div
        aria-hidden="true"
        class="absolute left-6 right-6 bottom-6 md:bottom-8 h-px bg-gradient-to-r from-transparent via-[rgba(30,36,43,0.16)] to-transparent pointer-events-none"
      />

      <!-- 3D Perspective Container -->
      <div
        class="relative w-full h-full flex items-center justify-center"
        style="perspective: 1450px; perspective-origin: 50% 48%;"
      >
        <div
          v-for="(book, idx) in books"
          :key="book.id"
          :ref="(el) => (bookEls[book.id] = el as HTMLElement | null)"
          class="book-3d absolute left-1/2 top-1/2 cursor-pointer"
          :style="{
            width: `${bookDims.coverW}px`,
            height: `${bookDims.height}px`,
            marginLeft: `${-bookDims.coverW / 2}px`,
            marginTop: `${-bookDims.height / 2}px`,
            transformStyle: 'preserve-3d',
          }"
          @click="handleBookClick(book, idx)"
          @mouseenter="hoveredBookId = book.id; cursorMode = idx === activeIndex ? 'cover' : 'spine'"
          @mouseleave="hoveredBookId = null; cursorMode = 'default'"
        >
          <!-- Front Cover Face -->
          <div
            :ref="(el) => (coverEls[book.id] = el as HTMLElement | null)"
            class="book-face absolute inset-0 rounded-r-[10px] rounded-l-[3px] overflow-hidden bg-[#FAFBF7] border border-[rgba(30,36,43,0.16)] shadow-[0_24px_45px_-20px_rgba(30,36,43,0.34)]"
            :style="{
              transform: `translateZ(${bookDims.spineW / 2}px)`,
              backfaceVisibility: 'hidden',
            }"
          >
            <img
              :src="resolveBookCover(book.slug, book.cover)"
              :alt="book.title"
              draggable="false"
              class="w-full h-full object-cover"
            />
            <!-- Subtle paper sheen on spine hinge -->
            <div
              aria-hidden="true"
              class="absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/20 via-white/15 to-transparent pointer-events-none"
            />
          </div>

          <!-- Back Cover Face -->
          <div
            aria-hidden="true"
            class="book-face absolute inset-0 rounded-l-[10px] rounded-r-[3px] bg-[#EFECE3] border border-[rgba(30,36,43,0.14)]"
            :style="{
              transform: `rotateY(180deg) translateZ(${bookDims.spineW / 2}px)`,
              backfaceVisibility: 'hidden',
            }"
          />

          <!-- Spine Face (Left Hinge) -->
          <div
            class="book-face absolute top-0 left-0 h-full rounded-[3px] bg-[#FAFBF7] border border-[rgba(30,36,43,0.18)] flex flex-col items-center justify-between py-3 px-1.5 overflow-hidden shadow-[inset_0_0_0_1px_rgba(255,255,255,0.65)]"
            :style="{
              width: `${bookDims.spineW}px`,
              transform: `translateX(${-bookDims.spineW / 2}px) rotateY(-90deg)`,
              backfaceVisibility: 'hidden',
            }"
          >
            <!-- Top domain accent stripe -->
            <div class="w-full flex flex-col items-center gap-1.5 shrink-0">
              <span
                class="w-full h-2.5 rounded-[2px]"
                :style="{ backgroundColor: currentDomainAccent || '#3B66A8' }"
              />
              <span class="font-mono text-[9px] tracking-wider text-[#5A6570] uppercase">
                WĐĐ
              </span>
            </div>

            <!-- Vertical Book Title -->
            <div
              class="flex-1 flex items-center justify-center overflow-hidden py-2"
              style="writing-mode: vertical-rl; text-orientation: mixed;"
            >
              <span class="font-serif-display font-semibold text-xs md:text-sm text-[#1E242B] leading-tight line-clamp-1 tracking-tight">
                {{ book.title }}
              </span>
            </div>

            <!-- Bottom Chapter Badge -->
            <div class="w-full flex flex-col items-center gap-1 shrink-0">
              <span class="font-mono text-[9px] font-semibold px-1.5 py-0.5 rounded bg-[#EEF3F8] text-[#3B66A8] border border-[rgba(59,102,168,0.2)]">
                {{ book.chapterCount }} CH
              </span>
            </div>
          </div>

          <!-- Top Page Thickness Face -->
          <div
            aria-hidden="true"
            class="book-face absolute top-0 left-0 bg-[#F3EFE4] border border-[rgba(30,36,43,0.12)]"
            :style="{
              width: `${bookDims.coverW - 2}px`,
              height: `${bookDims.spineW - 2}px`,
              transform: `translateY(${-(bookDims.spineW - 2) / 2 + 1}px) rotateX(90deg)`,
              backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0px, transparent 3px, rgba(30,36,43,0.06) 3px, rgba(30,36,43,0.06) 4px)',
            }"
          />
        </div>
      </div>

      <!-- Left / Right Nav Arrows (for >1 book) -->
      <template v-if="books.length > 1">
        <button
          type="button"
          aria-label="Sách trước"
          :disabled="!isLoopMode && activeIndex === 0"
          @click.stop="stepBook(-1)"
          class="absolute left-3 md:left-6 top-1/2 -translate-y-1/2 z-[200] w-10 h-10 rounded-full bg-white/90 border border-[rgba(30,36,43,0.14)] shadow-sm flex items-center justify-center text-[#1E242B] hover:border-[#3B66A8] hover:text-[#3B66A8] disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
        >
          <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <button
          type="button"
          aria-label="Sách tiếp theo"
          :disabled="!isLoopMode && activeIndex >= books.length - 1"
          @click.stop="stepBook(1)"
          class="absolute right-3 md:right-6 top-1/2 -translate-y-1/2 z-[200] w-10 h-10 rounded-full bg-white/90 border border-[rgba(30,36,43,0.14)] shadow-sm flex items-center justify-center text-[#1E242B] hover:border-[#3B66A8] hover:text-[#3B66A8] disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
        >
          <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
        </button>
      </template>

      <!-- Custom Ring Cursor (Desktop Fine Pointer) -->
      <div
        v-if="isFinePointer && !prefersReducedMotion"
        ref="cursorEl"
        aria-hidden="true"
        class="pointer-events-none absolute top-0 left-0 z-50 rounded-full flex items-center justify-center transition-[width,height,background-color,opacity,border-color] duration-200 ease-out"
        :class="[
          !cursorInside ? 'opacity-0 scale-50' : 'opacity-100',
          cursorMode === 'cover'
            ? 'w-[78px] h-[78px] bg-[#3B66A8] text-white shadow-[0_12px_28px_-6px_rgba(59,102,168,0.55)] border border-[#3B66A8]'
            : cursorMode === 'spine'
              ? 'w-7 h-7 bg-white/70 border-2 border-[#3B66A8] backdrop-blur-xs'
              : 'w-10 h-10 bg-transparent border border-[rgba(30,36,43,0.35)]',
        ]"
      >
        <span
          v-if="cursorMode === 'cover'"
          class="font-mono text-[10px] font-bold tracking-wider uppercase text-center leading-tight px-1"
        >
          MỞ SÁCH
        </span>
      </div>
    </div>

    <!-- Masked Caption Under Shelf -->
    <div
      v-if="activeBook"
      aria-live="polite"
      class="w-full max-w-2xl px-4 mt-2 text-center flex flex-col items-center"
    >
      <div class="overflow-hidden mb-2">
        <Transition name="mask-slide" mode="out-in">
          <div :key="activeBook.id + '-badge'" class="inline-flex items-center gap-2">
            <span class="font-mono text-[11px] font-semibold px-3 py-1 rounded-full bg-[#EEF3F8] text-[#3B66A8] border border-[rgba(59,102,168,0.2)]">
              Tài liệu ôn tập độc lập
            </span>
            <span
              v-if="books.length > 1"
              class="font-mono text-[11px] text-[#5A6570]"
            >
              {{ activeIndex + 1 }} / {{ books.length }}
            </span>
          </div>
        </Transition>
      </div>

      <div class="overflow-hidden">
        <Transition name="mask-slide" mode="out-in">
          <h2
            :key="activeBook.id + '-title'"
            class="font-serif-display font-bold text-[#1E242B] text-2xl sm:text-3xl md:text-4xl leading-tight"
          >
            {{ activeBook.title }}
          </h2>
        </Transition>
      </div>

      <div class="overflow-hidden mt-1.5">
        <Transition name="mask-slide" mode="out-in">
          <p
            :key="activeBook.id + '-meta'"
            class="font-mono text-xs sm:text-sm text-[#5A6570]"
          >
            {{ activeBook.author }}
            <span class="mx-1.5">•</span>
            <span>{{ activeBook.chapterCount }} chương</span>
            <template v-if="activeBook.totalQuestions > 0">
              <span class="mx-1.5">•</span>
              <span>{{ activeBook.totalQuestions }} câu hỏi</span>
            </template>
            <template v-if="activeBook.totalFlashcards > 0">
              <span class="mx-1.5">•</span>
              <span>{{ activeBook.totalFlashcards }} flashcard</span>
            </template>
          </p>
        </Transition>
      </div>

      <div class="mt-5 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          @click="openBookByItem(activeBook)"
          class="btn-pastel px-6 py-2.5 rounded-full text-white text-sm font-semibold shadow-sm cursor-pointer inline-flex items-center gap-2"
        >
          <span>Mở chi tiết sách</span>
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
.no-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}

.mask-slide-enter-active,
.mask-slide-leave-active {
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}
.mask-slide-enter-from {
  transform: translateY(110%);
}
.mask-slide-leave-to {
  transform: translateY(-110%);
}

@media (prefers-reduced-motion: reduce) {
  .mask-slide-enter-active,
  .mask-slide-leave-active {
    transition: none;
  }
}
</style>
