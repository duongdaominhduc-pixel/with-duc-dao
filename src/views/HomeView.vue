<script setup lang="ts">
import { ref, nextTick, onMounted, onUnmounted } from 'vue';
import AppHeader from '../components/AppHeader.vue';
import AppFooter from '../components/AppFooter.vue';
import ParallaxSky from '../components/ParallaxSky.vue';
import { getDomainsWithStats, resolveDomainCover, type DomainItem } from '../services/catalogService';
import { getSession, getMyProfile, profileState } from '../services/authService';
import { useSkinStore } from '../stores/skinStore';
import { LANGUAGES } from '../lib/languages';

const { getPoseSrc, handlePoseError } = useSkinStore();

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const domains = ref<DomainItem[]>([]);
const loading = ref(true);
const loadError = ref('');

// Chibi & Cat animation state
const stagePhase = ref<'idle-hidden' | 'walking' | 'waving' | 'idle'>('idle-hidden');
const activePose = ref<'walk' | 'hi' | 'study'>('walk');
const sparkleBurstKey = ref(0);
const line1Drawn = ref(false);
const line2Drawn = ref(false);
const catFlying = ref(false);
const catDragging = ref(false);
const catFacingLeft = ref(true);
const catZoneRef = ref<HTMLElement | null>(null);
const catMoverRef = ref<HTMLElement | null>(null);
// catX/catY are px relative to #cat-flight-zone (so cat never overlaps heading text)
const catX = ref(0);
const catY = ref(8);
const rowTops = ref<number[]>([]);
let timers: ReturnType<typeof setTimeout>[] = [];
let catRaf: number | null = null;
let catVx = -58; // px/s, starts flying from right to left
let catBaseY = 8;
let dragTargetX = 0;
let dragTargetY = 0;
let dragOffsetX = 0;
let dragOffsetY = 0;
let lastFrameTime = 0;
let patrolTime = 0;

function getCatBounds() {
  const zone = catZoneRef.value;
  const mover = catMoverRef.value;
  if (!zone) return { maxX: 0, maxY: 0, zoneRect: null as DOMRect | null };
  const zoneRect = zone.getBoundingClientRect();
  const catW = mover?.offsetWidth || 120;
  const catH = mover?.offsetHeight || 96;
  return {
    maxX: Math.max(0, zoneRect.width - catW),
    maxY: Math.max(0, zoneRect.height - catH),
    zoneRect,
  };
}

function clampCatPx(x: number, y: number): [number, number] {
  const { maxX, maxY } = getCatBounds();
  return [Math.min(Math.max(x, 0), maxX), Math.min(Math.max(y, 0), maxY)];
}

function startCatPatrol() {
  if (catRaf) cancelAnimationFrame(catRaf);
  const { maxX, maxY } = getCatBounds();
  catX.value = maxX * 0.85;
  catBaseY = maxY * 0.35;
  catY.value = catBaseY;
  catVx = -58;
  catFacingLeft.value = true;
  lastFrameTime = performance.now();

  const tick = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;
    const { maxX: curMaxX, maxY: curMaxY } = getCatBounds();

    if (catDragging.value) {
      catX.value += (dragTargetX - catX.value) * 0.28;
      catY.value += (dragTargetY - catY.value) * 0.28;
      [catX.value, catY.value] = clampCatPx(catX.value, catY.value);
      catBaseY = catY.value;
    } else if (curMaxX > 4) {
      patrolTime += dt;
      catX.value += catVx * dt;
      if (catX.value <= 0) {
        catX.value = 0;
        catVx = Math.abs(catVx);
      } else if (catX.value >= curMaxX) {
        catX.value = curMaxX;
        catVx = -Math.abs(catVx);
      }
      // Always sync facing direction with velocity so the cat never flies backwards
      catFacingLeft.value = catVx < 0;
      const waveAmp = Math.min(10, curMaxY * 0.35);
      const nextY = catBaseY + Math.sin(patrolTime * 2.1) * waveAmp;
      catY.value = Math.min(Math.max(nextY, 0), curMaxY);
    }

    if (catFlying.value) {
      catRaf = requestAnimationFrame(tick);
    } else {
      catRaf = null;
    }
  };

  catRaf = requestAnimationFrame(tick);
}

function startCatDrag(clientX: number, clientY: number) {
  if (!catFlying.value) return;
  const { zoneRect } = getCatBounds();
  if (!zoneRect) return;
  catDragging.value = true;
  dragOffsetX = clientX - zoneRect.left - catX.value;
  dragOffsetY = clientY - zoneRect.top - catY.value;
  [dragTargetX, dragTargetY] = [catX.value, catY.value];

  const onMove = (ev: MouseEvent | TouchEvent) => {
    const { zoneRect: rect2 } = getCatBounds();
    if (!rect2) return;
    const cx = 'touches' in ev ? (ev as TouchEvent).touches[0].clientX : (ev as MouseEvent).clientX;
    const cy = 'touches' in ev ? (ev as TouchEvent).touches[0].clientY : (ev as MouseEvent).clientY;
    const nextX = cx - rect2.left - dragOffsetX;
    const nextY = cy - rect2.top - dragOffsetY;
    const dx = nextX - dragTargetX;
    if (Math.abs(dx) > 1.5) {
      catFacingLeft.value = dx < 0;
      catVx = (dx < 0 ? -1 : 1) * Math.abs(catVx);
    }
    [dragTargetX, dragTargetY] = clampCatPx(nextX, nextY);
  };

  const onUp = () => {
    catDragging.value = false;
    catBaseY = catY.value;
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('touchmove', onMove as EventListener);
    window.removeEventListener('mouseup', onUp);
    window.removeEventListener('touchend', onUp);
  };

  window.addEventListener('mousemove', onMove);
  window.addEventListener('touchmove', onMove as EventListener, { passive: true });
  window.addEventListener('mouseup', onUp);
  window.addEventListener('touchend', onUp);
}

function onCatMouseDown(e: MouseEvent) {
  e.preventDefault();
  startCatDrag(e.clientX, e.clientY);
}

function onCatTouchStart(e: TouchEvent) {
  if (e.touches.length > 0) startCatDrag(e.touches[0].clientX, e.touches[0].clientY);
}

function playChibiIntro() {
  timers.forEach(clearTimeout);
  timers = [];
  stagePhase.value = 'idle-hidden';
  activePose.value = 'walk';
  line1Drawn.value = false;
  line2Drawn.value = false;

  requestAnimationFrame(() => {
    stagePhase.value = 'walking';
    timers.push(
      setTimeout(() => {
        activePose.value = 'hi';
        sparkleBurstKey.value++;
        stagePhase.value = 'waving';
        line1Drawn.value = true;
      }, 1550)
    );
    timers.push(
      setTimeout(() => {
        activePose.value = 'study';
        sparkleBurstKey.value++;
        stagePhase.value = 'idle';
        line2Drawn.value = true;
        if (!catFlying.value) {
          catFlying.value = true;
          nextTick(startCatPatrol);
        }
      }, 3750)
    );
  });
}

function syncWoodRails() {
  const cards = document.querySelectorAll<HTMLElement>('#domains-grid .hanging-wrap');
  if (!cards.length) return;
  rowTops.value = [...new Set([...cards].map((c) => c.offsetTop))];
}

function handleResize() {
  syncWoodRails();
  if (catFlying.value) {
    [catX.value, catY.value] = clampCatPx(catX.value, catY.value);
    catBaseY = catY.value;
  }
}

onMounted(async () => {
  setTimeout(playChibiIntro, 300);
  window.addEventListener('resize', handleResize);
  if (!profileState.value) {
    getSession().then((s) => {
      if (s?.user) getMyProfile(s.user.id);
    });
  }
  try {
    domains.value = await getDomainsWithStats();
  } catch (e) {
    loadError.value = e instanceof Error ? e.message : 'Lỗi tải danh mục.';
  } finally {
    loading.value = false;
    await nextTick();
    syncWoodRails();
  }
});

onUnmounted(() => {
  timers.forEach(clearTimeout);
  if (catRaf) cancelAnimationFrame(catRaf);
  window.removeEventListener('resize', handleResize);
});
</script>

<template>
  <div class="min-h-[100dvh] flex flex-col">
    <ParallaxSky variant="home" />
    <AppHeader />

    <main class="fluid-wrap relative z-10 flex-1">
      <section class="pt-8 pb-6 md:pt-12 md:pb-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div class="lg:col-span-5 hero-copy-col space-y-5">
          <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full washi-tape font-mono text-xs text-[#3B66A8]">
            <span>NOTEBOOK VOL. 01</span>
            <span>·</span>
            <span>CÙNG ĐỨC ĐÀO ÔN TẬP</span>
          </div>

          <h1 class="font-serif-display font-semibold text-[#1E242B] leading-[1.06]" style="font-size: clamp(1.9rem, 8.9cqw, 12rem);">
            <span class="block sm:whitespace-nowrap">Ôn tập từng chương.</span>
            <span class="block sm:whitespace-nowrap italic font-normal text-[#3B66A8]">Lưu dấu từng trang sách.</span>
          </h1>

          <p class="text-[#5A6570] leading-relaxed" style="font-size: clamp(0.95rem, 2.35cqw, 2.4rem);">
            Không gian học tập dễ thương &amp; tinh gọn theo 3 tầng <strong class="text-[#1E242B] font-medium">Lĩnh vực → Sách → Chương</strong>. Làm quiz có giải thích tức thì, lật flashcard và giữ nhịp học cùng bạn bè.
          </p>

          <div class="flex flex-wrap items-center pt-2" style="gap: clamp(10px, 1.8cqw, 22px);">
            <a href="#domains" class="btn-pastel rounded-full text-white font-medium inline-flex items-center gap-2 no-underline whitespace-nowrap" style="height: clamp(44px, 6.2cqw, 78px); padding-inline: clamp(22px, 3.6cqw, 48px); font-size: clamp(14px, 2.15cqw, 26px);">
              Mở tủ sách {{ String(domains.length || 9).padStart(2, '0') }} lĩnh vực →
            </a>
            <RouterLink to="/book/sql-cookbook" class="rounded-full bg-white/90 border border-[rgba(59,102,168,0.25)] hover:border-[#3B66A8] hover:-translate-y-0.5 text-[#1E242B] font-medium inline-flex items-center no-underline transition-all shadow-sm whitespace-nowrap" style="height: clamp(44px, 6.2cqw, 78px); padding-inline: clamp(20px, 3.2cqw, 44px); font-size: clamp(14px, 2.15cqw, 26px);">
              Mở SQL Cookbook
            </RouterLink>
          </div>
        </div>

        <div class="lg:col-span-7 relative">
          <svg class="float-slow hidden sm:block absolute -top-5 -right-3 w-8 h-8 text-[#93C5FD] z-20 pointer-events-none" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
          </svg>
          <div class="relative bg-white/95 p-3 sm:p-4 rounded-3xl border border-[rgba(59,102,168,0.14)] shadow-[0_24px_60px_-28px_rgba(59,102,168,0.28)]">
            <div class="absolute -top-3 left-8 px-4 py-1 rounded-sm washi-tape font-mono text-[11px] text-[#3B66A8] -rotate-2 z-10">
              with-duc-dao · atelier
            </div>

            <div class="banner-stage relative overflow-hidden rounded-2xl">
              <img src="/assets/hero-atelier.webp" alt="Minh họa bàn học màu nước WithĐứcĐào" class="w-full min-h-[250px] sm:min-h-0 aspect-[4/3] sm:aspect-[16/10] object-cover block" />

              <div class="absolute inset-0 pointer-events-none">
                <div class="notebook-ink flex flex-col items-start" style="gap: 1.6cqw;">
                  <span :class="{ 'is-drawn': line1Drawn }" class="ink-line font-mono font-semibold rounded bg-[#FEF08A] text-[#1E242B] shadow-sm -rotate-1" style="font-size: 1.95cqw; padding: 0.55cqw 1.35cqw;">
                    @withducdao
                  </span>
                  <div :class="{ 'is-drawn': line1Drawn }" class="ink-line flex flex-col items-start" style="gap: 1.2cqw;">
                    <span class="cutout-strip bg-[#3B66A8] text-white font-bold -rotate-1" style="font-size: 6cqw; padding: 0.75cqw 2.4cqw;">
                      Hi bạn, mình là
                    </span>
                    <span class="cutout-strip bg-[#FEF08A] text-[#1E242B] font-extrabold rotate-1" style="font-size: 8.4cqw; padding: 0.75cqw 2.6cqw; margin-left: 5.5cqw;">
                      Đức Đào
                    </span>
                  </div>
                  <div :class="{ 'is-drawn': line2Drawn }" class="ink-line -rotate-1" style="margin-left: 2.2cqw;">
                    <span class="cutout-strip bg-white text-[#1E242B] font-semibold inline-flex items-center" style="font-size: 3.5cqw; padding: 0.7cqw 2.2cqw; gap: 1.2cqw;">
                      <span>Cùng mở sách &amp; ôn tập nha</span>
                      <svg class="cute-star text-[#3B66A8] shrink-0" style="width: 3.2cqw; height: 3.2cqw;" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
                      </svg>
                    </span>
                  </div>
                </div>

                <div
                  @click="playChibiIntro"
                  :class="{
                    'is-walking': stagePhase === 'walking',
                    'is-waving': stagePhase === 'waving',
                    'is-idle': stagePhase === 'idle',
                  }"
                  class="chibi-stage pointer-events-auto"
                  title="Nhấn để Đức Đào chào lại nhé!"
                >
                  <img :src="getPoseSrc('walk')" alt="Chibi Đức Đào bước vào" :class="{ 'is-active': activePose === 'walk' }" class="chibi-pose" @error="handlePoseError($event, 'walk')" />
                  <img :src="getPoseSrc('hi')" alt="Chibi Đức Đào vẫy tay chào" :class="{ 'is-active': activePose === 'hi' }" class="chibi-pose" @error="handlePoseError($event, 'hi')" />
                  <img :src="getPoseSrc('study')" alt="Chibi Đức Đào rủ cùng học" :class="{ 'is-active': activePose === 'study' }" class="chibi-pose" @error="handlePoseError($event, 'study')" />
                  <template :key="sparkleBurstKey">
                    <svg v-if="sparkleBurstKey > 0" class="pose-sparkle is-bursting w-5 h-5 text-[#FEF08A]" style="--tx: -58px; --ty: -62px;" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"/></svg>
                    <svg v-if="sparkleBurstKey > 0" class="pose-sparkle is-bursting w-4 h-4 text-[#93C5FD]" style="--tx: 48px; --ty: -72px;" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"/></svg>
                    <svg v-if="sparkleBurstKey > 0" class="pose-sparkle is-bursting w-4 h-4 text-[#A7F3D0]" style="--tx: -68px; --ty: 18px;" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"/></svg>
                    <svg v-if="sparkleBurstKey > 0" class="pose-sparkle is-bursting w-5 h-5 text-[#FBCFE8]" style="--tx: 52px; --ty: 14px;" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"/></svg>
                  </template>
                </div>
              </div>
            </div>

            <div class="mt-3 px-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#5A6570]">
              <span>{{ String(domains.length || 9).padStart(2, '0') }} LĨNH VỰC · 11 TÀI LIỆU &amp; SÁCH · QUIZ &amp; FLASHCARD</span>
              <span class="text-[#4B745D]">● INVITE-ONLY + SUPABASE</span>
            </div>
          </div>
        </div>
      </section>

      <section id="domains" aria-labelledby="domains-heading" class="pt-5 pb-10 md:pt-7 md:pb-14">
        <div class="mb-2 flex flex-col md:flex-row md:items-stretch gap-3">
          <div class="shrink-0 space-y-2 pt-1">
            <span class="inline-block font-mono text-xs uppercase tracking-widest px-3 py-1 rounded-full bg-[#EEF3F8] text-[#3B66A8] font-medium">
              HANGING BOOKSHELF
            </span>
            <h2 id="domains-heading" class="font-serif-display font-semibold text-[#1E242B] leading-[1.08]" style="font-size: clamp(2.25rem, 4vw, 3.6rem);">
              Chọn Lĩnh vực để mở Sách
            </h2>
            <p class="text-sm sm:text-base text-[#5A6570]">
              {{ String(domains.length || 9).padStart(2, '0') }} lĩnh vực trong thư viện · 11 đầu sách &amp; tài liệu nền tảng sẵn sàng ôn tập
            </p>
          </div>

          <div id="cat-flight-zone" ref="catZoneRef" class="w-full md:w-auto md:flex-1 relative min-h-[145px] md:min-h-[185px] select-none">
            <div
              ref="catMoverRef"
              :class="['cat-mover', { 'is-flying': catFlying, 'is-dragging': catDragging }]"
              :style="{
                left: `${catX}px`,
                top: `${catY}px`,
              }"
              aria-hidden="true"
              title="Giữ và kéo bé mèo bay quanh vùng này nhé!"
              @mousedown="onCatMouseDown"
              @touchstart.passive="onCatTouchStart"
            >
              <div class="cat-flip" :class="{ 'is-flipped': !catFacingLeft }">
                <img src="/assets/cats/flying-cat.webp" alt="" class="flying-cat" />
              </div>
            </div>
          </div>
        </div>

        <p v-if="loadError" class="text-sm text-[#B91C1C] font-medium py-4">{{ loadError }}</p>
        <div v-else-if="loading" class="py-12 text-center font-mono text-sm text-[#5A6570]">Đang tải tủ sách từ Supabase...</div>

        <div v-else id="domains-stage" class="mt-4 relative">
          <div class="absolute inset-x-0 -top-6 bottom-0 pointer-events-none z-0 overflow-visible" aria-hidden="true">
            <img data-parallax="-0.07" src="/assets/withducdao-clouds-pack/02-floating-clouds/cloud-02.webp" alt="" class="parallax-cloud absolute top-14 -left-12 w-56 sm:w-72 opacity-70" />
            <img data-parallax="0.08" src="/assets/withducdao-clouds-pack/02-floating-clouds/cloud-05.webp" alt="" class="parallax-cloud absolute top-36 left-[28%] w-64 sm:w-80 opacity-60" />
            <img data-parallax="-0.06" src="/assets/withducdao-clouds-pack/02-floating-clouds/cloud-07.webp" alt="" class="parallax-cloud absolute top-20 right-[18%] w-60 sm:w-72 opacity-65" />
            <img data-parallax="0.09" src="/assets/withducdao-clouds-pack/02-floating-clouds/cloud-09.webp" alt="" class="parallax-cloud absolute bottom-4 -right-10 w-56 sm:w-72 opacity-70" />
            <img data-parallax="-0.11" src="/assets/withducdao-clouds-pack/03-sky-accents/washi-star-cluster.webp" alt="" class="parallax-cloud hidden sm:block absolute top-10 right-8 w-20 opacity-85" />
            <img data-parallax="0.1" src="/assets/withducdao-clouds-pack/03-sky-accents/tiny-cloud-heart.webp" alt="" class="parallax-cloud hidden md:block absolute bottom-10 left-[48%] w-16 opacity-80" />
          </div>

          <div id="wood-rails-layer" class="absolute inset-0 pointer-events-none z-10" aria-hidden="true">
            <div
              v-for="top in rowTops"
              :key="top"
              class="wood-rail w-full"
              :style="{ position: 'absolute', left: '0', top: `${top - 6}px` }"
            ></div>
          </div>

          <div id="domains-grid" class="grid gap-x-7 gap-y-10 relative z-10" style="grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));">
            <RouterLink
              v-for="(dom, idx) in domains"
              :key="dom.id"
              :to="`/domain/${dom.slug}`"
              class="hanging-wrap block no-underline text-[#1E242B]"
            >
              <span class="hanging-cord" aria-hidden="true"></span>
              <div class="chibi-peek" aria-hidden="true">
                <span class="speech-bubble">Học ngay!</span>
                <img :src="getPoseSrc('peek')" alt="" class="peek-img" @error="handlePoseError($event, 'peek')" />
              </div>
              <article class="hanging-frame h-full flex flex-col">
                <span class="atelier-clip" aria-hidden="true"></span>
                <div class="atelier-sheet flex-1 flex flex-col p-3">
                  <div class="relative overflow-hidden rounded-xl mb-3.5 bg-[#EEF3F8] border border-[rgba(30,36,43,0.06)]">
                    <img :src="resolveDomainCover(dom.slug)" :alt="`Bìa màu nước ${dom.title}`" class="w-full aspect-[4/3] object-cover block" />
                    <span class="absolute top-2.5 left-2.5 font-mono text-[11px] px-2.5 py-1 rounded-full bg-white/95 font-medium shadow-xs" :style="{ color: dom.accent_color }">
                      {{ dom.bookCount > 0 ? `${String(dom.bookCount).padStart(2, '0')} Sách` : 'Chờ sách' }}
                    </span>
                  </div>
                  <div class="px-1.5 pb-1 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 class="font-serif-display text-2xl font-semibold text-[#1E242B] mb-1">{{ ROMAN[idx] || idx + 1 }}. {{ dom.title }}</h3>
                      <p class="text-sm text-[#5A6570] mb-4">{{ dom.description }}</p>
                    </div>
                    <div class="pt-3 border-t border-dashed border-[rgba(30,36,43,0.14)] flex items-center justify-between text-xs font-mono">
                      <span :class="dom.slug === 'sql' ? 'text-[#4B745D]' : 'text-[#5A6570]'">
                        {{ dom.bookCount === 0 ? 'Thư mục trống' : dom.slug === 'sql' ? 'Có chương mẫu' : 'Khung sẵn sàng' }}
                      </span>
                      <span class="text-[#3B66A8] font-medium">{{ dom.bookCount === 0 ? 'Mở mục →' : 'Chọn sách →' }}</span>
                    </div>
                  </div>
                </div>
              </article>
            </RouterLink>
          </div>
        </div>
      </section>

      <section id="languages" aria-labelledby="languages-heading" class="pt-4 pb-14 md:pt-6 md:pb-20">
        <div class="mb-6 flex flex-col gap-2">
          <span class="inline-flex w-fit items-center gap-2 font-mono text-xs uppercase tracking-widest px-3 py-1 rounded-full bg-[#FFF2E5] text-[#A45624] font-medium">
            LANGUAGE NOTEBOOK
          </span>
          <h2 id="languages-heading" class="font-serif-display font-semibold text-[#1E242B] leading-[1.08]" style="font-size: clamp(2.25rem, 4vw, 3.6rem);">
            Chọn Ngôn ngữ để mở Sách
          </h2>
          <p class="text-sm sm:text-base text-[#5A6570]">
            Ba chiếc kệ nhỏ để bạn học ngoại ngữ theo nhịp riêng.
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
          <RouterLink
            v-for="(language, index) in LANGUAGES"
            :key="language.id"
            :to="`/language/${language.slug}`"
            :aria-label="`Mở kệ sách ${language.title}`"
            class="group relative min-h-[260px] overflow-hidden rounded-[28px] border p-5 sm:p-6 no-underline text-[#1E242B] shadow-[0_20px_48px_-32px_rgba(30,36,43,0.38)] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_28px_56px_-30px_rgba(30,36,43,0.42)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3B66A8]"
            :style="{ background: language.background, borderColor: `${language.accent_color}30` }"
          >
            <template v-if="language.coverImage">
              <img
                :src="encodeURI(language.coverImage)"
                :alt="`Minh họa ${language.title}`"
                class="pointer-events-none absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
              />
              <span
                aria-hidden="true"
                class="pointer-events-none absolute inset-0"
                style="background: linear-gradient(180deg, rgba(255,250,252,0.52) 0%, rgba(255,244,248,0.88) 56%, rgba(255,242,246,0.96) 100%);"
              />
            </template>
            <span
              v-else
              aria-hidden="true"
              class="absolute -right-7 -top-9 h-36 w-36 rounded-full opacity-50 transition-transform duration-500 group-hover:scale-125"
              :style="{ backgroundColor: `${language.accent_color}18` }"
            />
            <span
              aria-hidden="true"
              class="absolute right-8 top-8 font-serif-display text-7xl font-bold opacity-[0.07] sm:text-8xl"
              :style="{ color: language.accent_color }"
            >
              {{ language.code }}
            </span>

            <div class="relative flex h-full flex-col">
              <div class="flex items-start justify-between gap-3">
                <span
                  class="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 font-mono text-[11px] font-semibold tracking-wider shadow-sm"
                  :style="{ color: language.accent_color }"
                >
                  <span class="h-2 w-2 rounded-full" :style="{ backgroundColor: language.accent_color }" />
                  {{ language.code }} · LANGUAGE
                </span>
                <span class="text-4xl drop-shadow-sm sm:text-5xl" aria-hidden="true">{{ language.flag }}</span>
              </div>

              <div class="mt-7">
                <p class="mb-1 font-serif-display text-sm italic text-[#5A6570]">{{ language.note }}</p>
                <h3 class="font-serif-display text-3xl font-semibold tracking-tight sm:text-[2rem]">
                  {{ language.title }}
                </h3>
                <p class="mt-2 max-w-[28ch] text-sm leading-relaxed text-[#5A6570]">
                  {{ language.description }}
                </p>
              </div>

              <div class="mt-auto flex items-center justify-between border-t border-dashed pt-4 text-xs font-mono" :style="{ borderColor: `${language.accent_color}40` }">
                <span class="text-[#5A6570]">{{ String(index + 1).padStart(2, '0') }} / 03 · KỆ NGÔN NGỮ</span>
                <span class="inline-flex items-center gap-2 font-semibold transition-transform group-hover:translate-x-1" :style="{ color: language.accent_color }">
                  Mở kệ sách <span aria-hidden="true">→</span>
                </span>
              </div>
            </div>
          </RouterLink>
        </div>
      </section>

      <section id="contribute-banner" aria-labelledby="contribute-heading" class="pb-14 md:pb-20">
        <div class="relative isolate flex min-h-[320px] items-center justify-center overflow-hidden rounded-[28px] border border-[rgba(59,102,168,0.16)] bg-[#FBFAF4] shadow-[0_24px_56px_-28px_rgba(30,36,43,0.22)] sm:min-h-[360px]">
          <img
            :src="encodeURI('./assets/banner góp tài liệu.png')"
            alt=""
            aria-hidden="true"
            class="absolute inset-0 -z-10 h-full w-full object-cover object-center"
          />
          <div aria-hidden="true" class="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.92)_0%,rgba(255,255,255,0.82)_38%,rgba(255,255,255,0.08)_78%)]" />

          <div class="mx-auto flex max-w-3xl flex-col items-center px-5 py-10 text-center sm:px-8">
            <span class="inline-flex items-center gap-2 rounded-full bg-[#EEF3F8]/90 px-3 py-1 font-mono text-xs font-medium uppercase tracking-widest text-[#3B66A8]">
              COMMUNITY LIBRARY
            </span>
            <h2 id="contribute-heading" class="mt-4 font-serif-display font-semibold leading-[1.12] text-[#1E242B]" style="font-size: clamp(1.75rem, 3.2vw, 2.75rem);">
              Có tài liệu hay? Gửi lên cùng ôn tập nha!
            </h2>
            <p class="mt-3 max-w-xl text-sm leading-relaxed text-[#46515D] sm:text-base">
              Đóng góp sách, đề cương hoặc bộ quiz bạn tâm đắc để tụi mình cùng mở rộng thư viện cho mọi người.
            </p>
            <RouterLink
              to="/contribute"
              class="btn-pastel mt-6 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white no-underline shadow-sm sm:text-base"
            >
              <span>Đóng góp tài liệu</span>
              <span aria-hidden="true">→</span>
            </RouterLink>
          </div>
        </div>
      </section>
    </main>

    <AppFooter />
  </div>
</template>
