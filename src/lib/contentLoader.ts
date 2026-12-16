import { supabase } from './supabase';
import type { ChapterReadingData } from '../types/reading';
import type { ChapterWritingData } from '../types/writing';

export interface RawDomain {
  id: string;
  slug: string;
  title: string;
  description: string;
  accent_color: string;
  order_index: number;
  is_active: boolean;
}

export type BookTrackType = 'domain' | 'language' | 'uel';

export interface RawBook {
  id: string;
  domain_id: string | null;
  domain_slug: string | null;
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
}

export interface RawChapter {
  id: string;
  book_id: string;
  book_slug: string;
  chapter_number: number;
  slug: string;
  title: string;
  summary: string;
  questionCount: number;
  flashcardCount: number;
  readingCount?: number;
  writing?: ChapterWritingData | null;
  content_path?: string;
}

export interface CatalogData {
  domains: RawDomain[];
  books: RawBook[];
  chapters: RawChapter[];
}

export interface ChapterContentData {
  chapter_id: string;
  questions: Array<{
    id: string;
    chapter_id: string;
    question_type: 'single_choice' | 'multi_select';
    prompt: string;
    options: Array<{ id: string; text: string }>;
    correct_option_ids: string[];
    explanation: string;
    order_index: number;
  }>;
  flashcards: Array<{
    id: string;
    chapter_id: string;
    front_text: string;
    back_text: string;
    hint: string;
    order_index: number;
  }>;
  reading?: ChapterReadingData | null;
  writing?: ChapterWritingData | null;
}

let catalogPromise: Promise<CatalogData> | null = null;
const chapterCache = new Map<string, Promise<ChapterContentData | null>>();

function dataUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}data/${relativePath}`;
}

/** Accept the compact `reading.passage` shape used by imported study documents. */
function normalizeReading(value: unknown): ChapterReadingData | null {
  if (!value || typeof value !== 'object') return null;
  const reading = value as Partial<ChapterReadingData> & {
    passage?: { title?: string; paragraphs?: Array<{ label: string; text: string }> };
  };
  if (Array.isArray(reading.paragraphs)) return reading as ChapterReadingData;
  if (!reading.passage || !Array.isArray(reading.passage.paragraphs)) return null;

  const paragraphs = reading.passage.paragraphs;
  const wordCount = paragraphs.reduce((total, paragraph) =>
    total + paragraph.text.trim().split(/\s+/).filter(Boolean).length, 0);
  return {
    id: reading.id || crypto.randomUUID(),
    title: reading.passage.title || 'Reading Lab',
    word_count: wordCount,
    estimated_minutes: Math.max(1, Math.ceil(wordCount / 130)),
    selected_types: reading.selected_types || [],
    selection_rationale: reading.selection_rationale || '',
    paragraphs,
    sections: reading.sections || [],
  };
}

async function loadStaticCatalog(): Promise<CatalogData> {
  const res = await fetch(dataUrl('catalog.json'), { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error('Không tải được dữ liệu danh mục học tập từ JSON.');
  }
  return (await res.json()) as CatalogData;
}

async function loadDatabaseCatalog(): Promise<CatalogData | null> {
  let domainsRes;
  let booksRes;
  let chaptersRes;
  try {
    [domainsRes, booksRes, chaptersRes] = await Promise.all([
      supabase
        .from('domains')
        .select('id, slug, title, description, accent_color, order_index, is_active'),
      supabase
        .from('books')
        .select('id, domain_id, slug, title, author, description, cover, cover_style, official_url, order_index'),
      supabase
        .from('chapters')
        .select('id, book_id, chapter_number, slug, title, summary'),
    ]);
  } catch (error) {
    console.warn('[contentLoader] Supabase catalog request failed; using static catalog fallback.', error);
    return null;
  }
  const failedQuery = [domainsRes, booksRes, chaptersRes].find((result) => result.error);
  if (failedQuery?.error) {
    console.warn('[contentLoader] Supabase catalog unavailable; using static catalog fallback.', failedQuery.error);
    return null;
  }

  const domainSlugById = new Map((domainsRes.data || []).map((domain) => [domain.id, domain.slug]));
  return {
    domains: (domainsRes.data || []) as RawDomain[],
    books: (booksRes.data || []).map((book) => ({
      ...book,
      domain_slug: domainSlugById.get(book.domain_id) || '',
      // Only stamp track fields when the DB row actually carries them, so the
      // static-catalog merge (db spread over static) never clobbers `uel`.
      ...(() => {
        const track = (book as RawBook).track_type ?? (book as RawBook).category;
        return track ? { track_type: track, category: track } : {};
      })(),
    })) as RawBook[],
    chapters: (chaptersRes.data || []).map((chapter) => {
      const chapterId = chapter.id;
      return {
        ...chapter,
        book_slug: (booksRes.data || []).find((book) => book.id === chapter.book_id)?.slug || '',
        questionCount: 0,
        flashcardCount: 0,
        content_path: undefined,
        id: chapterId,
      };
    }) as RawChapter[],
  };
}

function mergeById<T extends { id: string }>(staticRows: T[], databaseRows: T[]): T[] {
  const merged = new Map(staticRows.map((row) => [row.id, row]));
  for (const row of databaseRows) merged.set(row.id, { ...merged.get(row.id), ...row });
  return [...merged.values()];
}

function hasIdentityConflict<T extends { id: string }>(
  staticRows: T[],
  databaseRows: T[],
  getKey: (row: T) => string
): boolean {
  const staticIdsByKey = new Map(staticRows.map((row) => [getKey(row), row.id]));
  return databaseRows.some((row) => {
    const staticId = staticIdsByKey.get(getKey(row));
    return staticId !== undefined && staticId !== row.id;
  });
}

export function loadCatalog(): Promise<CatalogData> {
  if (!catalogPromise) {
    const request = Promise.all([
      loadStaticCatalog().then((data) => ({ data })).catch((error: unknown) => ({ error })),
      loadDatabaseCatalog(),
    ]).then(([staticResult, databaseCatalog]) => {
      if ('error' in staticResult) {
        if (databaseCatalog) return databaseCatalog;
        throw staticResult.error;
      }

      if (!databaseCatalog) return staticResult.data;
      const hasConflictingIds =
        hasIdentityConflict(staticResult.data.domains, databaseCatalog.domains, (domain) => domain.slug) ||
        hasIdentityConflict(
          staticResult.data.books,
          databaseCatalog.books,
          (book) => `${book.domain_slug ?? ''}/${book.slug}`
        ) ||
        hasIdentityConflict(
          staticResult.data.chapters,
          databaseCatalog.chapters,
          (chapter) => `${chapter.book_slug}/${chapter.slug}`
        );
      if (hasConflictingIds) {
        console.warn('[contentLoader] Supabase catalog IDs conflict with the static catalog; using static catalog fallback.');
        return staticResult.data;
      }

      return {
        domains: mergeById(staticResult.data.domains, databaseCatalog.domains),
        books: mergeById(staticResult.data.books, databaseCatalog.books),
        chapters: mergeById(staticResult.data.chapters, databaseCatalog.chapters).map((chapter) => {
          const staticChapter = staticResult.data.chapters.find((item) => item.id === chapter.id);
          return {
            ...chapter,
            questionCount: staticChapter?.questionCount ?? chapter.questionCount,
            flashcardCount: staticChapter?.flashcardCount ?? chapter.flashcardCount,
            readingCount: staticChapter?.readingCount ?? chapter.readingCount,
            writing: staticChapter?.writing ?? chapter.writing ?? null,
            content_path: staticChapter?.content_path ?? chapter.content_path,
          };
        }),
      };
    });
    catalogPromise = request.catch((error: unknown) => {
      catalogPromise = null;
      throw error;
    });
  }
  return catalogPromise;
}

async function loadDatabaseChapterContent(chapterId: string): Promise<ChapterContentData | null> {
  let chapterRes;
  try {
    chapterRes = await supabase
      .from('chapters')
      .select('id')
      .eq('id', chapterId)
      .maybeSingle();
  } catch (error) {
    console.warn(`[contentLoader] Supabase chapter lookup failed for ${chapterId}; using JSON fallback.`, error);
    return null;
  }
  if (chapterRes.error) {
    console.warn(`[contentLoader] Supabase chapter lookup failed for ${chapterId}; using JSON fallback.`, chapterRes.error);
    return null;
  }
  if (!chapterRes.data) return null;

  let questionsRes;
  let flashcardsRes;
  try {
    [questionsRes, flashcardsRes] = await Promise.all([
      supabase
        .from('questions')
        .select('id, chapter_id, question_type, prompt, options, correct_option_ids, explanation, order_index')
        .eq('chapter_id', chapterId)
        .order('order_index'),
      supabase
        .from('flashcards')
        .select('id, chapter_id, front_text, back_text, hint, order_index')
        .eq('chapter_id', chapterId)
        .order('order_index'),
    ]);
  } catch (error) {
    console.warn(`[contentLoader] Supabase study content unavailable for ${chapterId}; using JSON fallback.`, error);
    return null;
  }
  const failedQuery = [questionsRes, flashcardsRes].find((result) => result.error);
  if (failedQuery?.error) {
    console.warn(`[contentLoader] Supabase study content unavailable for ${chapterId}; using JSON fallback.`, failedQuery.error);
    return null;
  }

  return {
    chapter_id: chapterId,
    questions: (questionsRes.data || []) as ChapterContentData['questions'],
    flashcards: (flashcardsRes.data || []) as ChapterContentData['flashcards'],
    reading: null,
    writing: null,
  };
}

async function loadStaticChapterContent(chapterId: string): Promise<ChapterContentData | null> {
  const catalog = await loadCatalog();
  const meta = catalog.chapters.find((chapter) => chapter.id === chapterId);
  const paths: string[] = [];
  if (meta?.content_path) paths.push(meta.content_path);
  paths.push(`chapters/${encodeURIComponent(chapterId)}.json`);

  for (const relPath of paths) {
    try {
      const res = await fetch(dataUrl(relPath));
      if (res.ok) {
        const content = (await res.json()) as ChapterContentData;
        return { ...content, reading: normalizeReading(content.reading) };
      }
    } catch {
      // Try the next compatibility path.
    }
  }
  return null;
}

export function loadChapterContent(chapterId: string): Promise<ChapterContentData | null> {
  if (!chapterId) return Promise.resolve(null);
  const existing = chapterCache.get(chapterId);
  if (existing) return existing;

  const request = (async () => {
    const databaseContent = await loadDatabaseChapterContent(chapterId);
    if (!databaseContent) return loadStaticChapterContent(chapterId);

    const staticContent = await loadStaticChapterContent(chapterId);
    return { ...databaseContent, reading: staticContent?.reading ?? null, writing: staticContent?.writing ?? null };
  })();
  chapterCache.set(chapterId, request);
  return request;
}
