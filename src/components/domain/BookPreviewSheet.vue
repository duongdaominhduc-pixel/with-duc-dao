<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted, nextTick } from 'vue';
import { resolveBookCover, type EnrichedBookItem } from '../../services/catalogService';

const props = defineProps<{
  book: EnrichedBookItem | null;
  domainName: string;
  originRect: DOMRect | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'enter-book', slug: string): void;
}>();

const sheetRef = ref<HTMLElement | null>(null);
const posterWrapRef = ref<HTMLElement | null>(null);
const dispMapRef = ref<SVGFEDisplacementMapElement | null>(null);
const maskLineEls = ref<HTMLElement[]>([]);

const isClosing = ref(false);
let inkRafId = 0;

function registerMaskLine(el: unknown) {
  if (el instanceof HTMLElement && !maskLineEls.value.includes(el)) {
    maskLineEls.value.push(el);
  }
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function computeClipInset(rect: DOMRect | null): string {
  if (!rect || typeof window === 'undefined') {
    return 'inset(12% 18% 12% 18% round 14px)';
  }
  const top = Math.max(0, rect.top);
  const left = Math.max(0, rect.left);
  const right = Math.max(0, window.innerWidth - rect.right);
  const bottom = Math.max(0, window.innerHeight - rect.bottom);
  return `inset(${top.toFixed(1)}px ${right.toFixed(1)}px ${bottom.toFixed(1)}px ${left.toFixed(1)}px round 12px)`;
}

function runInkBlotReveal() {
  cancelAnimationFrame(inkRafId);
  if (prefersReducedMotion()) {
    if (dispMapRef.value) dispMapRef.value.setAttribute('scale', '0');
    if (posterWrapRef.value) posterWrapRef.value.style.clipPath = 'circle(100% at 50% 50%)';
    return;
  }

  const start = performance.now();
  const duration = 680;

  const step = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    const scale = (1 - eased) * 46;
    const radius = 12 + eased * 88;

    if (dispMapRef.value) {
      dispMapRef.value.setAttribute('scale', scale.toFixed(2));
    }
    if (posterWrapRef.value) {
      posterWrapRef.value.style.clipPath = `circle(${radius.toFixed(1)}% at 50% 50%)`;
    }

    if (t < 1) {
      inkRafId = requestAnimationFrame(step);
    } else if (dispMapRef.value) {
      dispMapRef.value.setAttribute('scale', '0');
    }
  };

  inkRafId = requestAnimationFrame(step);
}

function runMaskedLinesReveal() {
  if (prefersReducedMotion()) {
    for (const el of maskLineEls.value) {
      el.style.transform = 'translateY(0)';
    }
    return;
  }

  maskLineEls.value.forEach((el, idx) => {
    el.animate(
      [{ transform: 'translateY(108%)' }, { transform: 'translateY(0)' }],
      {
        duration: 460,
        delay: 140 + idx * 55,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'both',
      }
    );
  });
}

async function animateOpen() {
  await nextTick();
  const sheet = sheetRef.value;
  if (!sheet) return;

  if (!prefersReducedMotion()) {
    const startClip = computeClipInset(props.originRect);
    sheet.animate(
      [
        { clipPath: startClip, transform: 'rotate(-3.4deg) scale(0.98)' },
        { clipPath: 'inset(0px 0px 0px 0px round 0px)', transform: 'rotate(0deg) scale(1)' },
      ],
      {
        duration: 500,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'both',
      }
    );
  }

  runInkBlotReveal();
  runMaskedLinesReveal();
}

function handleClose() {
  if (isClosing.value) return;
  const sheet = sheetRef.value;
  if (!sheet || prefersReducedMotion()) {
    emit('close');
    return;
  }

  isClosing.value = true;
  const endClip = computeClipInset(props.originRect);
  const anim = sheet.animate(
    [
      { clipPath: 'inset(0px 0px 0px 0px round 0px)', transform: 'rotate(0deg) scale(1)' },
      { clipPath: endClip, transform: 'rotate(-3.4deg) scale(0.98)' },
    ],
    {
      duration: 360,
      easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
      fill: 'forwards',
    }
  );
  anim.onfinish = () => {
    isClosing.value = false;
    emit('close');
  };
}

function onKeyDown(e: KeyboardEvent) {
  if (props.book && e.key === 'Escape') {
    e.preventDefault();
    handleClose();
  }
}

watch(
  () => props.book,
  (newBook) => {
    maskLineEls.value = [];
    isClosing.value = false;
    if (newBook) {
      document.body.style.overflow = 'hidden';
      animateOpen();
    } else {
      document.body.style.overflow = '';
    }
  }
);

onMounted(() => {
  window.addEventListener('keydown', onKeyDown);
});

onUnmounted(() => {
  cancelAnimationFrame(inkRafId);
  document.body.style.overflow = '';
  window.removeEventListener('keydown', onKeyDown);
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="book"
      ref="sheetRef"
      role="dialog"
      aria-modal="true"
      :aria-label="`Chi tiết sách ${book.title}`"
      class="fixed inset-0 z-50 bg-[#FAFBF7] overflow-y-auto"
    >
      <!-- SVG Ink-Blot Turbulence Filter -->
      <svg width="0" height="0" class="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <filter id="wdd-ink-blot" x="-15%" y="-15%" width="130%" height="130%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.024"
              numOctaves="3"
              seed="7"
              result="noise"
            />
            <feDisplacementMap
              ref="dispMapRef"
              in="SourceGraphic"
              in2="noise"
              scale="0"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <!-- Subtle paper grid background -->
      <div
        aria-hidden="true"
        class="pointer-events-none fixed inset-0 opacity-45"
        style="
          background-image: linear-gradient(to right, rgba(30, 36, 43, 0.04) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(30, 36, 43, 0.04) 1px, transparent 1px);
          background-size: 36px 36px;
        "
      />

      <div class="relative z-10 max-w-5xl mx-auto px-5 sm:px-8 py-6 md:py-10 min-h-[100dvh] flex flex-col">
        <!-- Top Bar -->
        <div class="flex items-center justify-between gap-4 pb-6 border-b border-[rgba(30,36,43,0.1)]">
          <button
            type="button"
            @click="handleClose"
            class="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[rgba(30,36,43,0.14)] text-sm font-medium text-[#1E242B] hover:border-[#3B66A8] hover:text-[#3B66A8] transition cursor-pointer"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
            <span>Quay lại kệ sách</span>
          </button>

          <span class="font-mono text-xs text-[#5A6570] uppercase tracking-wider">
            {{ domainName }}
          </span>
        </div>

        <!-- Main Content -->
        <div class="flex-1 py-8 md:py-12 grid grid-cols-1 md:grid-cols-[290px_1fr] gap-8 md:gap-12 items-center">
          <!-- Poster with Ink-Blot Reveal -->
          <div class="flex justify-center">
            <div
              ref="posterWrapRef"
              class="w-[230px] sm:w-[270px] aspect-[2/3] rounded-[14px] overflow-hidden shadow-[0_28px_56px_-22px_rgba(30,36,43,0.34)] border border-[rgba(30,36,43,0.14)] bg-white"
              style="filter: url(#wdd-ink-blot);"
            >
              <img
                :src="resolveBookCover(book.slug, book.cover)"
                :alt="book.title"
                class="w-full h-full object-cover"
              />
            </div>
          </div>

          <!-- Editorial Details (Masked Line-by-Line) -->
          <div class="flex flex-col items-start">
            <div class="overflow-hidden mb-3">
              <div :ref="registerMaskLine" class="flex flex-wrap items-center gap-2">
                <span class="font-mono text-xs font-semibold px-3 py-1 rounded-full bg-[#EEF3F8] text-[#3B66A8] border border-[rgba(59,102,168,0.22)]">
                  Tài liệu ôn tập độc lập
                </span>
                <span class="font-mono text-xs px-3 py-1 rounded-full bg-[#EEF5F0] text-[#4B745D] border border-[rgba(75,116,93,0.2)]">
                  {{ domainName }}
                </span>
              </div>
            </div>

            <div class="overflow-hidden mb-2">
              <h1
                :ref="registerMaskLine"
                class="font-serif-display font-bold text-[#1E242B] text-3xl sm:text-4xl md:text-5xl leading-[1.12]"
              >
                {{ book.title }}
              </h1>
            </div>

            <div class="overflow-hidden mb-5">
              <p :ref="registerMaskLine" class="text-sm font-mono text-[#5A6570]">
                Tác giả sách tham chiếu: <strong class="text-[#1E242B]">{{ book.author }}</strong>
              </p>
            </div>

            <div class="overflow-hidden mb-6">
              <p :ref="registerMaskLine" class="text-base text-[#1E242B]/85 leading-relaxed max-w-xl">
                {{ book.description }}
              </p>
            </div>

            <div class="overflow-hidden mb-6">
              <p :ref="registerMaskLine" class="text-xs text-[#5A6570] italic">
                Bộ Quiz & Flashcard biên soạn độc lập theo khung kiến thức sách của {{ book.author }}.
              </p>
            </div>

            <!-- Stats Chips -->
            <div class="overflow-hidden mb-8 w-full">
              <div :ref="registerMaskLine" class="flex flex-wrap gap-3">
                <div class="px-4 py-2.5 rounded-xl bg-white border border-[rgba(30,36,43,0.12)]">
                  <div class="font-mono text-xs text-[#5A6570]">CHƯƠNG</div>
                  <div class="font-serif-display font-bold text-xl text-[#1E242B]">{{ book.chapterCount }}</div>
                </div>
                <div class="px-4 py-2.5 rounded-xl bg-white border border-[rgba(30,36,43,0.12)]">
                  <div class="font-mono text-xs text-[#5A6570]">CÂU TRẮC NGHIỆM</div>
                  <div class="font-serif-display font-bold text-xl text-[#3B66A8]">{{ book.totalQuestions }}</div>
                </div>
                <div class="px-4 py-2.5 rounded-xl bg-white border border-[rgba(30,36,43,0.12)]">
                  <div class="font-mono text-xs text-[#5A6570]">FLASHCARD</div>
                  <div class="font-serif-display font-bold text-xl text-[#4B745D]">{{ book.totalFlashcards }}</div>
                </div>
              </div>
            </div>

            <!-- Actions -->
            <div class="overflow-hidden">
              <div :ref="registerMaskLine" class="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  @click="emit('enter-book', book.slug)"
                  class="btn-pastel px-7 py-3 rounded-full text-white font-semibold text-sm sm:text-base shadow-sm cursor-pointer inline-flex items-center gap-2"
                >
                  <span>
                    {{ book.chapterCount > 0 ? `Mở lộ trình ${book.chapterCount} chương` : 'Mở mục lục sách' }}
                  </span>
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
                </button>

                <a
                  v-if="book.official_url"
                  :href="book.official_url"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="px-5 py-3 rounded-full bg-white border border-[rgba(30,36,43,0.16)] text-sm font-medium text-[#1E242B] hover:border-[#3B66A8] hover:text-[#3B66A8] transition no-underline inline-flex items-center gap-1.5"
                >
                  <span>📖 Xem sách gốc tại NXB</span>
                  <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
