import { supabase } from '../lib/supabase';
import { loadCatalog, type BookTrackType, type RawBook } from '../lib/contentLoader';
import { publicAssetUrl } from '../lib/publicAsset';

export type { BookTrackType };

/**
 * Resolve a book's track. Explicit `track_type`/`category` from the manifest
 * wins (e.g. UEL courses); otherwise infer from the legacy slugs so existing
 * domain/language books are unaffected.
 */
export function resolveBookTrack(
  book: Pick<RawBook, 'track_type' | 'category' | 'language_slug' | 'domain_slug'>,
): BookTrackType {
  if (book.track_type === 'uel' || book.category === 'uel') return 'uel';
  if (book.track_type) return book.track_type;
  if (book.category) return book.category;
  return book.language_slug ? 'language' : 'domain';
}

export function isUelBook(
  book: Pick<RawBook, 'track_type' | 'category' | 'language_slug' | 'domain_slug'>,
): boolean {
  return resolveBookTrack(book) === 'uel';
}
import { LANGUAGES, type LanguageItem } from '../lib/languages';
import type { ChapterWritingData } from '../types/writing';

export interface DomainItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  accent_color: string;
  order_index: number;
  bookCount: number;
}

export interface BookItem {
  id: string;
  domain_id: string | null;
  language_slug?: string;
  track_type?: BookTrackType;
  category?: BookTrackType;
  slug: string;
  title: string;
  author: string;
  description: string;
  cover?: string;
  cover_style: string;
  official_url?: string;
  order_index: number;
  domain?: { slug: string; title: string };
}

export interface EnrichedBookItem extends BookItem {
  chapterCount: number;
  totalQuestions: number;
  totalFlashcards: number;
}

export interface ChapterProgress {
  best_score: number;
  total_questions: number;
  attempts_count: number;
}

export interface ChapterItem {
  id: string;
  book_id: string;
  chapter_number: number;
  slug: string;
  title: string;
  summary: string;
  questionCount: number;
  flashcardCount: number;
  readingCount?: number;
  writing?: ChapterWritingData | null;
  progress: ChapterProgress | null;
}

const BOOK_COVER_MAP: Record<string, string> = {
  'sql-cookbook': publicAssetUrl('assets/books/sql-cookbook.jpg'),
  'openintro-statistics': publicAssetUrl('assets/books/openintro-statistics.jpg'),
  'practical-statistics-ds': publicAssetUrl('assets/books/practical-statistics-ds.jpg'),
  inspired: publicAssetUrl('assets/books/inspired.jpg'),
  'lean-analytics': publicAssetUrl('assets/books/lean-analytics.jpg'),
  'lean-product-lifecycle': publicAssetUrl('assets/withducdao-domain-covers/domain-product-sense.webp'),
  'mastering-power-bi': publicAssetUrl('assets/withducdao-domain-covers/domain-power-bi.webp'),
  'power-bi-study-guide': publicAssetUrl('assets/withducdao-domain-covers/domain-statistics.webp'),
  'trustworthy-experiments': publicAssetUrl('assets/books/trustworthy-experiments.jpg'),
  'mongodb-definitive-guide': publicAssetUrl('assets/books/mongodb-definitive-guide.jpg'),
  'cassandra-er': publicAssetUrl('assets/withducdao-domain-covers/domain-cassandra.webp'),
};

export function resolveBookCover(slug: string, cover?: string): string {
  return publicAssetUrl(cover) || BOOK_COVER_MAP[slug] || publicAssetUrl('assets/withducdao-domain-covers/domain-sql.webp');
}

export function resolveDomainCover(slug: string): string {
  const path = publicAssetUrl(`assets/withducdao-domain-covers/domain-${slug}.webp`);
  if (slug === 'web-development') {
    return publicAssetUrl('assets/withducdao-domain-covers/domain-sql.webp');
  }
  return path;
}

export async function getDomainsWithStats(): Promise<DomainItem[]> {
  const catalog = await loadCatalog();
  const counts = new Map<string, number>();
  for (const b of catalog.books) {
    if (b.domain_id && !b.language_slug) {
      counts.set(b.domain_id, (counts.get(b.domain_id) || 0) + 1);
    }
  }

  return catalog.domains
    .filter((d) => d.is_active)
    .sort((a, b) => a.order_index - b.order_index)
    .map((d) => ({
      id: d.id,
      slug: d.slug,
      title: d.title,
      description: d.description,
      accent_color: d.accent_color,
      order_index: d.order_index,
      bookCount: counts.get(d.id) || 0,
    }));
}

export async function getLanguagesWithStats(): Promise<Array<LanguageItem & { bookCount: number }>> {
  const catalog = await loadCatalog();
  const counts = new Map<string, number>();
  for (const book of catalog.books) {
    if (book.language_slug) {
      counts.set(book.language_slug, (counts.get(book.language_slug) || 0) + 1);
    }
  }

  return LANGUAGES.map((language) => ({
    ...language,
    bookCount: counts.get(language.slug) || 0,
  }));
}

function enrichBooks(rawBooks: Awaited<ReturnType<typeof loadCatalog>>['books'], catalog: Awaited<ReturnType<typeof loadCatalog>>) {
  const statsMap = new Map<string, { chapters: number; questions: number; flashcards: number }>();
  for (const chapter of catalog.chapters) {
    const stats = statsMap.get(chapter.book_id) || { chapters: 0, questions: 0, flashcards: 0 };
    stats.chapters += 1;
    stats.questions += chapter.questionCount || 0;
    stats.flashcards += chapter.flashcardCount || 0;
    statsMap.set(chapter.book_id, stats);
  }

  return rawBooks.map((book): EnrichedBookItem => {
    const stats = statsMap.get(book.id) || { chapters: 0, questions: 0, flashcards: 0 };
    return {
      id: book.id,
      domain_id: book.domain_id,
      language_slug: book.language_slug,
      track_type: book.track_type,
      category: book.category,
      slug: book.slug,
      title: book.title,
      author: book.author,
      description: book.description,
      cover: book.cover,
      cover_style: book.cover_style,
      official_url: book.official_url,
      order_index: book.order_index,
      chapterCount: stats.chapters,
      totalQuestions: stats.questions,
      totalFlashcards: stats.flashcards,
    };
  });
}

export async function getBooksByDomain(domainSlug: string): Promise<{
  domain: Omit<DomainItem, 'bookCount'> | null;
  books: BookItem[];
}> {
  if (!domainSlug) return { domain: null, books: [] };

  const catalog = await loadCatalog();
  const domain = catalog.domains.find((d) => d.slug === domainSlug && d.is_active);
  if (!domain) return { domain: null, books: [] };

  const books = catalog.books
    .filter((b) => b.domain_id === domain.id && !b.language_slug)
    .sort((a, b) => a.order_index - b.order_index)
    .map((b) => ({
      id: b.id,
      domain_id: b.domain_id,
      language_slug: b.language_slug,
      track_type: b.track_type,
      category: b.category,
      slug: b.slug,
      title: b.title,
      author: b.author,
      description: b.description,
      cover: b.cover,
      cover_style: b.cover_style,
      official_url: b.official_url,
      order_index: b.order_index,
    }));

  return {
    domain: {
      id: domain.id,
      slug: domain.slug,
      title: domain.title,
      description: domain.description,
      accent_color: domain.accent_color,
      order_index: domain.order_index,
    },
    books,
  };
}

/**
 * Returns domain metadata and books enriched with chapter, quiz, and flashcard totals.
 */
export async function getDomainBooksEnriched(domainSlug: string): Promise<{
  domain: Omit<DomainItem, 'bookCount'> | null;
  books: EnrichedBookItem[];
}> {
  if (!domainSlug) return { domain: null, books: [] };

  const catalog = await loadCatalog();
  const domain = catalog.domains.find((d) => d.slug === domainSlug && d.is_active);
  if (!domain) return { domain: null, books: [] };

  const rawBooks = catalog.books
    .filter((b) => b.domain_id === domain.id && !b.language_slug)
    .sort((a, b) => a.order_index - b.order_index);
  const books = enrichBooks(rawBooks, catalog);

  return {
    domain: {
      id: domain.id,
      slug: domain.slug,
      title: domain.title,
      description: domain.description,
      accent_color: domain.accent_color,
      order_index: domain.order_index,
    },
    books,
  };
}

export async function getLanguageBooksEnriched(languageSlug: string): Promise<{
  language: LanguageItem | null;
  books: EnrichedBookItem[];
}> {
  if (!languageSlug) return { language: null, books: [] };

  const language = LANGUAGES.find((item) => item.slug === languageSlug);
  if (!language) return { language: null, books: [] };

  const catalog = await loadCatalog();
  const rawBooks = catalog.books
    .filter((book) => book.language_slug === language.slug)
    .sort((a, b) => a.order_index - b.order_index);

  return {
    language,
    books: enrichBooks(rawBooks, catalog),
  };
}

/**
 * UEL-track books from the static catalog (track_type/category "uel").
 * Their `title` is the full Vietnamese course title rendered verbatim on the
 * stitched Bookplate — no abbreviations, no hardcoded semester/year labels.
 */
export async function getUelBooksEnriched(): Promise<EnrichedBookItem[]> {
  const catalog = await loadCatalog();
  const rawBooks = catalog.books
    .filter((book) => isUelBook(book))
    .sort((a, b) => a.order_index - b.order_index);
  return enrichBooks(rawBooks, catalog);
}

export async function getBookWithChapters(
  bookSlug: string,
  userId: string | null
): Promise<{ book: BookItem; chapters: ChapterItem[] } | null> {
  const catalog = await loadCatalog();
  const rawBook = catalog.books.find((b) => b.slug === bookSlug);
  if (!rawBook) return null;

  const domain = catalog.domains.find((d) => d.id === rawBook.domain_id);
  const book: BookItem = {
    id: rawBook.id,
    domain_id: rawBook.domain_id,
    language_slug: rawBook.language_slug,
    track_type: rawBook.track_type,
    category: rawBook.category,
    slug: rawBook.slug,
    title: rawBook.title,
    author: rawBook.author,
    description: rawBook.description,
    cover: rawBook.cover,
    cover_style: rawBook.cover_style,
    official_url: rawBook.official_url,
    order_index: rawBook.order_index,
    domain: domain ? { slug: domain.slug, title: domain.title } : undefined,
  };

  const chapterList = catalog.chapters
    .filter((c) => c.book_id === rawBook.id)
    .sort((a, b) => a.chapter_number - b.chapter_number);

  if (chapterList.length === 0) {
    return { book, chapters: [] };
  }

  const chapterIds = chapterList.map((c) => c.id);
  const progressRes = userId
    ? await supabase
        .from('user_chapter_progress')
        .select('chapter_id, best_score, total_questions, attempts_count')
        .eq('user_id', userId)
        .in('chapter_id', chapterIds)
    : { data: [] };

  const progMap = new Map<string, ChapterProgress>();
  for (const p of progressRes.data || []) {
    progMap.set(p.chapter_id, {
      best_score: p.best_score,
      total_questions: p.total_questions,
      attempts_count: p.attempts_count,
    });
  }

  return {
    book,
    chapters: chapterList.map((c) => ({
      id: c.id,
      book_id: c.book_id,
      chapter_number: c.chapter_number,
      slug: c.slug,
      title: c.title,
      summary: c.summary,
      questionCount: c.questionCount || 0,
      flashcardCount: c.flashcardCount || 0,
      readingCount: c.readingCount || 0,
      writing: c.writing ?? null,
      progress: progMap.get(c.id) || null,
    })),
  };
}
