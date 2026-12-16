<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import AppHeader from '../components/AppHeader.vue';
import AppFooter from '../components/AppFooter.vue';
import ParallaxSky from '../components/ParallaxSky.vue';
import MonthlyStampBookModal from '../components/MonthlyStampBookModal.vue';
import {
  getDomainsWithStats,
  getLanguagesWithStats,
  resolveBookCover,
  resolveDomainCover,
  type DomainItem,
} from '../services/catalogService';
import { getSession, getMyProfile, profileState } from '../services/authService';
import { getRetentionSummary, getReviewQueue, retentionSummaryState } from '../services/retentionService';
import { loadCatalog, type RawBook, type RawChapter } from '../lib/contentLoader';
import { useSkinStore } from '../stores/skinStore';
import type { LanguageItem } from '../lib/languages';
import { UEL_DEFAULT_PINNED, type UelCourse } from '../lib/uElCourses';
import { getUelCourses } from '../services/uelService';
import { publicAssetUrl } from '../lib/publicAsset';

const router = useRouter();
const { getPoseSrc, handlePoseError } = useSkinStore();

type ShelfTab = 'domains' | 'languages' | 'uel';
type ShelfFilter = 'all' | 'pinned' | 'active' | 'passed';
type DrawerKind = 'domain' | 'language' | 'uel';

interface ShelfItem {
  key: string;
  kind: 'domain' | 'language';
  slug: string;
  title: string;
  description: string;
  accent: string;
  bookCount: number;
  cover: string;
  roman?: string;
  code?: string;
  flag?: string;
  booksPreview: string[];
}

interface DrawerBook {
  slug: string;
  title: string;
  author: string;
  description: string;
  cover: string;
  chapterCount: number;
  totalQuestions: number;
  totalFlashcards: number;
}

const PIN_KEY = 'withducdao_pinned_shelf_v2';
const ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

const domains = ref<DomainItem[]>([]);
const languages = ref<Array<LanguageItem & { bookCount: number }>>([]);
const rawBooks = ref<RawBook[]>([]);
const rawChapters = ref<RawChapter[]>([]);
// Học phần UEL là dữ liệu động từ Supabase (uelService) — trống cho tới khi có bản ghi thật.
const uelCourses = ref<UelCourse[]>([]);
const uelLoading = ref(true);
const loading = ref(true);
const loadError = ref('');

const activeTab = ref<ShelfTab>('domains');
const shelfFilter = ref<ShelfFilter>('all');
const showAllShelf = ref(false);
const query = ref('');
const pinnedKeys = ref<string[]>(loadPinned());

const drawerKind = ref<DrawerKind | null>(null);
const drawerSlug = ref('');
const drawerLoading = ref(false);

const shelfItems = computed<ShelfItem[]>(() => [
  ...domains.value.map((d, i) => ({
    key: `domain:${d.slug}`,
    kind: 'domain' as const,
    slug: d.slug,
    title: d.title,
    description: d.description,
    accent: d.accent_color,
    bookCount: d.bookCount,
    cover: resolveDomainCover(d.slug),
    roman: ROMANS[i] || String(i + 1),
    booksPreview: previewTitles('domain', d.slug),
  })),
  ...languages.value.map((l) => ({
    key: `language:${l.slug}`,
    kind: 'language' as const,
    slug: l.slug,
    title: l.title,
    description: l.description,
    accent: l.accent_color,
    bookCount: l.bookCount,
    cover: l.coverImage ? publicAssetUrl(l.coverImage) : '',
    code: l.code,
    flag: l.flag,
    booksPreview: previewTitles('language', l.slug),
  })),
]);

const uelCount = computed(() => uelCourses.value.length);

function previewTitles(kind: 'domain' | 'language', slug: string): string[] {
  return rawBooks.value
    .filter((b) =>
      kind === 'domain'
        ? b.domain_id === domains.value.find((d) => d.slug === slug)?.id && !b.language_slug
        : b.language_slug === slug,
    )
    .sort((a, b) => a.order_index - b.order_index)
    .slice(0, 2)
    .map((b) => b.title);
}

function isPinned(key: string): boolean {
  return pinnedKeys.value.includes(key);
}

function togglePin(key: string) {
  pinnedKeys.value = pinnedKeys.value.includes(key)
    ? pinnedKeys.value.filter((k) => k !== key)
    : [...pinnedKeys.value, key];
  try {
    localStorage.setItem(PIN_KEY, JSON.stringify(pinnedKeys.value));
  } catch {
    // ignore storage errors
  }
}

function loadPinned(): string[] {
  try {
    const raw = localStorage.getItem(PIN_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed)) return parsed.filter((x) => typeof x === 'string');
  } catch {
    // fall through to defaults
  }
  return [
    'domain:sql',
    'domain:product-sense',
    'language:japanese',
    ...UEL_DEFAULT_PINNED.map((s) => `uel:${s}`),
  ];
}

// --- Retention summary / stamps ---
const summary = computed(() => retentionSummaryState.value);
const showStampModal = ref(false);

function toVnIso(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

const weekStamps = computed(() => {
  const labels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  const todayStr = summary.value?.todayDate || toVnIso(new Date());
  const today = new Date(`${todayStr}T00:00:00`);
  const jsDay = today.getDay();
  const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
  const active = new Set(summary.value?.activeWeekDates || []);
  return labels.map((label, idx) => {
    const d = new Date(today);
    d.setDate(today.getDate() + mondayOffset + idx);
    const iso = toVnIso(d);
    return { label, iso, done: active.has(iso), isToday: iso === todayStr, icon: active.has(iso) ? '★' : '·' };
  });
});

const weekDoneCount = computed(() => weekStamps.value.filter((d) => d.done).length);
const weekPct = computed(() => Math.round((weekDoneCount.value / 7) * 100));
const stampMonthLabel = computed(() => {
  const todayStr = summary.value?.todayDate || toVnIso(new Date());
  const [, m, y] = todayStr.split('-');
  return `T${Number(m)} ${y}`;
});

// Đóng dấu hôm nay trong phiên (ui-only khi summary chưa có bản ghi thật).
const todayStamped = ref(false);
watch(summary, (s) => {
  const today = weekStamps.value.find((d) => d.isToday);
  todayStamped.value = Boolean(s && today?.done);
});

// --- User / greeting ---
// Tên thân thiện cho headline: map handle/email thô của chủ sở hữu (vd ducddmk24406)
// thành "Đức Đào" thay vì lộ handle; guest/chưa tải hồ sơ cũng rơi về tên này.
const displayName = computed(() => {
  const raw = profileState.value?.display_name?.trim() ?? '';
  return raw || 'Ban hoc';
  const normalized = raw
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  if (!raw) return 'Đức Đào';
  if (normalized.includes('ducddm') || normalized.includes('ducdao')) return 'Đức Đào';
  if (raw.includes('@') || (/^[a-z0-9._-]+$/i.test(raw) && /\d/.test(raw))) return 'bạn';
  return raw;
});

// --- Balcony & chibi intro ---
// Ban công cố định buổi sáng — không còn chế độ Chiều/Tối.
const BALCONY_DAY = publicAssetUrl('assets/atelier/balcony-day.webp');
// Chibi intro (copy nguyên xi từ web cũ 742bc81): bước vào -> vẫy tay (text hiện) -> ngồi học (text 2)
const stagePhase = ref<'idle-hidden' | 'walking' | 'waving' | 'idle'>('idle-hidden');
const activePose = ref<'walk' | 'hi' | 'study'>('walk');
const sparkleBurstKey = ref(0);
const line1Drawn = ref(false);
const line2Drawn = ref(false);
let introTimers: ReturnType<typeof setTimeout>[] = [];

function playIntro() {
  introTimers.forEach(clearTimeout);
  introTimers = [];
  stagePhase.value = 'idle-hidden';
  activePose.value = 'walk';
  line1Drawn.value = false;
  line2Drawn.value = false;

  requestAnimationFrame(() => {
    stagePhase.value = 'walking';
    introTimers.push(
      setTimeout(() => {
        activePose.value = 'hi';
        sparkleBurstKey.value++;
        stagePhase.value = 'waving';
        line1Drawn.value = true;
      }, 1550)
    );
    introTimers.push(
      setTimeout(() => {
        activePose.value = 'study';
        sparkleBurstKey.value++;
        stagePhase.value = 'idle';
        line2Drawn.value = true;
      }, 3750)
    );
  });
}

function poseSrc(pose: 'walk' | 'hi' | 'study' | 'peek'): string {
  return getPoseSrc(pose);
}

function onPoseError(event: Event, pose: 'walk' | 'hi' | 'study' | 'peek') {
  handlePoseError(event, pose);
}

// --- Continue learning / review queue ---
const continueItem = computed(() => summary.value?.continueItem ?? null);
const continuePct = computed(() => {
  const c = continueItem.value;
  if (!c) return 0;
  const total = (c.totalQuestions || 0) + (c.totalFlashcards || 0);
  if (!total) return 0;
  const done = (c.masteredFlashcards || 0) + (c.bestScore ? Math.round(((c.bestScore / 100) * (c.totalQuestions || 0))) : 0);
  return Math.min(100, Math.round((done / total) * 100));
});

interface FlipCard { kind: 'flashcard' | 'quiz'; front: string; back: string; source: string; }
const flipCards = ref<FlipCard[]>([]);
const flipIndex = ref(0);
const flipFlipped = ref(false);
const currentFlip = computed(() => flipCards.value[flipIndex.value] ?? null);
const flipTotal = computed(() => flipCards.value.length);
const warmupBadge = computed(() => (flipFlipped.value ? 'ĐÃ LẬT' : 'THỬ 1 THẺ'));

const reviewByBook = computed(() => {
  const by = summary.value?.byBook ?? {};
  return Object.values(by)
    .map((b) => ({ title: b.bookTitle, count: (b.wrongQuizCount || 0) + (b.reviewFlashcardCount || 0) }))
    .filter((b) => b.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);
});

const uelReviewCount = computed(() => uelCourses.value.filter((c) => !c.completed).length);
const totalWrong = computed(() => summary.value?.totalWrongQuizzes ?? 0);
const totalReviewFlash = computed(() => summary.value?.totalReviewFlashcards ?? 0);

function nextFlip() {
  if (flipCards.value.length <= 1) { flipFlipped.value = false; return; }
  flipIndex.value = (flipIndex.value + 1) % flipCards.value.length;
  flipFlipped.value = false;
}

function flipCard() {
  flipFlipped.value = !flipFlipped.value;
}

async function loadFlipCards() {
  try {
    const queue = await getReviewQueue();
    const cards: FlipCard[] = [];
    for (const f of queue.flashcards.slice(0, 12)) {
      cards.push({ kind: 'flashcard', front: f.frontText, back: f.backText, source: f.bookTitle });
    }
    for (const q of queue.quizzes.slice(0, 12)) {
      const answer = q.options
        .filter((o) => q.correctOptionIds.includes(o.id))
        .map((o) => o.text)
        .join(' · ');
      cards.push({ kind: 'quiz', front: q.prompt, back: answer || q.explanation, source: q.bookTitle });
    }
    flipCards.value = cards;
    flipIndex.value = 0;
    flipFlipped.value = false;
  } catch {
    flipCards.value = [];
  }
}

// --- Search suggestions ---
const showSearchResults = ref(false);
interface SearchHit { label: string; sub: string; type: 'domain' | 'language' | 'uel' | 'book'; slug: string; }
const searchHits = computed<SearchHit[]>(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return [];
  const hits: SearchHit[] = [];
  for (const it of shelfItems.value) {
    if (`${it.title} ${it.slug} ${it.description}`.toLowerCase().includes(q)) {
      hits.push({ label: it.title, sub: it.kind === 'domain' ? 'Lĩnh vực' : 'Ngôn ngữ', type: it.kind, slug: it.slug });
    }
  }
  for (const c of uelCourses.value) {
    if (`${c.title} ${c.slug} ${c.desc}`.toLowerCase().includes(q)) {
      hits.push({ label: c.title, sub: 'Học phần UEL', type: 'uel', slug: c.slug });
    }
  }
  for (const b of rawBooks.value) {
    if (`${b.title} ${b.author}`.toLowerCase().includes(q)) {
      hits.push({ label: b.title, sub: b.author || 'Sách', type: 'book', slug: b.slug });
    }
  }
  return hits.slice(0, 8);
});

function goToHit(hit: SearchHit) {
  showSearchResults.value = false;
  if (hit.type === 'book') { router.push(`/book/${hit.slug}`); return; }
  if (hit.type === 'uel') { activeTab.value = 'uel'; void openDrawer('uel', hit.slug); return; }
  activeTab.value = hit.type === 'domain' ? 'domains' : 'languages';
  void openDrawer(hit.type === 'domain' ? 'domain' : 'language', hit.slug);
}

function quickJump(kind: 'domain' | 'language', slug: string) {
  activeTab.value = kind === 'domain' ? 'domains' : 'languages';
  void openDrawer(kind, slug);
}

function scrollToBookshelf() {
  document.getElementById('bookshelf')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function goToBook(slug: string) {
  if (uelCourses.value.some((course) => course.bookSlug === slug)) {
    router.push(`/uel/${slug}`);
    return;
  }
  router.push(`/book/${slug}`);
}

function goToDomain(slug: string) {
  router.push(`/domain/${slug}`);
}

function goToLanguage(slug: string) {
  router.push(`/language/${slug}`);
}

function goToReview() {
  router.push('/review');
}

// --- Shelf filtering (by active tab) ---
const filterDefs = computed<Array<{ id: ShelfFilter; label: string }>>(() =>
  activeTab.value === 'uel'
    ? [
        { id: 'all', label: 'Tất cả' },
        { id: 'pinned', label: '★ Đang học' },
        { id: 'passed', label: '✓ Đã đạt' },
      ]
    : [
        { id: 'all', label: 'Tất cả' },
        { id: 'pinned', label: '★ Đã ghim' },
        { id: 'active', label: 'Đang cày' },
      ],
);

// Số cột của grid kệ theo breakpoint Tailwind (grid-cols-1 sm:2 lg:3 xl:4 2xl:5)
// → khi chưa mở rộng, kệ chỉ hiện đúng 1 hàng đầu tiên ở mọi độ rộng màn hình.
const shelfViewportWidth = ref(window.innerWidth);

function updateShelfCols() {
  shelfViewportWidth.value = window.innerWidth;
}

const firstRowCount = computed(() => {
  const w = shelfViewportWidth.value;
  if (w >= 1536) return 5;
  if (w >= 1280) return 4;
  if (w >= 1024) return 3;
  if (w >= 640) return 2;
  return 1;
});

const visibleShelfItems = computed<ShelfItem[]>(() => {
  if (activeTab.value === 'uel') return [];
  const q = query.value.trim().toLowerCase();
  let items = shelfItems.value.filter((i) => i.kind === (activeTab.value === 'domains' ? 'domain' : 'language'));
  if (q) {
    items = items.filter((i) => `${i.title} ${i.description} ${i.slug}`.toLowerCase().includes(q));
  }
  if (shelfFilter.value === 'pinned') items = items.filter((i) => isPinned(i.key));
  else if (shelfFilter.value === 'active') items = items.filter((i) => i.bookCount > 0);
  items = [...items].sort((a, b) => Number(isPinned(b.key)) - Number(isPinned(a.key)));
  // Chưa bấm "Xem tất cả": chỉ hiện đúng 1 hàng đầu tiên theo độ rộng hiện tại.
  if (shelfFilter.value === 'all' && !showAllShelf.value && !q) {
    items = items.slice(0, firstRowCount.value);
  }
  return items;
});

const visibleUelCourses = computed<UelCourse[]>(() => {
  if (activeTab.value !== 'uel') return [];
  const q = query.value.trim().toLowerCase();
  let items = [...uelCourses.value];
  if (q) items = items.filter((c) => `${c.title} ${c.desc} ${c.slug}`.toLowerCase().includes(q));
  if (shelfFilter.value === 'pinned') items = items.filter((c) => isPinned(`uel:${c.slug}`));
  else if (shelfFilter.value === 'passed') items = items.filter((c) => c.completed);
  const sorted = items.sort((a, b) => Number(isPinned(`uel:${b.slug}`)) - Number(isPinned(`uel:${a.slug}`)));
  if (shelfFilter.value === 'all' && !showAllShelf.value && !q) {
    return sorted.slice(0, firstRowCount.value);
  }
  return sorted;
});

// Nút "Xem tất cả" chỉ hiện khi số mục thực sự vượt quá 1 hàng ở độ rộng hiện tại.
const shelfHasMore = computed(() => {
  if (showAllShelf.value || shelfFilter.value !== 'all' || query.value.trim()) return false;
  const total = activeTab.value === 'uel'
    ? uelCourses.value.length
    : activeTab.value === 'domains'
      ? domains.value.length
      : languages.value.length;
  return total > firstRowCount.value;
});

const showToggleButton = computed(() =>
  shelfHasMore.value || (showAllShelf.value && shelfFilter.value === 'all' && !query.value.trim()),
);

const showAllLabel = computed(() => {
  if (showAllShelf.value) return 'Thu gọn kệ ↑';
  if (activeTab.value === 'uel') return `Xem tất cả ${uelCourses.value.length} học phần →`;
  if (activeTab.value === 'domains') return `Xem tất cả ${domains.value.length} lĩnh vực →`;
  return `Xem tất cả ${languages.value.length} ngôn ngữ →`;
});

function setTab(tab: ShelfTab) {
  activeTab.value = tab;
  shelfFilter.value = 'all';
  showAllShelf.value = false;
  closeDrawer();
}

function setFilter(f: ShelfFilter) {
  shelfFilter.value = f;
}

function toggleShowAllShelf() {
  showAllShelf.value = !showAllShelf.value;
}

// --- Drawer (slide-over detail) ---
const drawerCourse = computed<UelCourse | null>(() =>
  drawerKind.value === 'uel' ? (uelCourses.value.find((c) => c.slug === drawerSlug.value) ?? null) : null,
);
// Book destination for a UEL drawer: explicit bookSlug wins; otherwise fall
// back to a synced catalog book sharing the course slug (UEL dual layer).
const drawerBookSlug = computed<string | undefined>(() => {
  const course = drawerCourse.value;
  if (!course) return undefined;
  if (course.bookSlug) return course.bookSlug;
  return rawBooks.value.find((b) => b.slug === course.slug)?.slug;
});
const drawerItem = computed<ShelfItem | null>(() => {
  if (!drawerSlug.value) return null;
  if (drawerKind.value === 'domain') return shelfItems.value.find((i) => i.kind === 'domain' && i.slug === drawerSlug.value) ?? null;
  if (drawerKind.value === 'language') return shelfItems.value.find((i) => i.kind === 'language' && i.slug === drawerSlug.value) ?? null;
  return null;
});
const drawerBooks = computed<DrawerBook[]>(() => {
  if (!drawerItem.value) return [];
  const domainId = drawerItem.value.kind === 'domain'
    ? domains.value.find((d) => d.slug === drawerItem.value!.slug)?.id
    : undefined;
  return rawBooks.value
    .filter((b) => (drawerItem.value!.kind === 'domain' ? b.domain_id === domainId && !b.language_slug : b.language_slug === drawerItem.value!.slug))
    .sort((a, b) => a.order_index - b.order_index)
    .map((b) => {
      const chs = rawChapters.value.filter((c) => c.book_id === b.id);
      return {
        slug: b.slug,
        title: b.title,
        author: b.author,
        description: b.description,
        cover: resolveBookCover(b.slug, b.cover),
        chapterCount: chs.length,
        totalQuestions: chs.reduce((s, c) => s + (c.questionCount || 0), 0),
        totalFlashcards: chs.reduce((s, c) => s + (c.flashcardCount || 0), 0),
      };
    });
});
const drawerTitle = computed(() => drawerCourse.value?.title || drawerItem.value?.title || '');
const drawerDesc = computed(() => drawerCourse.value?.desc || drawerItem.value?.description || '');
const drawerProgressPct = computed(() => drawerCourse.value?.progressPct ?? null);

async function openDrawer(kind: DrawerKind, slug: string) {
  drawerKind.value = kind;
  drawerSlug.value = slug;
  drawerLoading.value = true;
  try {
    await loadCatalog();
  } catch {
    // keep current lists
  } finally {
    drawerLoading.value = false;
  }
  await nextTick();
  document.getElementById('shelf-drawer')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeDrawer() {
  drawerKind.value = null;
  drawerSlug.value = '';
}

function drawerFullPage() {
  const slug = drawerSlug.value;
  if (drawerKind.value === 'domain') goToDomain(slug);
  else if (drawerKind.value === 'language') goToLanguage(slug);
  closeDrawer();
}

// --- Wooden rails sync (port of syncWoodRails) ---
function syncWoodRails() {
  const layer = document.getElementById('wood-rails-layer');
  const cards = document.querySelectorAll('#shelfGrid .hanging-wrap');
  if (!layer) return;
  if (!cards.length) { layer.innerHTML = ''; return; }
  const stage = document.getElementById('domains-stage');
  const stageTop = stage ? stage.getBoundingClientRect().top : 0;
  const tops = [...new Set([...cards].map((c) => Math.round(c.getBoundingClientRect().top - stageTop)))];
  layer.innerHTML = tops
    .map((t) => `<div class="wood-rail" style="position:absolute; left:0; right:0; top:${Math.max(0, t - 6)}px;"></div>`)
    .join('');
}

watch([visibleShelfItems, visibleUelCourses, activeTab], async () => {
  await nextTick();
  requestAnimationFrame(syncWoodRails);
});

function onScrollCloseSearch() {
  showSearchResults.value = false;
}

function onWindowResize() {
  updateShelfCols();
  requestAnimationFrame(syncWoodRails);
}

async function loadHomeData() {
  loading.value = true;
  loadError.value = '';
  try {
    const [doms, langs, catalog, uel] = await Promise.all([
      getDomainsWithStats(),
      getLanguagesWithStats(),
      loadCatalog(),
      getUelCourses(),
    ]);
    domains.value = doms;
    languages.value = langs;
    rawBooks.value = catalog.books;
    rawChapters.value = catalog.chapters;
    uelCourses.value = uel;
  } catch {
    loadError.value = 'Không tải được tủ sách. Kiểm tra kết nối rồi tải lại trang.';
  } finally {
    loading.value = false;
    uelLoading.value = false;
  }
}

onMounted(async () => {
  updateShelfCols();
  playIntro();

  const session = await getSession().catch((error: unknown) => {
    console.warn('[HomeView] getSession failed; continuing as guest shell.', error);
    return null;
  });
  if (session?.user) {
    await getMyProfile(session.user.id);
  }

  await loadHomeData();
  await getRetentionSummary();
  await loadFlipCards();
  await nextTick();
  requestAnimationFrame(syncWoodRails);
  window.addEventListener('resize', onWindowResize);
  window.addEventListener('scroll', onScrollCloseSearch, { passive: true });
});

onUnmounted(() => {
  introTimers.forEach(clearTimeout);
  introTimers = [];
  window.removeEventListener('resize', onWindowResize);
  window.removeEventListener('scroll', onScrollCloseSearch);
});
</script>

<template>
  <div class="min-h-dvh flex flex-col font-body text-ink">
    <ParallaxSky variant="home" />
    <AppHeader />

    <main class="relative z-10 flex-1 w-full px-4 sm:px-6 lg:px-10 py-6 sm:py-8 flex flex-col gap-9">
      <!-- 1. ASYMMETRIC STUDIO SPREAD HERO -->
      <div class="relative mx-auto w-full">
        <div class="hidden sm:block absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-xl bg-kraft-deep border border-kraft-edge pointer-events-none" aria-hidden="true" />
        <section class="relative rounded-xl border-2 border-kraft-edge bg-paper-card shadow-lg overflow-visible p-4 sm:p-5" aria-labelledby="hero-heading">
          <div class="grid grid-cols-1 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.2fr)] items-stretch gap-6 lg:gap-8">
            <!-- LEFT COLUMN (0.9fr): grouped editorial header + search, vertically centered -->
            <div class="min-w-0 flex flex-col justify-center gap-5 lg:gap-6 py-1 sm:py-2">
              <div class="flex flex-col items-start gap-4 sm:gap-5">
                <span class="inline-flex items-center gap-2.5 px-5 py-2 rounded-full bg-paper-cream border border-kraft-edge/70 font-mono text-[12px] sm:text-[18px] uppercase tracking-wider text-sepia-ink shadow-sm">
                  <span class="w-2.5 h-2.5 rounded-full bg-brass-gold shrink-0" aria-hidden="true"></span>
                  Góc ôn tập cá nhân · WithĐứcĐào
                </span>
                <h1 id="hero-heading" class="font-display text-[clamp(3rem,4.2vw,4.5rem)] font-bold leading-[1.12] text-[#1E293B] break-words">
                  <span class="block">Chào <span style="font-style: italic; color: #3b67a8">{{ displayName }}</span>,</span>
                  <span class="block lg:whitespace-nowrap">hôm nay ôn tiếp nhé?</span>
                </h1>
                <p class="font-body text-[1.5rem] leading-[1.35] text-[#475569]">
                  Tìm nhanh tên sách, học phần UEL hoặc bấm tem bên dưới.
                </p>
              </div>

              <div class="w-full rounded-lg bg-paper-cream/95 border border-dashed border-kraft-edge p-3.5 sm:p-4 flex flex-col gap-3 shadow-sm">
                <div class="relative w-full">
                  <form role="search" class="flex items-center h-16 sm:h-20 px-6 rounded-full bg-white border-2 border-dashed border-kraft-edge focus-within:border-uel-navy focus-within:border-solid transition-colors shadow-sm" @submit.prevent="scrollToBookshelf">
                    <svg class="w-6 h-6 text-slate-blue mr-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
                    <input v-model="query" type="search" aria-label="Tìm sách, học phần UEL hoặc lĩnh vực" placeholder="Tìm sách, học phần UEL (vd: Phân tích, SQL, Nhật)..." class="w-full bg-transparent border-0 outline-none font-body text-[20px] text-ink placeholder:text-ink-muted" @focus="showSearchResults = true" @input="showSearchResults = true" />
                  </form>
                  <div v-if="showSearchResults && query.trim() && searchHits.length" class="absolute left-0 right-0 mt-2 rounded-lg bg-paper-card border border-[#CBD5E1] shadow-xl overflow-hidden z-30 max-h-72 overflow-y-auto">
                    <button v-for="(hit, idx) in searchHits" :key="idx" type="button" class="w-full text-left px-4 py-2.5 hover:bg-slate-tint flex items-center justify-between gap-3 cursor-pointer" @click="goToHit(hit)">
                      <span class="min-w-0">
                        <span class="block text-[14px] font-semibold text-ink truncate">{{ hit.label }}</span>
                        <span class="block text-[17px] text-ink-muted">{{ hit.sub }}</span>
                      </span>
                      <span class="font-mono text-[11px] text-uel-navy shrink-0">Mở →</span>
                    </button>
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-3" aria-label="Mở nhanh">
                  <span class="font-mono text-[19px] uppercase tracking-wider text-sepia-ink whitespace-nowrap shrink-0">Mở nhanh:</span>
                  <button type="button" class="whitespace-nowrap shrink-0 px-4 py-2 rounded-full bg-white hover:bg-slate-blue hover:text-white border border-slate-blue/35 text-[19px] font-semibold text-slate-blue cursor-pointer transition-colors" @click="quickJump('domain', 'sql')">SQL</button>
                  <button type="button" class="whitespace-nowrap shrink-0 px-4 py-2 rounded-full bg-white hover:bg-slate-blue hover:text-white border border-slate-blue/35 text-[19px] font-semibold text-slate-blue cursor-pointer transition-colors" @click="quickJump('domain', 'statistics')">Statistics</button>
                  <button type="button" class="whitespace-nowrap shrink-0 px-4 py-2 rounded-full bg-white hover:bg-slate-blue hover:text-white border border-slate-blue/35 text-[19px] font-semibold text-slate-blue cursor-pointer transition-colors" @click="quickJump('domain', 'product-sense')">Product Sense</button>
                  <button type="button" class="whitespace-nowrap shrink-0 px-4 py-2 rounded-full bg-white hover:bg-sage-green hover:text-white border border-sage-green/40 text-[19px] font-semibold text-sage-green cursor-pointer transition-colors" @click="quickJump('language', 'japanese')">Tiếng Nhật</button>
                </div>
              </div>
            </div>

            <!-- RIGHT COLUMN (1.2fr): Balcony window — fluid poster: ONE fixed
                 16/10 aspect at every width (see .banner-stage in style.css);
                 all children size in cqw of this container, so the layout is
                 identical from a 320px phone to a 1600px desktop. -->
            <div class="flex flex-col justify-center min-w-0">
              <div class="banner-stage relative w-full min-w-0 rounded-lg overflow-hidden bg-[#DCEBF7] border-2 border-kraft-edge/75 shadow-inner">
                <img :src="BALCONY_DAY" alt="" aria-hidden="true" class="balcony-img absolute inset-0 w-full h-full object-cover" />

                <span class="scrapbook-corner" style="top: 1.6cqw; left: 1.6cqw; border-radius: 0.9cqw 0 0 0; border-top-width: 0.3cqw; border-top-style: solid; border-left-width: 0.3cqw; border-left-style: solid;" aria-hidden="true"></span>
                <span class="scrapbook-corner" style="top: 1.6cqw; right: 1.6cqw; border-radius: 0 0.9cqw 0 0; border-top-width: 0.3cqw; border-top-style: solid; border-right-width: 0.3cqw; border-right-style: solid;" aria-hidden="true"></span>
                <span class="scrapbook-corner" style="bottom: 1.6cqw; left: 1.6cqw; border-radius: 0 0 0 0.9cqw; border-bottom-width: 0.3cqw; border-bottom-style: solid; border-left-width: 0.3cqw; border-left-style: solid;" aria-hidden="true"></span>
                <span class="scrapbook-corner" style="bottom: 1.6cqw; right: 1.6cqw; border-radius: 0 0 0.9cqw 0; border-bottom-width: 0.3cqw; border-bottom-style: solid; border-right-width: 0.3cqw; border-right-style: solid;" aria-hidden="true"></span>

                <div class="absolute inset-0 pointer-events-none">
                  <!-- NOTEBOOK INK TEXT (copy nguyên xi từ web cũ 742bc81) -->
                  <div class="notebook-ink flex flex-col items-start" style="gap: 1.6cqw; z-index: 10;">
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

                  <!-- CHIBI STAGE (copy nguyên xi từ web cũ 742bc81; ảnh pose qua skin store) -->
                  <div
                    @click="playIntro"
                    :class="{
                      'is-walking': stagePhase === 'walking',
                      'is-waving': stagePhase === 'waving',
                      'is-idle': stagePhase === 'idle',
                    }"
                    class="chibi-stage pointer-events-auto"
                    title="Nhấn để Đức Đào chào lại nhé!"
                  >
                    <img :src="poseSrc('walk')" alt="Chibi Đức Đào bước vào" :class="{ 'is-active': activePose === 'walk' }" class="chibi-pose" @error="onPoseError($event, 'walk')" />
                    <img :src="poseSrc('hi')" alt="Chibi Đức Đào vẫy tay chào" :class="{ 'is-active': activePose === 'hi' }" class="chibi-pose" @error="onPoseError($event, 'hi')" />
                    <img :src="poseSrc('study')" alt="Chibi Đức Đào rủ cùng học" :class="{ 'is-active': activePose === 'study' }" class="chibi-pose" @error="onPoseError($event, 'study')" />
                    <template :key="sparkleBurstKey">
                      <svg v-if="sparkleBurstKey > 0" class="pose-sparkle is-bursting text-[#FEF08A]" style="--tx: -6.4cqw; --ty: -6.9cqw; width: 2.2cqw; height: 2.2cqw;" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"/></svg>
                      <svg v-if="sparkleBurstKey > 0" class="pose-sparkle is-bursting text-[#93C5FD]" style="--tx: 5.3cqw; --ty: -8cqw; width: 1.8cqw; height: 1.8cqw;" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"/></svg>
                      <svg v-if="sparkleBurstKey > 0" class="pose-sparkle is-bursting text-[#A7F3D0]" style="--tx: -7.5cqw; --ty: 2cqw; width: 1.8cqw; height: 1.8cqw;" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"/></svg>
                      <svg v-if="sparkleBurstKey > 0" class="pose-sparkle is-bursting text-[#FBCFE8]" style="--tx: 5.8cqw; --ty: 1.6cqw; width: 2.2cqw; height: 2.2cqw;" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"/></svg>
                    </template>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <!-- 2. 3-COLUMN TRIPTYCH SCRAPBOOK BENTO BOARD -->
      <section id="retention" class="scroll-mt-24 relative rounded-xl border-2 border-kraft-edge bg-paper-cream shadow-lg overflow-visible" aria-labelledby="retention-heading">
        <div class="w-full overflow-hidden rounded-t-xl -mb-2 relative z-20 pointer-events-none select-none" aria-hidden="true">
          <img :src="publicAssetUrl('assets/atelier/awning-scalloped.webp')" alt="" class="w-full h-12 sm:h-16 object-cover object-top mix-blend-multiply" />
        </div>

        <div class="p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <!-- COL 1: Nhịp học hàng tuần -->
          <article class="lg:col-span-4 relative rounded-lg bg-paper-card border-2 border-dashed border-kraft-edge p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-sm">
            <button type="button" :title="`Mở sổ tem tháng ${stampMonthLabel}`" class="hidden sm:flex items-center justify-center absolute -top-4 right-3 z-20 rotate-6 select-none cursor-pointer hover:scale-105 transition-transform w-11 h-16" @click="showStampModal = true">
              <img :src="publicAssetUrl('assets/atelier/kraft-tag.webp')" alt="" aria-hidden="true" class="absolute inset-0 w-full h-full object-fill pointer-events-none select-none" />
              <span class="absolute top-[60%] left-1/2 -translate-x-1/2 -translate-y-1/2 px-1 py-0.5 rounded-sm bg-[#80391E]/95 font-mono text-[15px] text-white leading-tight text-center whitespace-pre-line">{{ stampMonthLabel.replace(' ', '\n') }}</span>
            </button>

            <div class="flex items-center gap-3 pr-10">
              <div class="w-14 h-14 rounded-full bg-amber-wash/70 border-2 border-dashed border-brass-gold flex items-center justify-center shrink-0 shadow-sm">
                <img :src="publicAssetUrl('assets/atelier/mascot-flame-sprout.webp')" alt="" aria-hidden="true" class="w-9 h-9 object-contain mix-blend-multiply pointer-events-none select-none" />
              </div>
              <div>
                <p class="font-mono text-[15px] uppercase tracking-wider text-amber-gold">Nhịp học hàng tuần</p>
                <div class="flex items-center gap-1.5">
                  <span class="font-display text-[50px] leading-none font-bold text-ink tabular-nums">{{ summary?.currentStreak ?? 0 }}</span>
                  <span class="text-[20px] font-semibold text-sepia-ink">ngày liên tiếp</span>
                </div>
                <p class="font-mono text-[15px] text-sepia-ink">Kỷ lục: {{ summary?.longestStreak ?? 0 }} ngày</p>
              </div>
            </div>

            <div class="rounded-md bg-lined-note border border-dashed border-brass-gold/60 px-3 py-2 flex items-center justify-between gap-2">
              <span class="text-[15px] font-semibold text-amber-gold">
                <template v-if="todayStamped">Hôm nay đã đóng dấu ✓ — tiếp tục chuỗi nhé!</template>
                <template v-else>Bấm tem <strong>{{ weekStamps.find((d) => d.isToday)?.label }} Nay</strong> để đóng dấu!</template>
              </span>
              <button type="button" class="font-mono text-[15px] text-slate-blue hover:underline whitespace-nowrap shrink-0 cursor-pointer" @click="showStampModal = true">Sổ tem ↗</button>
            </div>

            <div class="rounded-md bg-paper-cream/85 border border-dashed border-kraft-edge p-2 shadow-inner">
              <div class="grid grid-cols-7 gap-1">
                <template v-for="day in weekStamps" :key="day.iso">
                  <button v-if="day.isToday" type="button" :title="todayStamped ? 'Hôm nay đã đóng dấu' : 'Bấm để đóng dấu hôm nay'" class="relative aspect-square flex flex-col items-center justify-center -translate-y-0.5 select-none cursor-pointer hover:scale-105 transition-transform" @click="todayStamped = true">
                    <img :src="(day.done || todayStamped) ? publicAssetUrl('assets/atelier/stamp-done.webp') : publicAssetUrl('assets/atelier/stamp-today.webp')" alt="" aria-hidden="true" class="absolute inset-0 w-full h-full object-contain mix-blend-multiply pointer-events-none" />
                    <span class="relative z-10 font-mono text-[15px] font-bold text-ink leading-none">{{ day.label }}</span>
                    <span class="relative z-10 text-[11px] font-bold text-ink mt-0.5 leading-none">{{ (day.done || todayStamped) ? '★' : 'Nay' }}</span>
                  </button>
                  <div v-else class="relative aspect-square flex flex-col items-center justify-center select-none">
                    <img :src="day.done ? publicAssetUrl('assets/atelier/stamp-done.webp') : publicAssetUrl('assets/atelier/stamp-pending.webp')" alt="" aria-hidden="true" class="absolute inset-0 w-full h-full object-contain mix-blend-multiply pointer-events-none" :class="{ 'opacity-60': !day.done }" />
                    <span class="relative z-10 font-mono text-[15px] leading-none" :class="day.done ? 'text-[#2C4A39]' : 'text-sepia-ink'">{{ day.label }}</span>
                    <span class="relative z-10 text-[11px] mt-0.5 leading-none" :class="day.done ? 'text-[#2C4A39]' : 'text-sepia-ink'">{{ day.done ? '★' : '·' }}</span>
                  </div>
                </template>
              </div>
            </div>

            <div class="pt-2.5 border-t border-dashed border-kraft">
              <div class="flex items-center justify-between font-mono text-[15px] text-sepia-ink mb-1.5">
                <span class="inline-flex items-center gap-1.5">
                  <img :src="publicAssetUrl('assets/atelier/wax-seal-gold.webp')" alt="" aria-hidden="true" class="w-4 h-4 object-contain mix-blend-multiply" />
                  <span>Cột mốc tuần</span>
                </span>
                <span class="text-sage-green tabular-nums">{{ weekDoneCount }} / 7 ngày</span>
              </div>
              <div class="h-2 rounded-full bg-kraft-deep overflow-hidden">
                <div class="h-full rounded-full bg-gradient-to-r from-sage-green to-amber-gold transition-all duration-500" :style="{ width: weekPct + '%' }" />
              </div>
              <div class="flex justify-between font-mono text-[15px] text-sepia-ink mt-1.5 tabular-nums">
                <span>0</span><span>3d</span><span>7d</span><span>14d</span><span>30d</span>
              </div>
            </div>
          </article>

          <!-- COL 2: Đang học dở -->
          <div class="lg:col-span-4 relative flex flex-col">
            <div class="absolute inset-0 translate-x-1 translate-y-1.5 rounded-lg bg-kraft-deep border border-kraft-edge/70 pointer-events-none" aria-hidden="true" />
            <article class="relative rounded-lg bg-paper-card border border-kraft-edge p-4 sm:p-5 pt-6 flex flex-col justify-between gap-4 shadow-sm flex-1">
              <div class="absolute -top-2 right-4 w-14 h-20 flex items-center justify-center pointer-events-none select-none z-20">
                <img :src="publicAssetUrl('assets/atelier/bookmark-chapter.webp')" alt="" aria-hidden="true" class="absolute inset-0 w-full h-full object-fill mix-blend-multiply drop-shadow-sm" />
                <span class="relative z-10 px-1.5 py-0.5 rounded-sm bg-ink/90 font-mono text-[17px] text-white leading-tight text-center whitespace-pre-line">{{ continueItem ? `CHƯƠNG\n${continueItem.chapterNumber}` : 'CHƯƠNG\n—' }}</span>
              </div>

              <div class="space-y-2.5 pr-12">
                <div class="inline-flex items-center gap-2 font-mono text-[15px] uppercase tracking-wider text-sage-green">
                  <span class="w-2 h-2 rounded-full bg-sage-green"></span>
                  <span>Đang học dở</span>
                </div>
                <h2 class="font-display text-[25px] leading-[26px] font-bold text-ink text-balance">
                  <template v-if="continueItem">{{ continueItem.bookTitle }}<span class="block text-[14px] font-semibold text-ink-muted mt-0.5">{{ continueItem.chapterTitle }}</span></template>
                  <template v-else>Chọn một cuốn sách để bắt đầu nhé</template>
                </h2>
                <div class="flex flex-wrap gap-1.5">
                  <span class="px-2.5 py-0.5 rounded-full bg-sage-tint text-sage-green border border-dashed border-sage-green/40 font-mono text-[15px] tabular-nums">{{ continueItem ? `Quiz ${continueItem.bestScore ? Math.round((continueItem.bestScore / 100) * (continueItem.totalQuestions || 0)) : 0}/${continueItem.totalQuestions || 0}` : 'Quiz —' }}</span>
                  <span class="px-2.5 py-0.5 rounded-full bg-slate-tint text-slate-blue border border-dashed border-slate-blue/40 font-mono text-[15px] tabular-nums">{{ continueItem ? `Flashcard ${continueItem.masteredFlashcards || 0}/${continueItem.totalFlashcards || 0}` : 'Flashcard —' }}</span>
                </div>
                <div class="pt-0.5 flex items-center gap-2">
                  <div class="flex-1 h-2 rounded-full bg-kraft-deep overflow-hidden">
                    <div class="h-full rounded-full bg-gradient-to-r from-slate-blue to-sage-green" :style="{ width: continuePct + '%' }" />
                  </div>
                  <span class="font-mono text-[15px] text-slate-blue tabular-nums">{{ continuePct }}%</span>
                </div>
                <p v-if="!continueItem" class="text-[15px] text-ink-muted">Bạn chưa mở chương nào. Mở nhanh một kệ bên dưới kệ sách để bắt đầu học.</p>
              </div>

              <div class="flex items-center justify-between gap-2 pt-2 border-t border-dashed border-kraft-edge/70">
                <img :src="poseSrc('study')" alt="Chibi đang học" class="w-20 h-20 object-contain shrink-0" @error="onPoseError($event, 'study')" />
                <button v-if="continueItem" type="button" class="btn-gradient-indigo inline-flex items-center justify-center px-5 py-3 rounded-full text-white font-body text-[15px] font-semibold shrink-0 cursor-pointer" @click="goToBook(continueItem.bookSlug)">
                  <span class="whitespace-nowrap">Vào thẳng Chương {{ continueItem.chapterNumber }} →</span>
                </button>
                <button v-else type="button" class="btn-gradient-indigo inline-flex items-center justify-center px-5 py-3 rounded-full text-white font-body text-[15px] font-semibold shrink-0 cursor-pointer" @click="scrollToBookshelf">
                  <span class="whitespace-nowrap">Mở tủ sách →</span>
                </button>
              </div>
            </article>
          </div>

          <!-- COL 3: Góc ôn tập tổng hợp -->
          <div class="lg:col-span-4 relative flex flex-col">
            <div class="absolute inset-0 translate-x-1 translate-y-1.5 rounded-lg bg-kraft-deep border border-kraft-edge/70 pointer-events-none" aria-hidden="true" />
            <article class="relative rounded-lg bg-paper-card border border-kraft-edge p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-sm flex-1">
            <div class="space-y-2 flex-1 flex flex-col min-h-0">
              <div class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-tint text-[#B91C1C] border border-dashed border-[#B91C1C]/40 font-mono text-[15px]">
                <span>Góc ôn tập tổng hợp</span>
              </div>
              <h2 class="font-display text-[20px] leading-[26px] font-bold text-ink text-balance">
                <template v-if="totalWrong + totalReviewFlash > 0">Còn {{ totalWrong }} câu Quiz từng sai · {{ totalReviewFlash }} Flashcard cần ôn</template>
                <template v-else-if="flipTotal">Có {{ flipTotal }} thẻ sẵn sàng để ôn nhanh</template>
                <template v-else>Chưa có gì cần ôn — giỏi lắm!</template>
              </h2>
              <div class="flex flex-wrap gap-1.5 font-mono text-[15px]">
                <button v-if="uelReviewCount > 0" type="button" class="px-2 py-0.5 rounded-sm bg-uel-tint border border-dashed border-uel-navy/45 text-uel-navy hover:bg-uel-navy hover:text-white transition-colors cursor-pointer" @click="setTab('uel')">
                  Học phần UEL ({{ uelReviewCount }})
                </button>
                <span v-for="b in reviewByBook" :key="b.title" class="px-2 py-0.5 rounded-sm bg-paper-card/95 border border-dashed border-[#B91C1C]/35 text-[#B91C1C]">{{ b.title }} ({{ b.count }})</span>
              </div>

              <div class="pt-1 flex-1 flex flex-col min-h-0">
                <button v-if="currentFlip" type="button" class="w-full text-left flex-1 flex min-h-0" @click="flipCard">
                  <span class="flip-card block flex-1 w-full min-h-0" :class="{ 'is-flipped': flipFlipped }">
                    <span class="flip-inner block relative h-full min-h-[84px]">
                      <span class="flip-face flip-front block min-h-full rounded-md bg-paper-card border border-dashed border-brass-gold px-3 py-2 shadow-sm flex flex-col justify-center">
                        <span class="inline-flex items-center gap-2">
                          <span class="px-1.5 py-0.5 rounded bg-amber-wash text-amber-gold font-mono text-[15px] shrink-0">{{ warmupBadge }}</span>
                          <span class="text-[14px] font-semibold text-ink line-clamp-2">{{ currentFlip.front }}</span>
                        </span>
                        <span class="block mt-1 font-mono text-[15px] text-ink-muted">{{ currentFlip.source }} · {{ currentFlip.kind === 'flashcard' ? 'Flashcard' : 'Quiz sai' }} · bấm để lật</span>
                      </span>
                      <span class="flip-face flip-back min-h-full rounded-md bg-paper-card border border-dashed border-sage-green px-3 py-2 shadow-sm flex flex-col justify-center">
                        <span class="block text-[14px] font-semibold text-ink line-clamp-3">{{ currentFlip.back }}</span>
                        <span class="block mt-1 font-mono text-[15px] text-sage-green">Bấm để lật lại</span>
                      </span>
                    </span>
                  </span>
                </button>
                <p v-else class="rounded-md bg-paper-card border border-dashed border-brass-gold px-3 py-2 text-[17px] text-ink-muted">
                  Chưa có thẻ nào cần ôn. Làm quiz/flashcard sai vài câu rồi quay lại đây nhé.
                </p>
                <div v-if="flipTotal > 1" class="mt-1.5 flex items-center justify-between">
                  <span class="font-mono text-[15px] text-ink-muted tabular-nums">{{ flipIndex + 1 }} / {{ flipTotal }}</span>
                  <button type="button" class="font-mono text-[15px] text-slate-blue hover:underline cursor-pointer" @click="nextFlip">Thẻ tiếp →</button>
                </div>
              </div>
            </div>

            <div class="flex items-center justify-end gap-2 pt-3 border-t border-dashed border-kraft-edge/70">
              <button type="button" class="btn-gradient-sage inline-flex items-center justify-center px-5 py-3 rounded-full text-white font-body text-[17px] font-semibold shrink-0 cursor-pointer" @click="goToReview">
                <span class="whitespace-nowrap">Ôn nhanh 5 phút →</span>
              </button>
            </div>
            </article>
          </div>
        </div>
      </section>

      <!-- 3. WOODEN-RAIL BOOKSHELF (NO heading above shelf per reference) -->
      <section id="bookshelf" class="scroll-mt-24 flex flex-col gap-5" aria-label="Kệ sách">
        <div class="rounded-xl bg-paper-cream/95 border border-dashed border-kraft-edge px-4 py-3 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div class="flex flex-wrap items-center gap-3">
            <img :src="publicAssetUrl('assets/atelier/pencil-cup.webp')" alt="" aria-hidden="true" class="hidden sm:block w-11 h-11 object-contain mix-blend-multiply -my-1 pointer-events-none select-none" />

            <div role="tablist" aria-label="Phân loại kệ sách" class="inline-flex flex-wrap rounded-md bg-paper-card border-2 border-dashed border-kraft p-1.5 shadow-sm gap-1">
              <button type="button" role="tab" :aria-selected="activeTab === 'domains'" class="px-3.5 py-1.5 rounded text-[17px] font-semibold cursor-pointer transition-colors" :class="activeTab === 'domains' ? 'bg-slate-blue text-white' : 'text-ink-muted hover:text-ink'" @click="setTab('domains')">
                Chuyên ngành ({{ domains.length }})
              </button>
              <button type="button" role="tab" :aria-selected="activeTab === 'languages'" class="px-3.5 py-1.5 rounded text-[17px] font-semibold cursor-pointer transition-colors" :class="activeTab === 'languages' ? 'bg-slate-blue text-white' : 'text-ink-muted hover:text-ink'" @click="setTab('languages')">
                Ngôn ngữ ({{ languages.length }})
              </button>
              <button type="button" role="tab" :aria-selected="activeTab === 'uel'" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded text-[17px] font-semibold cursor-pointer transition-colors shadow-sm" :class="activeTab === 'uel' ? 'bg-uel-navy text-white' : 'text-uel-navy hover:bg-uel-tint'" @click="setTab('uel')">
                <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z"></path><path d="M6 12v5c3 3 9 3 12 0v-5"></path></svg>
                Học phần UEL ({{ uelCount }})
              </button>
            </div>

            <div class="inline-flex flex-wrap items-center gap-1.5" aria-label="Bộ lọc kệ">
              <button v-for="d in filterDefs" :key="d.id" type="button" class="px-3 py-1 rounded-full text-[17px] font-semibold cursor-pointer transition-colors" :class="shelfFilter === d.id ? (activeTab === 'uel' ? 'bg-uel-tint text-uel-navy border border-uel-navy/35' : 'bg-slate-tint text-slate-blue border border-slate-blue/30') : 'bg-white text-ink-muted border border-dashed border-[#CBD5E1] hover:border-slate-blue'" @click="setFilter(d.id)">
                {{ d.label }}
              </button>
            </div>
          </div>

          <button v-if="showToggleButton" type="button" class="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-paper-card border-2 border-dashed text-[17px] font-semibold cursor-pointer transition-colors self-start lg:self-auto shrink-0" :class="activeTab === 'uel' ? 'hover:bg-uel-tint border-uel-navy/50 text-uel-navy' : 'hover:bg-slate-tint border-slate-blue/45 text-slate-blue'" @click="toggleShowAllShelf">
            {{ showAllLabel }}
          </button>
        </div>

        <p v-if="loading" class="py-10 text-center font-mono text-[17px] text-ink-muted">Đang bày kệ sách…</p>
        <p v-else-if="loadError" class="py-10 text-center text-[14px] text-[#B91C1C]">{{ loadError }}</p>

        <div v-else id="domains-stage" class="relative mt-1">
          <div id="wood-rails-layer" class="absolute inset-0 pointer-events-none" aria-hidden="true"></div>
          <div id="shelfGrid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-x-7 gap-y-8 relative z-10 items-stretch">

            <!-- Domain / Language hanging cards -->
            <template v-if="activeTab !== 'uel'">
              <article
                v-for="item in visibleShelfItems"
                :key="item.key"
                class="hanging-wrap group text-left cursor-pointer h-full block w-full"
                tabindex="0"
                role="button"
                :aria-label="`${item.title} — ${item.bookCount} đầu sách. Bấm để xem ngăn kéo.`"
                @click="openDrawer(item.kind, item.slug)"
                @keydown.enter="openDrawer(item.kind, item.slug)"
                @keydown.space.prevent="openDrawer(item.kind, item.slug)"
              >
                <span class="hanging-cord" aria-hidden="true" />
                <div class="chibi-peek" aria-hidden="true">
                  <span class="speech-bubble text-left leading-snug">
                    <template v-if="item.booksPreview.length"><span v-for="t in item.booksPreview" :key="t" class="block">• {{ t }}</span></template>
                    <template v-else>Đang cập nhật sách mới</template>
                  </span>
                  <img :src="poseSrc('peek')" alt="" class="peek-img" @error="onPoseError($event, 'peek')" />
                </div>

                <div class="hanging-frame h-full flex flex-col">
                  <span class="atelier-clip" aria-hidden="true" />
                  <div class="atelier-sheet flex-1 flex flex-col p-3">
                    <div class="p-1 rounded-md bg-paper-cream border border-kraft-edge/50">
                      <div class="relative aspect-[16/10] w-full overflow-hidden rounded bg-slate-tint border border-ink/10">
                        <img v-if="item.cover" :src="item.cover" :alt="`Bìa ${item.title}`" class="w-full h-full object-cover group-hover:scale-105 transition-transform" @error="($event.target as HTMLImageElement).style.display = 'none'" />
                        <div v-else class="w-full h-full flex flex-col items-center justify-center gap-1 bg-gradient-to-br from-white to-slate-tint">
                          <span class="text-4xl" aria-hidden="true">{{ item.flag || '📚' }}</span>
                          <span class="font-mono text-[15px] font-bold tracking-widest" :style="{ color: item.accent }">{{ item.code }} · LANGUAGE</span>
                        </div>
                        <span class="absolute top-2 left-2 font-mono text-[15px] px-2 py-0.5 rounded-full border shadow-sm" :class="item.bookCount > 0 ? 'bg-sage-tint text-sage-green border-sage-green/30' : 'bg-paper-card text-ink-muted border-[#CBD5E1]'" :style="item.bookCount > 0 ? {} : {}">
                          {{ item.bookCount > 0 ? `${String(item.bookCount).padStart(2, '0')} Sách` : 'Chờ sách' }}
                        </span>
                        <span v-if="item.bookCount > 0" class="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-wash text-amber-gold border border-brass-gold font-mono text-[15px] shadow-sm" title="Kệ đã có sách">
                          <span>Có sách ★</span>
                        </span>
                      </div>
                    </div>

                    <div class="pt-2.5 pb-1 px-1 flex-1 flex flex-col gap-2">
                      <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                          <p class="font-mono text-[15px] uppercase tracking-wider font-bold" :style="{ color: item.accent }">{{ item.kind === 'domain' ? `Lĩnh vực · ${item.roman}` : `${item.code} · Ngôn ngữ` }}</p>
                          <h3 class="font-display text-[18px] leading-snug font-bold text-ink group-hover:text-uel-navy transition-colors line-clamp-2">{{ item.title }}</h3>
                        </div>
                        <button type="button" class="pin-star-btn w-6 h-6 rounded-full bg-paper-card border flex items-center justify-center text-[17px] shrink-0 cursor-pointer shadow-sm" :class="isPinned(item.key) ? 'border-brass-gold text-amber-gold' : 'border-[#CBD5E1] text-ink-muted hover:text-amber-gold'" :aria-pressed="isPinned(item.key)" :title="isPinned(item.key) ? 'Bỏ ghim' : 'Ghim kệ này'" :aria-label="isPinned(item.key) ? `Bỏ ghim ${item.title}` : `Ghim ${item.title}`" @click.stop="togglePin(item.key)">
                          {{ isPinned(item.key) ? '★' : '☆' }}
                        </button>
                      </div>
                      <p class="text-[17px] leading-relaxed text-ink-muted line-clamp-2">{{ item.description }}</p>
                      <div class="mt-auto pt-2 border-t border-dashed border-[#CBD5E1] flex items-center justify-between gap-2 font-mono text-[15px]">
                        <span class="text-sepia-ink">{{ String(item.bookCount).padStart(2, '0') }} đầu sách</span>
                        <span class="text-uel-navy tabular-nums inline-flex items-center gap-1">{{ item.bookCount > 0 ? 'Mở nhanh danh sách' : 'Đang chờ sách' }}<span class="group-hover:translate-x-1 transition-transform">→</span></span>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
              <p v-if="!visibleShelfItems.length" class="col-span-full py-8 text-center font-mono text-[17px] text-ink-muted">Chưa có kệ nào phù hợp bộ lọc này.</p>
            </template>

            <!-- UEL lecture notebook cards -->
            <template v-if="activeTab === 'uel'">
              <article
                v-for="course in visibleUelCourses"
                :key="course.slug"
                class="hanging-wrap group text-left cursor-pointer h-full block w-full"
                tabindex="0"
                role="button"
                :aria-label="`Học phần ${course.title}, ${course.credits} tín chỉ, tiến độ ${course.progressPct}%. Bấm để xem chi tiết.`"
                @click="openDrawer('uel', course.slug)"
                @keydown.enter="openDrawer('uel', course.slug)"
                @keydown.space.prevent="openDrawer('uel', course.slug)"
              >
                <span class="hanging-cord" aria-hidden="true" />
                <div class="chibi-peek" aria-hidden="true">
                  <span class="speech-bubble text-left leading-snug">{{ course.materials[0]?.title }}</span>
                  <img :src="poseSrc('peek')" alt="" class="peek-img" @error="onPoseError($event, 'peek')" />
                </div>

                <div class="hanging-frame h-full flex flex-col">
                  <span class="atelier-clip" aria-hidden="true" />
                  <div class="atelier-sheet flex-1 flex flex-col p-3">
                    <span class="uel-washi-strip" aria-hidden="true" />

                    <div class="flex items-center justify-between gap-2 pb-2 pt-0.5">
                      <span class="px-2.5 py-0.5 rounded-full bg-uel-tint text-uel-navy border border-dashed border-uel-navy/45 font-mono text-[15px] shadow-sm">
                        Học phần · {{ course.credits }} TC
                      </span>
                      <button type="button" class="pin-star-btn w-6 h-6 rounded-full bg-paper-card border flex items-center justify-center text-[17px] shrink-0 cursor-pointer shadow-sm" :class="isPinned(`uel:${course.slug}`) ? 'border-brass-gold text-amber-gold' : 'border-[#CBD5E1] text-ink-muted hover:text-amber-gold'" :aria-pressed="isPinned(`uel:${course.slug}`)" :title="isPinned(`uel:${course.slug}`) ? 'Bỏ ghim học phần' : 'Ghim học phần đang học'" :aria-label="isPinned(`uel:${course.slug}`) ? `Bỏ ghim ${course.title}` : `Ghim ${course.title}`" @click.stop="togglePin(`uel:${course.slug}`)">
                        {{ isPinned(`uel:${course.slug}`) ? '★' : '☆' }}
                      </button>
                    </div>

                    <div class="p-1 rounded-[10px] bg-paper-cream border border-kraft-edge/60">
                      <div class="relative min-h-[164px] w-full overflow-hidden rounded-[7px] border border-ink/10 notebook-ruled flex" :class="course.coverWash">
                        <div class="w-4 sm:w-5 shrink-0 border-r-2 border-dashed border-paper-card/55 flex flex-col items-center justify-around py-3" :class="course.spineBg">
                          <span class="w-1.5 h-1.5 rounded-full bg-paper-card/70"></span>
                          <span class="w-1.5 h-1.5 rounded-full bg-paper-card/70"></span>
                          <span class="w-1.5 h-1.5 rounded-full bg-paper-card/70"></span>
                        </div>

                        <div class="flex-1 p-2.5 sm:p-3 flex flex-col justify-between gap-2.5 relative">
                          <div class="flex items-center justify-between gap-2">
                            <span class="px-1.5 py-0.5 rounded-[5px] bg-paper-card/90 border border-kraft-edge/70 font-mono text-[10px] text-sepia-ink">SỔ TAY HỌC PHẦN</span>
                            <span v-if="course.completed" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-wash text-amber-gold border border-brass-gold font-mono text-[12px] shadow-sm">
                              <img :src="publicAssetUrl('assets/atelier/wax-seal-gold.webp')" alt="" aria-hidden="true" class="w-3.5 h-3.5 object-contain" />
                              <span>Đạt ★</span>
                            </span>
                            <span v-else-if="course.materials.length" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-paper-card/90 text-uel-navy border border-uel-navy/25 font-mono text-[10px]">
                              <span class="w-1.5 h-1.5 rounded-full bg-uel-navy"></span><span>Đang học</span>
                            </span>
                            <span v-else class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-paper-card/90 text-uel-navy border border-uel-navy/25 font-mono text-[15px]">
                              <span>Chờ giáo trình</span>
                            </span>
                          </div>

                          <div class="rounded-[8px] bg-paper-card/95 border border-dashed border-kraft-edge px-3 py-2.5 shadow-sm space-y-2">
                            <h3 class="font-display text-[15px] sm:text-base font-bold text-ink group-hover:text-uel-navy transition-colors leading-snug">{{ course.title }}</h3>
                            <div class="pt-1.5 border-t border-dotted border-kraft-edge/70 flex flex-wrap gap-1">
                              <span v-for="k in [...new Set(course.materials.map((m) => m.kind))]" :key="k" class="px-1.5 py-0.5 rounded-[4px] bg-paper-cream border border-kraft-edge/60 font-mono text-[15px] text-sepia-ink leading-none">{{ k }}</span>
                            </div>
                          </div>

                          <div class="flex items-center gap-2">
                            <div class="flex-1 h-1.5 rounded-full bg-paper-card/85 border border-kraft-edge/40 overflow-hidden">
                              <div class="h-full rounded-full" :class="course.completed ? 'bg-sage-green' : 'bg-uel-navy'" :style="{ width: course.progressPct + '%' }" />
                            </div>
                            <span class="font-mono text-[15px] text-sepia-ink tabular-nums">{{ course.progressPct }}%</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div class="pt-2.5 pb-1 px-1 flex-1 flex flex-col justify-between gap-2">
                      <p class="text-[17px] leading-relaxed text-ink-muted line-clamp-2">{{ course.desc }}</p>
                      <div class="pt-2 border-t border-dashed border-[#CBD5E1] flex items-center justify-between gap-2 font-mono text-[15px]">
                        <span class="text-sepia-ink">{{ course.materials.length }} tài liệu</span>
                        <span class="text-uel-navy tabular-nums">{{ course.materialSummary || 'Chờ import giáo trình' }} →</span>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
              <div v-if="!uelLoading && !uelCount" class="col-span-full hanging-wrap">
                <span class="hanging-cord" aria-hidden="true" />
                <div class="hanging-frame">
                  <span class="atelier-clip" aria-hidden="true" />
                  <div class="atelier-sheet relative overflow-hidden p-6 sm:p-8 text-center flex flex-col items-center gap-3">
                    <div class="flex flex-col items-center gap-3 px-4 py-2">
                      <span class="inline-flex items-center px-2.5 py-0.5 rounded-full bg-uel-tint text-uel-navy border border-dashed border-uel-navy/45 font-mono text-[15px]">Học phần UEL (0)</span>
                      <h3 class="font-display text-[20px] leading-snug font-bold text-ink">Chưa có học phần UEL nào</h3>
                      <p class="text-[13px] leading-relaxed text-ink-muted max-w-sm text-pretty">Kệ học phần đang trống. Có slide hay đề ôn UEL muốn chia sẻ? Gửi đóng góp để học phần đầu tiên được đưa lên kệ nhé.</p>
                      <button type="button" class="btn-gradient-indigo inline-flex items-center justify-center px-5 py-2.5 mt-1 rounded-full text-white font-body text-[13px] font-semibold cursor-pointer" @click="router.push('/contribute')">
                        <span class="whitespace-nowrap">Thêm học phần UEL →</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              <p v-else-if="!visibleUelCourses.length" class="col-span-full py-8 text-center font-mono text-[17px] text-ink-muted">Chưa có học phần nào phù hợp bộ lọc này.</p>
            </template>
          </div>
        </div>
      </section>

      <!-- Slide-over drawer -->
      <section v-if="drawerKind" id="shelf-drawer" class="drawer-panel scroll-mt-24 relative rounded-xl border-2 border-kraft-edge bg-paper-card shadow-lg overflow-hidden" aria-label="Ngăn kéo chi tiết">
        <div class="grid grid-cols-1 md:grid-cols-12">
          <div class="md:col-span-4 relative bg-paper-cream border-b md:border-b-0 md:border-r border-dashed border-kraft-edge p-5">
            <div class="relative mx-auto w-32 h-40 rounded-lg border border-kraft-edge/60 bg-slate-tint overflow-hidden shadow-sm">
              <div v-if="drawerCourse" class="absolute inset-0 notebook-ruled flex" :class="drawerCourse.coverWash">
                <div class="w-4 shrink-0 border-r-2 border-dashed border-paper-card/55 flex flex-col items-center justify-around py-3" :class="drawerCourse.spineBg">
                  <span class="w-1.5 h-1.5 rounded-full bg-paper-card/70"></span><span class="w-1.5 h-1.5 rounded-full bg-paper-card/70"></span><span class="w-1.5 h-1.5 rounded-full bg-paper-card/70"></span>
                </div>
                <div class="flex-1 p-3 flex flex-col justify-between">
                  <span class="px-1.5 py-0.5 rounded-[5px] bg-paper-card/90 border border-kraft-edge/70 font-mono text-[9px] text-sepia-ink self-start">SỔ TAY HỌC PHẦN</span>
                  <p class="font-display text-[15px] font-bold text-ink leading-snug">{{ drawerCourse.title }}</p>
                  <span class="font-mono text-[9px] text-sepia-ink">Học phần · {{ drawerCourse.credits }} TC</span>
                </div>
              </div>
              <img v-else-if="drawerItem?.cover" :src="drawerItem.cover" :alt="`Bìa ${drawerTitle}`" class="w-full h-full object-cover" @error="($event.target as HTMLImageElement).style.display = 'none'" />
              <div v-else-if="drawerItem" class="w-full h-full flex flex-col items-center justify-center gap-1 bg-gradient-to-br from-white to-slate-tint">
                <span class="text-4xl" aria-hidden="true">{{ drawerItem.flag || '📚' }}</span>
                <span class="font-mono text-[15px] font-bold tracking-widest" :style="{ color: drawerItem.accent }">{{ drawerItem.code }} · LANGUAGE</span>
              </div>
            </div>

            <span class="mt-4 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-dashed font-mono text-[15px]" :class="drawerKind === 'uel' ? 'bg-uel-tint text-uel-navy border-uel-navy/45' : 'bg-slate-tint text-slate-blue border-slate-blue/40'">
              {{ drawerKind === 'uel' ? `Học phần UEL · ${drawerCourse?.credits} tín chỉ` : drawerKind === 'domain' ? 'Lĩnh vực chuyên ngành' : 'Ngôn ngữ' }}
            </span>
            <h3 class="font-display text-[20px] leading-snug font-bold text-ink mt-1.5">{{ drawerTitle }}</h3>
            <p class="text-[17px] leading-relaxed text-ink-muted mt-1">{{ drawerDesc }}</p>

            <div v-if="drawerProgressPct !== null" class="pt-3 flex items-center gap-2">
              <div class="flex-1 h-2 rounded-full bg-kraft-deep overflow-hidden">
                <div class="h-full rounded-full bg-uel-navy" :style="{ width: drawerProgressPct + '%' }" />
              </div>
              <span class="font-mono text-[15px] text-uel-navy tabular-nums">{{ drawerProgressPct }}%</span>
            </div>
            <p v-else-if="drawerItem" class="pt-3 font-mono text-[15px] text-ink-muted">{{ drawerItem.bookCount }} đầu sách trên kệ này</p>
          </div>

          <div class="md:col-span-8 flex flex-col max-h-[560px]">
            <div class="flex items-center justify-between gap-2 px-5 py-3 border-b border-dashed border-kraft-edge bg-paper-cream/70">
              <h4 class="font-display text-[16px] font-bold text-ink">{{ drawerKind === 'uel' ? 'Tài liệu & mục ôn tập' : 'Sách trên kệ' }}</h4>
              <button type="button" aria-label="Đóng ngăn kéo" class="w-9 h-9 rounded-full bg-slate-tint hover:bg-[#CBD5E1] text-ink font-bold flex items-center justify-center cursor-pointer" @click="closeDrawer">×</button>
            </div>

            <div class="flex-1 overflow-y-auto p-5 space-y-3">
              <p v-if="drawerLoading" class="py-6 text-center font-mono text-[17px] text-ink-muted">Đang mở ngăn kéo…</p>

              <template v-else-if="drawerCourse">
                <template v-if="drawerCourse.materials.length">
                  <template v-for="m in drawerCourse.materials" :key="m.title">
                    <button
                      v-if="drawerBookSlug"
                      type="button"
                      class="w-full text-left rounded-lg border border-dashed border-uel-navy/30 bg-white px-4 py-3 hover:border-uel-navy hover:bg-uel-tint/40 focus:outline-none focus:ring-2 focus:ring-uel-navy/40 cursor-pointer transition-colors"
                      :aria-label="`Mở mục lục sách: ${m.title}`"
                      @click="goToBook(drawerBookSlug)"
                    >
                      <div class="flex items-start justify-between gap-3">
                        <div class="min-w-0">
                          <p class="text-[14px] font-semibold text-ink">{{ m.title }}</p>
                          <p class="font-mono text-[15px] text-sepia-ink mt-0.5">{{ m.kind }}</p>
                        </div>
                        <div class="flex flex-col items-end gap-0.5 shrink-0">
                          <span class="font-mono text-[15px] tabular-nums" :class="m.progress >= 100 ? 'text-sage-green' : 'text-uel-navy'">{{ m.progress }}%</span>
                          <span class="font-mono text-[15px] font-semibold text-uel-navy">Mở mục lục →</span>
                        </div>
                      </div>
                      <div class="mt-2 h-1.5 rounded-full bg-kraft-deep overflow-hidden">
                        <div class="h-full rounded-full" :class="m.progress >= 100 ? 'bg-sage-green' : 'bg-uel-navy'" :style="{ width: m.progress + '%' }" />
                      </div>
                    </button>
                    <div
                      v-else
                      class="rounded-lg border border-dashed border-uel-navy/30 bg-white px-4 py-3"
                    >
                      <div class="flex items-start justify-between gap-3">
                        <div class="min-w-0">
                          <p class="text-[14px] font-semibold text-ink">{{ m.title }}</p>
                          <p class="font-mono text-[15px] text-sepia-ink mt-0.5">{{ m.kind }}</p>
                        </div>
                        <span class="font-mono text-[15px] tabular-nums shrink-0" :class="m.progress >= 100 ? 'text-sage-green' : 'text-uel-navy'">{{ m.progress }}%</span>
                      </div>
                      <div class="mt-2 h-1.5 rounded-full bg-kraft-deep overflow-hidden">
                        <div class="h-full rounded-full" :class="m.progress >= 100 ? 'bg-sage-green' : 'bg-uel-navy'" :style="{ width: m.progress + '%' }" />
                      </div>
                    </div>
                  </template>
                  <p class="text-[17px] text-ink-muted pt-1">
                    {{ drawerBookSlug ? 'Bấm vào một mục để mở mục lục sách và học theo từng chương.' : 'Tài liệu học phần đang được số hoá vào kho — bấm mục bất kỳ để xem tiến độ học của bạn.' }}
                  </p>
                </template>
                <div v-else class="rounded-lg border border-dashed border-uel-navy/30 bg-white px-4 py-4 text-center space-y-2">
                  <p class="text-[14px] font-semibold text-ink">Học phần đang chờ import giáo trình</p>
                  <p class="text-[17px] text-ink-muted">Giáo trình và mục ôn tập sẽ xuất hiện tại đây khi được số hoá vào kho.</p>
                  <button v-if="drawerBookSlug" type="button" class="inline-flex items-center justify-center px-4 py-2 rounded-full bg-uel-navy text-white text-[17px] font-semibold cursor-pointer" @click="goToBook(drawerBookSlug)">
                    Mở trang sách →
                  </button>
                </div>
              </template>

              <template v-else>
                <button v-for="b in drawerBooks" :key="b.slug" type="button" class="w-full text-left rounded-lg border border-dashed border-kraft-edge bg-white px-4 py-3 hover:border-slate-blue transition-colors cursor-pointer" @click="goToBook(b.slug)">
                  <div class="flex items-start gap-3">
                    <img :src="b.cover" :alt="`Bìa ${b.title}`" class="w-11 h-14 rounded object-cover border border-ink/10 shrink-0" @error="($event.target as HTMLImageElement).style.display = 'none'" />
                    <div class="min-w-0 flex-1">
                      <p class="text-[14px] font-semibold text-ink">{{ b.title }}</p>
                      <p class="text-[17px] text-ink-muted mt-0.5 line-clamp-2">{{ b.description || b.author }}</p>
                      <p class="font-mono text-[15px] text-sepia-ink mt-1 tabular-nums">{{ b.chapterCount }} chương · {{ b.totalQuestions }} quiz · {{ b.totalFlashcards }} flashcard</p>
                    </div>
                    <span class="font-mono text-[15px] text-slate-blue shrink-0">Mở →</span>
                  </div>
                </button>
                <p v-if="!drawerBooks.length" class="py-6 text-center text-[17px] text-ink-muted">Kệ này đang chờ sách mới. Quay lại sau nhé!</p>
              </template>
            </div>

            <div class="px-5 py-3 border-t border-dashed border-kraft-edge bg-paper-cream/70 flex items-center justify-end">
              <button v-if="drawerKind !== 'uel'" type="button" class="font-mono text-[15px] text-uel-navy hover:underline cursor-pointer" @click="drawerFullPage">
                Mở trang đầy đủ →
              </button>
              <button v-else-if="drawerBookSlug" type="button" class="font-mono text-[15px] text-uel-navy font-semibold hover:underline cursor-pointer" @click="goToBook(drawerBookSlug)">
                {{ drawerCourse?.materialSummary || 'Mở mục lục sách' }} →
              </button>
              <span v-else class="font-mono text-[15px] text-ink-muted">{{ drawerCourse?.materialSummary || 'Đang chờ import giáo trình' }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- 4. CONTRIBUTE BANNER -->
      <section class="relative rounded-xl overflow-hidden border-2 border-dashed border-kraft-edge shadow-lg min-h-[250px] sm:min-h-[280px] flex items-center justify-center bg-paper" aria-labelledby="contribute-heading">
        <img :src="publicAssetUrl('assets/banner góp tài liệu.png')" alt="Banner đóng góp tài liệu" class="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none" />
        <div class="absolute inset-0 bg-paper/70 md:bg-paper/25 pointer-events-none" />
        <div class="absolute inset-3 rounded-lg border border-dashed border-kraft-edge/75 pointer-events-none" aria-hidden="true" />

        <div class="relative z-10 max-w-md mx-auto text-center px-6 py-7 space-y-3">
          <div class="inline-flex items-center px-3 py-1 rounded-full bg-paper-card/90 border border-slate-blue/25 font-mono text-[15px] uppercase tracking-wider text-slate-blue shadow-sm">
            Cùng xây thư viện
          </div>
          <h3 id="contribute-heading" class="font-display text-[24px] leading-[30px] font-bold text-ink text-balance">
            Bạn có cuốn sách hay muốn thêm lên kệ?
          </h3>
          <p class="text-[14px] leading-relaxed text-ink-muted text-pretty">
            Gửi tên sách hoặc slide học phần UEL để mình đưa vào lộ trình cập nhật tiếp theo.
          </p>
          <div class="pt-1">
            <button type="button" class="btn-gradient-indigo inline-flex items-center justify-center px-7 py-3.5 rounded-full text-white font-body text-[14px] font-semibold cursor-pointer" @click="router.push('/contribute')">
              <span class="whitespace-nowrap">Đóng góp tài liệu →</span>
            </button>
          </div>
        </div>
      </section>
    </main>

    <MonthlyStampBookModal :open="showStampModal" @close="showStampModal = false" />
    <AppFooter />
  </div>
</template>

<style scoped>
.flip-card { perspective: 900px; }
.flip-inner { position: relative; transition: transform 600ms cubic-bezier(0.22, 1, 0.36, 1); transform-style: preserve-3d; }
.flip-card.is-flipped .flip-inner { transform: rotateY(180deg); }
.flip-face { backface-visibility: hidden; -webkit-backface-visibility: hidden; }
.flip-front { position: relative; }
.flip-back { position: absolute; inset: 0; transform: rotateY(180deg); }
.drawer-panel { animation: drawerIn 320ms cubic-bezier(0.22, 1, 0.36, 1); }
@keyframes drawerIn {
  from { opacity: 0; transform: translateY(-8px); }
  to { opacity: 1; transform: translateY(0); }
}
.balcony-img { transition: opacity 500ms ease; }
@media (prefers-reduced-motion: reduce) {
  .flip-inner, .balcony-img, .drawer-panel { animation: none !important; transition: none !important; }
}
</style>
