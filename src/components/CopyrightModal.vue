<script setup lang="ts">
import { watch, onUnmounted } from 'vue';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

let prevHtmlOverflow = '';
let prevBodyOverflow = '';
let prevBodyPos = '';
let prevBodyTop = '';
let prevBodyWidth = '';
let lockedY = 0;
let locked = false;

function lockScroll() {
  if (locked || typeof document === 'undefined') return;
  lockedY = window.scrollY || 0;
  prevHtmlOverflow = document.documentElement.style.overflow;
  prevBodyOverflow = document.body.style.overflow;
  prevBodyPos = document.body.style.position;
  prevBodyTop = document.body.style.top;
  prevBodyWidth = document.body.style.width;
  document.documentElement.style.overflow = 'hidden';
  document.body.style.overflow = 'hidden';
  document.body.style.position = 'fixed';
  document.body.style.top = `-${lockedY}px`;
  document.body.style.width = '100%';
  locked = true;
}

function unlockScroll() {
  if (!locked || typeof document === 'undefined') return;
  document.documentElement.style.overflow = prevHtmlOverflow;
  document.body.style.overflow = prevBodyOverflow;
  document.body.style.position = prevBodyPos;
  document.body.style.top = prevBodyTop;
  document.body.style.width = prevBodyWidth;
  locked = false;
  window.scrollTo(0, lockedY);
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.open) emit('close');
}

watch(
  () => props.open,
  (val) => {
    if (val) {
      lockScroll();
      window.addEventListener('keydown', onKeydown);
    } else {
      unlockScroll();
      window.removeEventListener('keydown', onKeydown);
    }
  },
  { immediate: true }
);

onUnmounted(() => {
  unlockScroll();
  window.removeEventListener('keydown', onKeydown);
});
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="open"
        class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1E242B]/50 backdrop-blur-sm overscroll-contain"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dmca-modal-title"
        @click.self="emit('close')"
      >
        <div class="w-full max-w-[600px] max-h-[88dvh] flex flex-col rounded-3xl bg-[#FAFBF7] border border-[rgba(59,102,168,0.2)] shadow-[0_28px_70px_-20px_rgba(30,36,43,0.45)] overflow-hidden">
          <div class="px-6 py-4 bg-white border-b border-[rgba(59,102,168,0.12)] flex items-center justify-between gap-3">
            <div class="flex items-center gap-2.5">
              <span class="washi-tape px-2.5 py-0.5 rounded-sm font-mono text-[11px] font-semibold text-[#3B66A8]">
                LEGAL &amp; FAIR USE
              </span>
              <h2 id="dmca-modal-title" class="font-serif-display text-xl font-bold text-[#1E242B]">
                Copyright &amp; DMCA
              </h2>
            </div>
            <button
              type="button"
              @click="emit('close')"
              class="w-8 h-8 rounded-full bg-[#EEF3F8] hover:bg-[#DCE6F2] text-[#1E242B] flex items-center justify-center cursor-pointer"
              aria-label="Close copyright notice"
            >
              ✕
            </button>
          </div>

          <div class="p-6 overflow-y-auto overscroll-contain space-y-4 text-sm text-[#1E242B] leading-relaxed">
            <section class="rounded-2xl bg-white border border-[rgba(59,102,168,0.12)] p-4">
              <h3 class="font-serif-display text-base font-bold text-[#3B66A8] mb-1">
                1. Independent Content
              </h3>
              <p class="text-[#5A6570] text-[13px]">
                All quizzes and flashcards on WithĐứcĐào are independently authored and paraphrased for personal educational self-study. This website does <strong>not</strong> host, store, share, or distribute original book PDFs or pirated materials in any form.
              </p>
            </section>

            <section class="rounded-2xl bg-white border border-[rgba(59,102,168,0.12)] p-4">
              <h3 class="font-serif-display text-base font-bold text-[#3B66A8] mb-1">
                2. Nominative Fair Use
              </h3>
              <p class="text-[#5A6570] text-[13px]">
                Book titles, chapter structures, and author names are referenced solely for topical identification and remain the intellectual property of their respective authors and publishers. WithĐứcĐào is not affiliated with, sponsored by, or endorsed by any publisher.
              </p>
            </section>

            <section class="rounded-2xl bg-[#EEF3F8]/70 border border-[#3B66A8]/20 p-4">
              <h3 class="font-serif-display text-base font-bold text-[#1E242B] mb-1">
                3. Takedown Notice (24–48h)
              </h3>
              <p class="text-[#5A6570] text-[13px] mb-2">
                If you are an author, publisher, or authorized rights holder and wish to request modification or removal of any content, please contact us directly at:
              </p>
              <a
                href="mailto:ducdaoduongggg@gmail.com?subject=%5BWithDucDao%5D%20Copyright%20%2F%20DMCA%20Inquiry"
                class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#3B66A8]/30 font-mono text-xs font-semibold text-[#3B66A8] no-underline hover:border-[#3B66A8]"
              >
                ducdaoduongggg@gmail.com
              </a>
              <p class="text-[12px] text-[#5A6570] mt-2">
                We commit to verifying and removing or modifying the reported material within <strong>24–48 hours</strong>.
              </p>
            </section>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 180ms ease;
}
.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
