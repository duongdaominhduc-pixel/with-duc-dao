import { supabase } from '../lib/supabase';
import { loadCatalog } from '../lib/contentLoader';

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
  domain_id: string;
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
  progress: ChapterProgress | null;
}

const BOOK_COVER_MAP: Record<string, string> = {
  'sql-cookbook': './assets/books/sql-cookbook.jpg',
  'openintro-statistics': './assets/books/openintro-statistics.jpg',
  'practical-statistics-ds': './assets/books/practical-statistics-ds.jpg',
  inspired: './assets/books/inspired.jpg',
  'lean-analytics': './assets/books/lean-analytics.jpg',
  'lean-product-lifecycle': './assets/withducdao-domain-covers/domain-product-sense.webp',
  'mastering-power-bi': './assets/withducdao-domain-covers/domain-power-bi.webp',
  'power-bi-study-guide': './assets/withducdao-domain-covers/domain-statistics.webp',
  'trustworthy-experiments': './assets/books/trustworthy-experiments.jpg',
  'mongodb-definitive-guide': './assets/books/mongodb-definitive-guide.jpg',
  'cassandra-er': './assets/withducdao-domain-covers/domain-cassandra.webp',
};

export function resolveBookCover(slug: string, cover?: string): string {
  return cover || BOOK_COVER_MAP[slug] || './assets/withducdao-domain-covers/domain-sql.webp';
}

export function resolveDomainCover(slug: string): string {
  return `./assets/withducdao-domain-covers/domain-${slug}.webp`;
}

export async function getDomainsWithStats(): Promise<DomainItem[]> {
  const catalog = await loadCatalog();
  const counts = new Map<string, number>();
  for (const b of catalog.books) {
    counts.set(b.domain_id, (counts.get(b.domain_id) || 0) + 1);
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

export async function getBooksByDomain(domainSlug: string): Promise<{
  domain: Omit<DomainItem, 'bookCount'> | null;
  books: BookItem[];
}> {
  if (!domainSlug) return { domain: null, books: [] };

  const catalog = await loadCatalog();
  const domain = catalog.domains.find((d) => d.slug === domainSlug && d.is_active);
  if (!domain) return { domain: null, books: [] };

  const books = catalog.books
    .filter((b) => b.domain_id === domain.id)
    .sort((a, b) => a.order_index - b.order_index)
    .map((b) => ({
      id: b.id,
      domain_id: b.domain_id,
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

  const statsMap = new Map<string, { chapters: number; questions: number; flashcards: number }>();
  for (const ch of catalog.chapters) {
    const prev = statsMap.get(ch.book_id) || { chapters: 0, questions: 0, flashcards: 0 };
    prev.chapters += 1;
    prev.questions += ch.questionCount || 0;
    prev.flashcards += ch.flashcardCount || 0;
    statsMap.set(ch.book_id, prev);
  }

  const books: EnrichedBookItem[] = catalog.books
    .filter((b) => b.domain_id === domain.id)
    .sort((a, b) => a.order_index - b.order_index)
    .map((b) => {
      const stats = statsMap.get(b.id) || { chapters: 0, questions: 0, flashcards: 0 };
      return {
        id: b.id,
        domain_id: b.domain_id,
        slug: b.slug,
        title: b.title,
        author: b.author,
        description: b.description,
        cover: b.cover,
        cover_style: b.cover_style,
        official_url: b.official_url,
        order_index: b.order_index,
        chapterCount: stats.chapters,
        totalQuestions: stats.questions,
        totalFlashcards: stats.flashcards,
      };
    });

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
      progress: progMap.get(c.id) || null,
    })),
  };
}
