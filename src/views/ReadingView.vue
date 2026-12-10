<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import AppHeader from '../components/AppHeader.vue';
import ParallaxSky from '../components/ParallaxSky.vue';
import { getSession } from '../services/authService';
import { getChapterContext, type ChapterContext } from '../services/studyService';
import {
  countWords,
  evaluateReadingAttempt,
  getReadingByChapter,
  getReadingProgress,
  saveReadingHighlights,
  submitReadingAttempt,
  type ReadingAnswerMap,
  type ReadingEvaluationResult,
} from '../services/readingService';
import type {
  ChapterReadingData,
  ReadingEvidence,
  ReadingHighlight,
  ReadingSection,
} from '../types/reading';

type MobileTab = 'passage' | 'questions';
type HighlightColor = ReadingHighlight['color'];

interface TemplateSegment {
  type: 'text' | 'gap';
  text?: string;
  gapId?: string;
}

interface ParagraphSegment {
  text: string;
  color?: HighlightColor;
  evidence: boolean;
}

const route = useRoute();
const chapterId = computed(() => String(route.params.chapterId || ''));
const chapter = ref<ChapterContext | null>(null);
const reading = ref<ChapterReadingData | null>(null);
const loading = ref(true);
const loadError = ref('');
const mobileTab = ref<MobileTab>('passage');
const answers = ref<ReadingAnswerMap>({});
const highlights = ref<ReadingHighlight[]>([]);
const selectedText = ref('');
const selectedParagraph = ref('');
const highlightColor = ref<HighlightColor>('yellow');
const highlightMessage = ref('');
const focusedGapId = ref('');
const activeEvidence = ref<ReadingEvidence | null>(null);
const evaluated = ref<ReadingEvaluationResult | null>(null);
const submitted = ref(false);
const submitting = ref(false);
const submitMessage = ref('');
const startedAt = ref(Date.now());
const userId = ref('');
const paragraphElements: Record<string, HTMLElement> = {};

const backToBookPath = computed(() =>
  chapter.value?.book ? `/book/${chapter.value.book.slug}` : '/'
);

const totalQuestions = computed(() =>
  reading.value
    ? reading.value.sections.reduce(
        (total, section) =>
          total + (section.engine === 'choice' || section.engine === 'matching'
            ? section.items.length
            : section.gaps.length),
        0
      )
    : 0
);

const answeredCount = computed(() => {
  if (!reading.value) return 0;
  return reading.value.sections.reduce((total, section) => {
    const ids =
      section.engine === 'choice' || section.engine === 'matching'
        ? section.items.map((item) => item.id)
        : section.gaps.map((gap) => gap.id);
    return total + ids.filter((id) => {
      const answer = answers.value[id];
      return Array.isArray(answer)
        ? answer.length > 0
        : typeof answer === 'string' && answer.trim().length > 0;
    }).length;
  }, 0);
});

watch(
  chapterId,
  async (id) => {
    loading.value = true;
    loadError.value = '';
    chapter.value = null;
    reading.value = null;
    answers.value = {};
    evaluated.value = null;
    submitted.value = false;
    submitMessage.value = '';
    highlights.value = [];
    mobileTab.value = 'passage';

    try {
      const [chapterResult, readingResult, session] = await Promise.all([
        getChapterContext(id),
        getReadingByChapter(id),
        getSession(),
      ]);
      chapter.value = chapterResult;
      reading.value = readingResult;
      userId.value = session?.user?.id || '';
      startedAt.value = Date.now();

      if (session?.user?.id) {
        const progress = await getReadingProgress(id, session.user.id);
        highlights.value = progress.highlights;
      }
    } catch (error) {
      loadError.value =
        error instanceof Error ? error.message : 'Không tải được dữ liệu Reading Lab.';
    } finally {
      loading.value = false;
    }
  },
  { immediate: true }
);

function setParagraphRef(label: string, element: unknown) {
  if (element instanceof HTMLElement) paragraphElements[label] = element;
  else delete paragraphElements[label];
}

function captureSelection() {
  const selection = window.getSelection();
  const text = selection?.toString().trim() || '';
  const paragraph = selection?.anchorNode instanceof Element
    ? selection.anchorNode.closest<HTMLElement>('[data-paragraph]')
    : selection?.anchorNode?.parentElement?.closest<HTMLElement>('[data-paragraph]');

  if (!text || !paragraph || selection?.rangeCount !== 1) {
    selectedText.value = '';
    selectedParagraph.value = '';
    return;
  }

  const range = selection.getRangeAt(0);
  if (!paragraph.contains(range.commonAncestorContainer)) return;
  selectedText.value = text;
  selectedParagraph.value = paragraph.dataset.paragraph || '';
}

async function persistHighlights() {
  if (!userId.value) {
    highlightMessage.value = 'Không tìm thấy phiên đăng nhập để lưu ghi chú.';
    return;
  }
  highlightMessage.value = 'Đang lưu ghi chú...';
  const result = await saveReadingHighlights(chapterId.value, highlights.value);
  highlightMessage.value = result.ok
    ? 'Đã lưu highlight'
    : result.errorMessage || 'Không thể lưu highlight.';
}

async function addHighlight() {
  if (!selectedText.value || !selectedParagraph.value) return;
  highlights.value = [
    ...highlights.value,
    {
      id: crypto.randomUUID(),
      paragraph: selectedParagraph.value,
      text: selectedText.value,
      color: highlightColor.value,
    },
  ];
  selectedText.value = '';
  selectedParagraph.value = '';
  window.getSelection()?.removeAllRanges();
  await persistHighlights();
}

async function removeHighlight(id: string) {
  highlights.value = highlights.value.filter((highlight) => highlight.id !== id);
  await persistHighlights();
}

function getParagraphSegments(label: string, text: string): ParagraphSegment[] {
  const ranges: Array<{ start: number; end: number; color?: HighlightColor; evidence: boolean }> = [];
  let searchFrom = 0;

  for (const highlight of highlights.value.filter((item) => item.paragraph === label)) {
    const start = text.indexOf(highlight.text, searchFrom);
    if (start < 0) continue;
    ranges.push({ start, end: start + highlight.text.length, color: highlight.color, evidence: false });
    searchFrom = start + highlight.text.length;
  }

  if (activeEvidence.value?.paragraph === label && activeEvidence.value.quote) {
    const evidenceParts = activeEvidence.value.quote
      .split(/(?:\.{3}|…)/)
      .map((part) => part.trim())
      .filter(Boolean);
    for (const part of evidenceParts) {
      const start = text.indexOf(part);
      if (start >= 0) {
        ranges.unshift({
          start,
          end: start + part.length,
          color: 'yellow',
          evidence: true,
        });
      }
    }
  }

  const boundaries = [...new Set([0, text.length, ...ranges.flatMap(({ start, end }) => [start, end])])]
    .sort((left, right) => left - right);
  return boundaries.slice(0, -1).map((start, index) => {
    const end = boundaries[index + 1];
    const range = ranges.find((item) => start >= item.start && end <= item.end);
    return { text: text.slice(start, end), color: range?.color, evidence: range?.evidence ?? false };
  });
}

function paragraphSegmentClass(segment: ParagraphSegment): string {
  if (segment.evidence) return 'bg-[#FEF08A] ring-2 ring-[#F59E0B]/50 rounded-sm';
  if (segment.color === 'green') return 'bg-[#BBF7D0] rounded-sm';
  if (segment.color === 'pink') return 'bg-[#FBCFE8] rounded-sm';
  if (segment.color === 'yellow') return 'bg-[#FEF08A] rounded-sm';
  return '';
}

function getAnswerText(id: string): string {
  const answer = answers.value[id];
  return typeof answer === 'string' ? answer : '';
}

function setTextAnswer(id: string, event: Event) {
  const target = event.target;
  if (target instanceof HTMLInputElement) {
    answers.value = { ...answers.value, [id]: target.value };
  }
}

function isChoiceSelected(questionId: string, optionId: string): boolean {
  const answer = answers.value[questionId];
  return Array.isArray(answer) ? answer.includes(optionId) : answer === optionId;
}

function chooseOption(
  section: Extract<ReadingSection, { engine: 'choice' }>,
  questionId: string,
  optionId: string
) {
  if (submitted.value) return;
  if (section.question_type === 'multiple_choice_multi') {
    const current = answers.value[questionId];
    const selected = Array.isArray(current) ? current : current ? [current] : [];
    const updated = selected.includes(optionId)
      ? selected.filter((item) => item !== optionId)
      : [...selected, optionId];
    answers.value = { ...answers.value, [questionId]: updated };
  } else {
    answers.value = { ...answers.value, [questionId]: optionId };
  }
}

function getGapSegments(template: string, section: ReadingSection): TemplateSegment[] {
  const gapItems = section.engine === 'choice' || section.engine === 'matching' ? [] : section.gaps;
  const segments: TemplateSegment[] = [];
  const pattern = /\{\{(gap_[\w-]+)\}\}/g;
  let cursor = 0;
  let match = pattern.exec(template);

  while (match !== null) {
    if (match.index > cursor) {
      segments.push({ type: 'text', text: template.slice(cursor, match.index) });
    }
    const gapKey = match[1];
    const gap = gapItems.find((item) => item.gap_key === gapKey);
    segments.push({ type: 'gap', gapId: gap?.id });
    cursor = match.index + match[0].length;
    match = pattern.exec(template);
  }
  if (cursor < template.length) segments.push({ type: 'text', text: template.slice(cursor) });
  return segments;
}

function isWordLimitExceeded(section: ReadingSection, gapId: string): boolean {
  return section.engine !== 'choice' &&
    section.engine !== 'matching' &&
    Boolean(section.max_words) &&
    countWords(getAnswerText(gapId)) > section.max_words;
}

function selectWordBankWord(section: ReadingSection, word: string) {
  if (section.engine !== 'text_gap' && section.engine !== 'diagram_label') return;
  const blankGap =
    section.gaps.find((gap) => gap.id === focusedGapId.value) ||
    [...section.gaps].sort((a, b) => a.order_index - b.order_index)
      .find((gap) => !getAnswerText(gap.id));
  if (!blankGap) return;
  answers.value = { ...answers.value, [blankGap.id]: word };
}

function getResult(questionId: string) {
  return evaluated.value?.byId[questionId];
}

function showEvidence(evidence: ReadingEvidence) {
  activeEvidence.value = evidence;
  mobileTab.value = 'passage';
  nextTick(() => paragraphElements[evidence.paragraph]?.scrollIntoView({
    behavior: 'smooth',
    block: 'center',
  }));
}

async function submitAttempt() {
  if (!reading.value || submitted.value || submitting.value) return;
  evaluated.value = evaluateReadingAttempt(reading.value.sections, answers.value);
  submitted.value = true;
  submitting.value = true;
  submitMessage.value = '';
  const durationSeconds = Math.round((Date.now() - startedAt.value) / 1000);
  const result = await submitReadingAttempt(
    chapterId.value,
    evaluated.value.score,
    evaluated.value.totalQuestions,
    durationSeconds,
    answers.value
  );
  submitting.value = false;
  submitMessage.value = result.ok
    ? 'Kết quả đã được lưu.'
    : result.errorMessage || 'Không thể lưu kết quả.';
}

function retryAttempt() {
  answers.value = {};
  evaluated.value = null;
  submitted.value = false;
  submitMessage.value = '';
  startedAt.value = Date.now();
}

function sanitizeDiagramSvg(source: string): string {
  const parser = new DOMParser();
  const documentSvg = parser.parseFromString(source, 'image/svg+xml');
  const root = documentSvg.documentElement;
  if (root.localName !== 'svg' || documentSvg.querySelector('parsererror')) return '';

  const safeElements = new Set([
    'svg', 'g', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'path', 'text', 'tspan',
  ]);
  const safeAttributes = new Set([
    'viewBox', 'width', 'height', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'cx', 'cy', 'r', 'rx', 'ry',
    'd', 'points', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
    'text-anchor', 'font-size', 'font-family', 'transform',
  ]);

  for (const element of Array.from(documentSvg.querySelectorAll('*'))) {
    if (!safeElements.has(element.localName)) {
      element.remove();
      continue;
    }
    for (const attribute of Array.from(element.attributes)) {
      if (
        !safeAttributes.has(attribute.name) ||
        /url\s*\(|javascript:|data:/i.test(attribute.value)
      ) {
        element.removeAttribute(attribute.name);
      }
    }
  }
  return new XMLSerializer().serializeToString(root);
}

function getDiagramDataUri(source: string): string {
  const safeSvg = sanitizeDiagramSvg(source);
  return safeSvg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(safeSvg)}` : '';
}
</script>

<template>
  <div class="flex h-[100dvh] flex-col overflow-hidden">
    <ParallaxSky variant="subpage" />
    <div class="shrink-0">
      <AppHeader />
    </div>

    <main class="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden px-3 py-3 sm:px-5 lg:px-7">
      <div class="mb-3 flex shrink-0 items-center justify-between gap-3">
        <RouterLink
          :to="backToBookPath"
          class="inline-flex items-center gap-2 text-sm font-medium text-[#3B66A8] no-underline hover:text-[#1E242B]"
        >
          ← Quay lại sách
        </RouterLink>
        <div class="min-w-0 text-right">
          <h1 class="truncate font-serif-display text-lg font-bold text-[#1E242B] sm:text-xl">
            {{ reading?.title || 'Reading Lab' }}
          </h1>
          <p v-if="reading" class="font-mono text-[10px] text-[#5A6570] sm:text-xs">
            {{ reading.word_count }} TỪ · {{ reading.estimated_minutes }} PHÚT
          </p>
        </div>
      </div>

      <div v-if="loading" class="flex flex-1 items-center justify-center font-mono text-sm text-[#5A6570]">
        Đang tải bài đọc...
      </div>
      <div v-else-if="loadError" role="alert" class="rounded-2xl border border-[#B91C1C]/20 bg-white/90 p-8 text-center text-sm text-[#B91C1C]">
        {{ loadError }}
      </div>
      <div v-else-if="!reading" class="rounded-2xl border border-dashed border-[rgba(30,36,43,0.2)] bg-white/90 p-8 text-center text-[#5A6570]">
        Chương này chưa có dữ liệu Reading Lab.
        <RouterLink :to="backToBookPath" class="ml-1 text-[#3B66A8] underline">Quay lại mục lục sách</RouterLink>.
      </div>

      <template v-else>
        <div class="mb-2 grid shrink-0 grid-cols-2 gap-1 rounded-xl border border-[#3B66A8]/15 bg-white/85 p-1 md:hidden" role="tablist" aria-label="Chuyển khu vực Reading Lab">
          <button
            type="button"
            role="tab"
            :aria-selected="mobileTab === 'passage'"
            class="rounded-lg px-3 py-2 text-sm font-semibold transition-colors"
            :class="mobileTab === 'passage' ? 'bg-[#3B66A8] text-white' : 'text-[#5A6570]'"
            @click="mobileTab = 'passage'"
          >
            Bài đọc
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="mobileTab === 'questions'"
            class="rounded-lg px-3 py-2 text-sm font-semibold transition-colors"
            :class="mobileTab === 'questions' ? 'bg-[#3B66A8] text-white' : 'text-[#5A6570]'"
            @click="mobileTab = 'questions'"
          >
            Câu hỏi · {{ answeredCount }}/{{ totalQuestions }}
          </button>
        </div>

        <div class="grid min-h-0 flex-1 gap-3 md:grid-cols-2">
          <section
            class="min-h-0 flex-col overflow-hidden rounded-2xl border border-[#3B66A8]/15 bg-[#FFFDF9]/95 shadow-sm"
            :class="mobileTab === 'passage' ? 'flex' : 'hidden md:flex'"
            aria-label="Bài đọc"
          >
            <header class="flex shrink-0 items-center justify-between gap-3 border-b border-[#3B66A8]/10 bg-[#EEF3F8]/75 px-4 py-3">
              <div>
                <h2 class="font-serif-display text-lg font-bold text-[#1E242B]">Passage</h2>
                <p class="font-mono text-[10px] text-[#5A6570]">{{ reading.paragraphs.length }} ĐOẠN</p>
              </div>
              <span v-if="highlightMessage" class="text-right font-mono text-[10px] text-[#4B745D]">
                {{ highlightMessage }}
              </span>
            </header>

            <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5" @mouseup="captureSelection">
              <div
                v-if="selectedText"
                class="sticky top-0 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#D6A929]/30 bg-[#FFFBEB] p-2.5 shadow-sm"
                @mousedown.prevent
              >
                <span class="mr-auto max-w-[50%] truncate text-xs text-[#5A6570]">“{{ selectedText }}”</span>
                <select v-model="highlightColor" aria-label="Màu highlight" class="rounded-lg border border-[#D6A929]/35 bg-white px-2 py-1 text-xs">
                  <option value="yellow">Vàng</option>
                  <option value="green">Xanh</option>
                  <option value="pink">Hồng</option>
                </select>
                <button type="button" class="rounded-lg bg-[#3B66A8] px-3 py-1.5 text-xs font-semibold text-white" @click="addHighlight">
                  Highlight
                </button>
              </div>

              <article
                v-for="paragraph in reading.paragraphs"
                :key="paragraph.label"
                :ref="(element) => setParagraphRef(paragraph.label, element)"
                :data-paragraph="paragraph.label"
                class="mb-5 rounded-xl border border-transparent p-3 transition-colors last:mb-0"
                :class="activeEvidence?.paragraph === paragraph.label ? 'border-[#F59E0B]/40 bg-[#FFFBEB]/70' : ''"
              >
                <h3 class="mb-1.5 font-mono text-xs font-bold tracking-widest text-[#3B66A8]">
                  PARAGRAPH {{ paragraph.label }}
                </h3>
                <p class="whitespace-pre-line text-sm leading-7 text-[#27313A] sm:text-[15px]">
                  <span
                    v-for="(segment, index) in getParagraphSegments(paragraph.label, paragraph.text)"
                    :key="`${paragraph.label}-${index}`"
                    :class="paragraphSegmentClass(segment)"
                  >{{ segment.text }}</span>
                </p>
              </article>
            </div>

            <footer v-if="highlights.length" class="max-h-24 shrink-0 overflow-y-auto border-t border-[#3B66A8]/10 px-4 py-2">
              <div class="flex flex-wrap gap-1.5">
                <button
                  v-for="highlight in highlights"
                  :key="highlight.id"
                  type="button"
                  class="max-w-full truncate rounded-full border border-[#3B66A8]/10 px-2.5 py-1 text-[10px] text-[#5A6570] hover:border-[#B91C1C]/40"
                  :class="highlight.color === 'green' ? 'bg-[#BBF7D0]' : highlight.color === 'pink' ? 'bg-[#FBCFE8]' : 'bg-[#FEF08A]'"
                  :title="`Xóa ghi chú đoạn ${highlight.paragraph}`"
                  @click="removeHighlight(highlight.id)"
                >
                  {{ highlight.paragraph }} · {{ highlight.text }} ×
                </button>
              </div>
            </footer>
          </section>

          <section
            class="min-h-0 flex-col overflow-hidden rounded-2xl border border-[#4B745D]/20 bg-white/95 shadow-sm"
            :class="mobileTab === 'questions' ? 'flex' : 'hidden md:flex'"
            aria-label="Bộ câu hỏi"
          >
            <header class="flex shrink-0 items-center justify-between gap-3 border-b border-[#4B745D]/15 bg-[#ECFDF5]/70 px-4 py-3">
              <div>
                <h2 class="font-serif-display text-lg font-bold text-[#1E242B]">Bộ câu hỏi</h2>
                <p class="font-mono text-[10px] text-[#5A6570]">
                  {{ reading.sections.length }} SECTION{{ reading.sections.length === 1 ? '' : 'S' }}
                </p>
              </div>
              <div class="text-right">
                <p v-if="submitted && evaluated" class="font-mono text-sm font-bold text-[#3B66A8]">
                  {{ evaluated.score }} / {{ evaluated.totalQuestions }}
                </p>
                <p v-else class="font-mono text-xs text-[#5A6570]">{{ answeredCount }} / {{ totalQuestions }} đã trả lời</p>
                <p v-if="chapter" class="max-w-40 truncate text-[10px] text-[#5A6570]">Chương {{ chapter.chapter_number }}</p>
              </div>
            </header>

            <div class="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 py-4 sm:px-4">
              <section
                v-for="section in reading.sections"
                :key="section.id"
                class="rounded-xl border border-[rgba(30,36,43,0.1)] bg-[#FAFBF7] p-3 sm:p-4"
              >
                <div class="mb-3">
                  <p class="mb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#3B66A8]">
                    {{ section.question_type.replace(/_/g, ' ') }}
                  </p>
                  <p class="text-xs leading-relaxed text-[#5A6570]">{{ section.instruction }}</p>
                </div>

                <template v-if="section.engine === 'choice'">
                  <article
                    v-for="item in section.items"
                    :key="item.id"
                    class="mb-4 border-b border-[rgba(30,36,43,0.08)] pb-4 last:mb-0 last:border-0 last:pb-0"
                  >
                    <div class="mb-2 flex items-start gap-2">
                      <span class="shrink-0 rounded-md bg-[#EEF3F8] px-2 py-0.5 font-mono text-[10px] font-bold text-[#3B66A8]">
                        {{ String(item.order_index).padStart(2, '0') }}
                      </span>
                      <p class="text-sm font-medium leading-relaxed text-[#1E242B]">{{ item.prompt }}</p>
                    </div>
                    <div class="space-y-1.5 pl-1">
                      <button
                        v-for="option in item.options"
                        :key="option.id"
                        type="button"
                        :aria-pressed="isChoiceSelected(item.id, option.id)"
                        class="flex w-full items-start gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors"
                        :disabled="submitted"
                        :class="[
                          isChoiceSelected(item.id, option.id)
                            ? 'border-[#3B66A8]/50 bg-[#EEF3F8]'
                            : 'border-transparent bg-white hover:border-[#3B66A8]/25',
                          submitted && item.correct_option_ids.includes(option.id)
                            ? 'border-[#4B745D]/50 bg-[#ECFDF5]'
                            : '',
                        ]"
                        @click="chooseOption(section, item.id, option.id)"
                      >
                        <span
                          class="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center border border-[#3B66A8]/35 text-[9px]"
                          :class="section.question_type === 'multiple_choice_multi' ? 'rounded-sm' : 'rounded-full'"
                        >
                          {{ section.question_type === 'multiple_choice_multi' && isChoiceSelected(item.id, option.id) ? '✓' : item.options.findIndex((entry) => entry.id === option.id) + 1 }}
                        </span>
                        <span>{{ option.text }}</span>
                      </button>
                    </div>
                    <div v-if="getResult(item.id)" class="mt-3 rounded-lg border px-3 py-2" :class="getResult(item.id)?.isCorrect ? 'border-[#4B745D]/25 bg-[#ECFDF5]' : 'border-[#B91C1C]/20 bg-[#FEF2F2]'">
                      <p class="text-xs font-semibold" :class="getResult(item.id)?.isCorrect ? 'text-[#166534]' : 'text-[#B91C1C]'">
                        {{ getResult(item.id)?.isCorrect ? 'Chính xác' : `Đáp án: ${getResult(item.id)?.correctDisplay}` }}
                      </p>
                      <p class="mt-1 text-xs leading-relaxed text-[#35404A]">{{ item.explanation }}</p>
                      <button type="button" class="mt-2 text-xs font-semibold text-[#3B66A8] underline" @click="showEvidence(item.evidence)">
                        Xem dẫn chứng · đoạn {{ item.evidence.paragraph }}
                      </button>
                    </div>
                  </article>
                </template>

                <template v-else-if="section.engine === 'matching'">
                  <article
                    v-for="item in section.items"
                    :key="item.id"
                    class="mb-3 rounded-lg border border-[rgba(30,36,43,0.08)] bg-white p-2.5 last:mb-0"
                  >
                    <label :for="`match-${item.id}`" class="mb-2 flex items-start gap-2 text-sm font-medium text-[#1E242B]">
                      <span class="shrink-0 font-mono text-[10px] font-bold text-[#3B66A8]">{{ String(item.order_index).padStart(2, '0') }}</span>
                      <span>{{ item.prompt }}</span>
                    </label>
                    <select
                      :id="`match-${item.id}`"
                      :value="getAnswerText(item.id)"
                      :disabled="submitted"
                      class="w-full rounded-lg border border-[rgba(30,36,43,0.15)] bg-[#FAFBF7] px-3 py-2 text-xs"
                      @change="setTextAnswer(item.id, $event)"
                    >
                      <option value="">Chọn đáp án...</option>
                      <option
                        v-for="option in section.shared_options"
                        :key="option.id"
                        :value="option.id"
                        :disabled="!section.allow_reuse && section.items.some((other) => other.id !== item.id && getAnswerText(other.id) === option.id)"
                      >
                        {{ option.id }} · {{ option.text }}
                      </option>
                    </select>
                    <div v-if="getResult(item.id)" class="mt-2 rounded-lg border px-3 py-2" :class="getResult(item.id)?.isCorrect ? 'border-[#4B745D]/25 bg-[#ECFDF5]' : 'border-[#B91C1C]/20 bg-[#FEF2F2]'">
                      <p class="text-xs font-semibold" :class="getResult(item.id)?.isCorrect ? 'text-[#166534]' : 'text-[#B91C1C]'">
                        {{ getResult(item.id)?.isCorrect ? 'Chính xác' : `Đáp án: ${getResult(item.id)?.correctDisplay}` }}
                      </p>
                      <p class="mt-1 text-xs leading-relaxed text-[#35404A]">{{ item.explanation }}</p>
                      <button type="button" class="mt-2 text-xs font-semibold text-[#3B66A8] underline" @click="showEvidence(item.evidence)">
                        Xem dẫn chứng · đoạn {{ item.evidence.paragraph }}
                      </button>
                    </div>
                  </article>
                </template>

                <template v-else-if="section.engine === 'text_gap'">
                  <div v-if="section.word_bank?.length" class="mb-3 flex flex-wrap gap-1.5">
                    <button
                      v-for="word in section.word_bank"
                      :key="word.id"
                      type="button"
                      class="rounded-full border border-[#3B66A8]/20 bg-white px-2.5 py-1 text-xs text-[#3B66A8] hover:bg-[#EEF3F8]"
                      :disabled="submitted"
                      @click="selectWordBankWord(section, word.text)"
                    >
                      {{ word.text }}
                    </button>
                  </div>
                  <div
                    v-for="(block, blockIndex) in section.blocks"
                    :key="blockIndex"
                    class="mb-3 rounded-lg bg-white p-3 last:mb-0"
                  >
                    <h3 v-if="block.heading" class="mb-2 font-serif-display text-sm font-bold">{{ block.heading }}</h3>
                    <p v-if="block.body" class="text-sm leading-7">
                      <template v-for="(segment, index) in getGapSegments(block.body, section)" :key="index">
                        <span v-if="segment.type === 'text'">{{ segment.text }}</span>
                        <span v-else-if="segment.gapId" class="inline-flex flex-col align-middle">
                          <input
                            :value="getAnswerText(segment.gapId)"
                            :disabled="submitted"
                            :aria-label="`Câu ${String(section.gaps.find((gap) => gap.id === segment.gapId)?.order_index).padStart(2, '0')}`"
                            class="mx-1 w-28 rounded-md border bg-[#FFFEF8] px-2 py-1 text-sm focus:border-[#3B66A8] focus:outline-none"
                            :class="isWordLimitExceeded(section, segment.gapId) ? 'border-[#D97706]' : 'border-[#3B66A8]/35'"
                            @focus="focusedGapId = segment.gapId || ''"
                            @input="setTextAnswer(segment.gapId, $event)"
                          />
                          <span v-if="isWordLimitExceeded(section, segment.gapId)" class="mx-1 text-[9px] leading-tight text-[#B45309]">
                            Tối đa {{ section.max_words }} từ
                          </span>
                        </span>
                      </template>
                    </p>
                    <ul v-if="block.bullets?.length" class="space-y-2 pl-4">
                      <li v-for="(bullet, bulletIndex) in block.bullets" :key="bulletIndex" class="list-disc text-sm leading-7">
                        <template v-for="(segment, index) in getGapSegments(bullet, section)" :key="index">
                          <span v-if="segment.type === 'text'">{{ segment.text }}</span>
                          <input
                            v-else-if="segment.gapId"
                            :value="getAnswerText(segment.gapId)"
                            :disabled="submitted"
                            :aria-label="`Câu ${section.gaps.find((gap) => gap.id === segment.gapId)?.order_index}`"
                            class="mx-1 w-28 rounded-md border border-[#3B66A8]/35 bg-[#FFFEF8] px-2 py-1 text-sm"
                            @focus="focusedGapId = segment.gapId || ''"
                            @input="setTextAnswer(segment.gapId, $event)"
                          />
                        </template>
                      </li>
                    </ul>
                  </div>
                  <article v-for="gap in section.gaps" :key="gap.id" class="mb-2 rounded-lg border border-[rgba(30,36,43,0.08)] bg-white p-2.5 last:mb-0">
                    <div class="flex items-start gap-2">
                      <span class="font-mono text-[10px] font-bold text-[#3B66A8]">{{ String(gap.order_index).padStart(2, '0') }}</span>
                      <div v-if="getResult(gap.id)" class="min-w-0 flex-1 rounded-lg border px-3 py-2" :class="getResult(gap.id)?.isCorrect ? 'border-[#4B745D]/25 bg-[#ECFDF5]' : 'border-[#B91C1C]/20 bg-[#FEF2F2]'">
                        <p class="text-xs font-semibold" :class="getResult(gap.id)?.isCorrect ? 'text-[#166534]' : 'text-[#B91C1C]'">
                          {{ getResult(gap.id)?.isCorrect ? 'Chính xác' : `Đáp án: ${getResult(gap.id)?.correctDisplay}` }}
                        </p>
                        <p class="mt-1 text-xs leading-relaxed">{{ gap.explanation }}</p>
                        <button type="button" class="mt-2 text-xs font-semibold text-[#3B66A8] underline" @click="showEvidence(gap.evidence)">
                          Xem dẫn chứng · đoạn {{ gap.evidence.paragraph }}
                        </button>
                      </div>
                      <div v-else class="text-xs text-[#5A6570]">
                        Điền vào chỗ trống số {{ gap.order_index }}.
                        <p v-if="isWordLimitExceeded(section, gap.id)" class="mt-1 text-[10px] text-[#B45309]">
                          Câu trả lời vượt giới hạn {{ section.max_words }} từ.
                        </p>
                      </div>
                    </div>
                  </article>
                </template>

                <template v-else-if="section.engine === 'structured_gap'">
                  <table v-if="section.table" class="w-full border-collapse overflow-hidden rounded-lg bg-white text-left text-xs">
                    <thead>
                      <tr>
                        <th v-for="(header, index) in section.table.headers" :key="index" class="border border-[#3B66A8]/15 bg-[#EEF3F8] px-2 py-2 font-semibold">
                          {{ header }}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="(row, rowIndex) in section.table.rows" :key="rowIndex">
                        <td v-for="(cell, cellIndex) in row" :key="cellIndex" class="border border-[rgba(30,36,43,0.1)] px-2 py-2">
                          <template v-for="(segment, index) in getGapSegments(cell, section)" :key="index">
                            <span v-if="segment.type === 'text'">{{ segment.text }}</span>
                            <input
                              v-else-if="segment.gapId"
                              :value="getAnswerText(segment.gapId)"
                              :disabled="submitted"
                              :aria-label="`Câu ${section.gaps.find((gap) => gap.id === segment.gapId)?.order_index}`"
                              class="my-1 w-24 rounded-md border border-[#3B66A8]/35 bg-[#FFFEF8] px-2 py-1"
                              @focus="focusedGapId = segment.gapId || ''"
                              @input="setTextAnswer(segment.gapId, $event)"
                            />
                          </template>
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <ol v-if="section.flow_steps?.length" class="space-y-2">
                    <li v-for="(step, stepIndex) in section.flow_steps" :key="stepIndex" class="relative rounded-lg border border-[rgba(30,36,43,0.1)] bg-white p-3">
                      <span class="mb-1 block font-mono text-[10px] font-bold text-[#3B66A8]">
                        {{ String(stepIndex + 1).padStart(2, '0') }}{{ step.step_title ? ` · ${step.step_title}` : '' }}
                      </span>
                      <p class="text-sm leading-7">
                        <template v-for="(segment, index) in getGapSegments(step.body, section)" :key="index">
                          <span v-if="segment.type === 'text'">{{ segment.text }}</span>
                          <input
                            v-else-if="segment.gapId"
                            :value="getAnswerText(segment.gapId)"
                            :disabled="submitted"
                            :aria-label="`Câu ${section.gaps.find((gap) => gap.id === segment.gapId)?.order_index}`"
                            class="mx-1 w-28 rounded-md border border-[#3B66A8]/35 bg-[#FFFEF8] px-2 py-1 text-sm"
                            @focus="focusedGapId = segment.gapId || ''"
                            @input="setTextAnswer(segment.gapId, $event)"
                          />
                        </template>
                      </p>
                      <span
                        v-if="stepIndex < section.flow_steps.length - 1"
                        class="mt-1 block text-center font-mono text-lg leading-none text-[#3B66A8]"
                        aria-hidden="true"
                      >
                        ↓
                      </span>
                    </li>
                  </ol>

                  <article v-for="gap in section.gaps" :key="gap.id" class="mt-2">
                    <div v-if="getResult(gap.id)" class="rounded-lg border px-3 py-2" :class="getResult(gap.id)?.isCorrect ? 'border-[#4B745D]/25 bg-[#ECFDF5]' : 'border-[#B91C1C]/20 bg-[#FEF2F2]'">
                      <p class="text-xs font-semibold" :class="getResult(gap.id)?.isCorrect ? 'text-[#166534]' : 'text-[#B91C1C]'">
                        {{ String(gap.order_index).padStart(2, '0') }} · {{ getResult(gap.id)?.isCorrect ? 'Chính xác' : `Đáp án: ${getResult(gap.id)?.correctDisplay}` }}
                      </p>
                      <p class="mt-1 text-xs leading-relaxed">{{ gap.explanation }}</p>
                      <button type="button" class="mt-2 text-xs font-semibold text-[#3B66A8] underline" @click="showEvidence(gap.evidence)">
                        Xem dẫn chứng · đoạn {{ gap.evidence.paragraph }}
                      </button>
                    </div>
                    <p v-else-if="isWordLimitExceeded(section, gap.id)" class="text-[10px] text-[#B45309]">
                      Câu {{ gap.order_index }} vượt giới hạn {{ section.max_words }} từ.
                    </p>
                  </article>
                </template>

                <template v-else>
                  <div class="mb-3 overflow-hidden rounded-lg border border-[#3B66A8]/15 bg-white p-3">
                    <img
                      v-if="getDiagramDataUri(section.diagram_svg)"
                      :src="getDiagramDataUri(section.diagram_svg)"
                      alt="Sơ đồ câu hỏi"
                      class="mx-auto max-h-64 max-w-full object-contain"
                    />
                    <p v-else class="text-xs text-[#5A6570]">Sơ đồ không hợp lệ hoặc không được hỗ trợ.</p>
                  </div>
                  <div v-if="section.word_bank?.length" class="mb-3 flex flex-wrap gap-1.5">
                    <button
                      v-for="word in section.word_bank"
                      :key="word.id"
                      type="button"
                      class="rounded-full border border-[#3B66A8]/20 bg-white px-2.5 py-1 text-xs text-[#3B66A8] hover:bg-[#EEF3F8]"
                      :disabled="submitted"
                      @click="selectWordBankWord(section, word.text)"
                    >
                      {{ word.text }}
                    </button>
                  </div>
                  <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label v-for="gap in section.gaps" :key="gap.id" class="flex items-center gap-2 rounded-lg border border-[rgba(30,36,43,0.1)] bg-white p-2.5">
                      <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EEF3F8] font-mono text-xs font-bold text-[#3B66A8]">
                        {{ gap.order_index }}
                      </span>
                      <input
                        :value="getAnswerText(gap.id)"
                        :disabled="submitted"
                        :aria-label="`Điền nhãn ${gap.order_index}`"
                        placeholder="Nhãn..."
                        class="min-w-0 flex-1 rounded-md border border-[#3B66A8]/25 bg-[#FFFEF8] px-2 py-1.5 text-sm focus:outline-none"
                        @focus="focusedGapId = gap.id"
                        @input="setTextAnswer(gap.id, $event)"
                      />
                      <span v-if="getResult(gap.id)" class="text-[10px] font-semibold" :class="getResult(gap.id)?.isCorrect ? 'text-[#166534]' : 'text-[#B91C1C]'">
                        {{ getResult(gap.id)?.isCorrect ? 'Đúng' : 'Sai' }}
                      </span>
                    </label>
                  </div>
                  <p
                    v-for="gap in section.gaps.filter((item) => isWordLimitExceeded(section, item.id))"
                    :key="`${gap.id}-limit`"
                    class="mt-1 text-[10px] text-[#B45309]"
                  >
                    Câu {{ gap.order_index }} vượt giới hạn {{ section.max_words }} từ.
                  </p>
                  <article v-for="gap in section.gaps" :key="`${gap.id}-result`">
                    <div v-if="getResult(gap.id)" class="mt-2 rounded-lg border px-3 py-2" :class="getResult(gap.id)?.isCorrect ? 'border-[#4B745D]/25 bg-[#ECFDF5]' : 'border-[#B91C1C]/20 bg-[#FEF2F2]'">
                      <p v-if="!getResult(gap.id)?.isCorrect" class="text-xs font-semibold text-[#B91C1C]">
                        {{ gap.order_index }} · Đáp án: {{ getResult(gap.id)?.correctDisplay }}
                      </p>
                      <p class="text-xs leading-relaxed">{{ gap.explanation }}</p>
                      <button type="button" class="mt-2 text-xs font-semibold text-[#3B66A8] underline" @click="showEvidence(gap.evidence)">
                        Xem dẫn chứng · đoạn {{ gap.evidence.paragraph }}
                      </button>
                    </div>
                  </article>
                </template>
              </section>
            </div>

            <footer class="shrink-0 border-t border-[#4B745D]/15 bg-white/95 p-3">
              <div v-if="submitMessage" class="mb-2 text-center text-xs" :class="submitMessage.startsWith('Không') ? 'text-[#B91C1C]' : 'text-[#4B745D]'">
                {{ submitMessage }}
              </div>
              <div class="flex gap-2">
                <button
                  v-if="submitted"
                  type="button"
                  class="h-10 flex-1 rounded-full border border-[rgba(30,36,43,0.16)] bg-white text-sm font-semibold text-[#3B66A8]"
                  @click="retryAttempt"
                >
                  Làm lại
                </button>
                <button
                  v-else
                  type="button"
                  class="h-10 flex-1 rounded-full btn-pastel text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  :disabled="submitting || totalQuestions === 0"
                  @click="submitAttempt"
                >
                  {{ submitting ? 'Đang lưu...' : 'Nộp bài & xem giải thích' }}
                </button>
              </div>
            </footer>
          </section>
        </div>
      </template>
    </main>
  </div>
</template>
