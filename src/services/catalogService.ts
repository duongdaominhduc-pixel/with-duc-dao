import { supabase } from '../lib/supabase';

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
  cover_style: string;
  order_index: number;
  domain?: { slug: string; title: string };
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

export function resolveBookCover(slug: string): string {
  return BOOK_COVER_MAP[slug] || './assets/withducdao-domain-covers/domain-sql.webp';
}

export function resolveDomainCover(slug: string): string {
  return `./assets/withducdao-domain-covers/domain-${slug}.webp`;
}

export async function getDomainsWithStats(): Promise<DomainItem[]> {
  const [{ data: domains, error: domErr }, { data: books, error: bookErr }] = await Promise.all([
    supabase
      .from('domains')
      .select('id, slug, title, description, accent_color, order_index')
      .eq('is_active', true)
      .order('order_index', { ascending: true }),
    supabase.from('books').select('id, domain_id'),
  ]);

  if (domErr || bookErr) {
    throw new Error('Không tải được danh sách lĩnh vực.');
  }

  const counts = new Map<string, number>();
  for (const b of books || []) {
    counts.set(b.domain_id, (counts.get(b.domain_id) || 0) + 1);
  }

  return (domains || []).map((d) => ({
    ...d,
    bookCount: counts.get(d.id) || 0,
  }));
}

export async function getBooksByDomain(domainSlug: string): Promise<{
  domain: Omit<DomainItem, 'bookCount'> | null;
  books: BookItem[];
}> {
  if (!domainSlug) return { domain: null, books: [] };

  const { data: domain } = await supabase
    .from('domains')
    .select('id, slug, title, description, accent_color, order_index')
    .eq('slug', domainSlug)
    .maybeSingle();

  if (!domain) return { domain: null, books: [] };

  const { data: books } = await supabase
    .from('books')
    .select('id, domain_id, slug, title, author, description, cover_style, order_index')
    .eq('domain_id', domain.id)
    .order('order_index', { ascending: true });

  return { domain, books: books || [] };
}

export async function getBookWithChapters(
  bookSlug: string,
  userId: string | null
): Promise<{ book: BookItem; chapters: ChapterItem[] } | null> {
  const { data: book } = await supabase
    .from('books')
    .select('id, domain_id, slug, title, author, description, cover_style, order_index, domains(slug, title)')
    .eq('slug', bookSlug)
    .maybeSingle();

  if (!book) return null;

  const { data: chapters } = await supabase
    .from('chapters')
    .select('id, book_id, chapter_number, slug, title, summary')
    .eq('book_id', book.id)
    .order('chapter_number', { ascending: true });

  const chapterList = chapters || [];
  if (chapterList.length === 0) {
    return {
      book: {
        ...book,
        domain: Array.isArray(book.domains) ? book.domains[0] : book.domains ?? undefined,
      },
      chapters: [],
    };
  }

  const chapterIds = chapterList.map((c) => c.id);
  const [{ data: questions }, { data: flashcards }, progressRes] = await Promise.all([
    supabase.from('questions').select('id, chapter_id').in('chapter_id', chapterIds),
    supabase.from('flashcards').select('id, chapter_id').in('chapter_id', chapterIds),
    userId
      ? supabase
          .from('user_chapter_progress')
          .select('chapter_id, best_score, total_questions, attempts_count')
          .eq('user_id', userId)
          .in('chapter_id', chapterIds)
      : Promise.resolve({ data: [] }),
  ]);

  const qCount = new Map<string, number>();
  for (const q of questions || []) qCount.set(q.chapter_id, (qCount.get(q.chapter_id) || 0) + 1);

  const fCount = new Map<string, number>();
  for (const f of flashcards || []) fCount.set(f.chapter_id, (fCount.get(f.chapter_id) || 0) + 1);

  const progMap = new Map<string, ChapterProgress>();
  for (const p of progressRes.data || []) {
    progMap.set(p.chapter_id, {
      best_score: p.best_score,
      total_questions: p.total_questions,
      attempts_count: p.attempts_count,
    });
  }

  return {
    book: {
      ...book,
      domain: Array.isArray(book.domains) ? book.domains[0] : book.domains ?? undefined,
    },
    chapters: chapterList.map((c) => ({
      ...c,
      questionCount: qCount.get(c.id) || 0,
      flashcardCount: fCount.get(c.id) || 0,
      progress: progMap.get(c.id) || null,
    })),
  };
}
