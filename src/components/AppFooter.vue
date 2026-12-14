<script setup lang="ts">
import { ref } from 'vue';
import CopyrightModal from './CopyrightModal.vue';
import { publicAssetUrl } from '../lib/publicAsset';

const showCopyright = ref(false);
</script>

<template>
  <footer class="relative z-10 w-full mt-auto bg-[#3B66A8]/95 backdrop-blur-md border-t-2 border-dashed border-white/30 shadow-sm">
    <div class="container-fluid py-6 grid grid-cols-1 lg:grid-cols-12 items-center gap-4 text-sm text-white">
      <!-- Left: Logo -->
      <div class="lg:col-span-3 flex items-center justify-center lg:justify-start gap-2.5">
        <img :src="publicAssetUrl('assets/logo.webp')" alt="" class="w-7 h-7 rounded-lg object-cover border border-white/30" />
        <span class="font-serif-display text-xl font-semibold text-white">WithĐứcĐào</span>
      </div>

      <!-- Center: Legal Disclaimer -->
      <p class="lg:col-span-6 text-[11px] leading-relaxed text-white/80 text-center max-w-[660px] mx-auto">
        Disclaimer: All quizzes and flashcards are independently created for educational self-study. Book titles and author names are referenced solely for topical identification and remain the property of their respective copyright holders. Not affiliated with or endorsed by any author or publisher.
      </p>

      <!-- Right: About Links + DMCA Trigger + Stack -->
      <div class="lg:col-span-3 flex flex-col items-center lg:items-end gap-1.5 text-center lg:text-right">
        <div class="flex flex-wrap items-center justify-center lg:justify-end gap-2">
          <RouterLink
            to="/about"
            class="px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/30 font-mono text-[11px] font-semibold text-white no-underline transition-colors"
          >
            Về WithĐứcĐào
          </RouterLink>
          <RouterLink
            to="/about#updates"
            class="px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/30 font-mono text-[11px] font-semibold text-white no-underline transition-colors"
          >
            Có gì mới?
          </RouterLink>
        </div>
        <button
          type="button"
          @click="showCopyright = true"
          class="px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/30 font-mono text-[11px] font-semibold text-white transition-colors cursor-pointer"
        >
          Copyright &amp; DMCA
        </button>
        <span class="font-mono text-[11px] text-white/75">Vue 3 · Tailwind CSS · Supabase · GitHub Pages</span>
      </div>
    </div>

    <CopyrightModal :open="showCopyright" @close="showCopyright = false" />
  </footer>
</template>
