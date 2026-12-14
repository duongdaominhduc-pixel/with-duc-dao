<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue';

defineProps<{ variant?: 'home' | 'subpage' }>();

const assetBase = import.meta.env.BASE_URL || './';
function asset(path: string): string {
  return `${assetBase}${path.replace(/^\/+/, '')}`;
}

let targetY = 0;
let currentY = 0;
let rafId: number | null = null;

function runParallax() {
  currentY += (targetY - currentY) * 0.1;
  document.querySelectorAll<HTMLElement>('.parallax-cloud').forEach((el) => {
    const s = parseFloat(el.dataset.parallax || '0.06');
    el.style.transform = `translate3d(${(currentY * s * 0.45).toFixed(1)}px, ${(currentY * s).toFixed(1)}px, 0)`;
  });
  rafId = Math.abs(targetY - currentY) > 0.2 ? requestAnimationFrame(runParallax) : null;
}

function onScroll() {
  targetY = window.scrollY;
  if (!rafId) rafId = requestAnimationFrame(runParallax);
}

onMounted(() => {
  targetY = window.scrollY;
  currentY = window.scrollY;
  window.addEventListener('scroll', onScroll, { passive: true });
});

onUnmounted(() => {
  window.removeEventListener('scroll', onScroll);
  if (rafId) cancelAnimationFrame(rafId);
});
</script>

<template>
  <div class="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-gradient-to-b from-[#dcebf7]/70 via-[#eef6fb]/45 to-[#fbf7ee]/20" aria-hidden="true">
    <template v-if="variant === 'home'">
      <img data-parallax="0.06" :src="asset('assets/withducdao-clouds-pack/03-sky-accents/soft-sunbeam-glow.webp')" alt="" class="parallax-cloud absolute -top-24 -left-24 w-[420px] opacity-45" />
      <img data-parallax="-0.08" :src="asset('assets/withducdao-clouds-pack/01-curtain-clouds/curtain-left-1.webp')" alt="" class="parallax-cloud absolute -top-12 -left-28 w-[480px] opacity-65" />
      <img data-parallax="0.1" :src="asset('assets/withducdao-clouds-pack/01-curtain-clouds/curtain-right-1.webp')" alt="" class="parallax-cloud absolute top-10 -right-28 w-[460px] opacity-65" />
      <img data-parallax="-0.05" :src="asset('assets/withducdao-clouds-pack/02-floating-clouds/cloud-01.webp')" alt="" class="parallax-cloud absolute top-28 left-8 w-56 sm:w-72 opacity-75" />
      <img data-parallax="0.09" :src="asset('assets/withducdao-clouds-pack/02-floating-clouds/cloud-03.webp')" alt="" class="parallax-cloud absolute top-40 right-10 w-52 sm:w-64 opacity-75" />
      <img data-parallax="0.14" :src="asset('assets/withducdao-clouds-pack/03-sky-accents/mini-paper-plane.webp')" alt="" class="parallax-cloud hidden md:block absolute top-28 left-[42%] w-16 opacity-80" />
    </template>
    <template v-else>
      <img data-parallax="-0.06" :src="asset('assets/withducdao-clouds-pack/02-floating-clouds/cloud-04.webp')" alt="" class="parallax-cloud absolute top-20 -left-12 w-56 sm:w-72 opacity-60" />
      <img data-parallax="0.08" :src="asset('assets/withducdao-clouds-pack/02-floating-clouds/cloud-06.webp')" alt="" class="parallax-cloud absolute top-32 -right-10 w-56 sm:w-72 opacity-55" />
      <img data-parallax="-0.06" :src="asset('assets/withducdao-clouds-pack/02-floating-clouds/cloud-10.webp')" alt="" class="parallax-cloud absolute bottom-10 left-10 w-52 sm:w-64 opacity-50" />
      <img :src="asset('assets/withducdao-clouds-pack/03-sky-accents/sparkle-blue-1.webp')" alt="" class="hidden sm:block absolute top-28 right-16 w-10 opacity-75" />
    </template>
  </div>
</template>
