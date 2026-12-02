export interface RawDomain {
  id: string;
  slug: string;
  title: string;
  description: string;
  accent_color: string;
  order_index: number;
  is_active: boolean;
}

export interface RawBook {
  id: string;
  domain_id: string;
  domain_slug: string;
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
}

let catalogPromise: Promise<CatalogData> | null = null;
const chapterCache = new Map<string, Promise<ChapterContentData | null>>();

function dataUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}data/${relativePath}`;
}

export function loadCatalog(): Promise<CatalogData> {
  if (!catalogPromise) {
    catalogPromise = fetch(dataUrl('catalog.json')).then(async (res) => {
      if (!res.ok) {
        catalogPromise = null;
        throw new Error('Không tải được dữ liệu danh mục học tập.');
      }
      return (await res.json()) as CatalogData;
    });
  }
  return catalogPromise;
}

export function loadChapterContent(chapterId: string): Promise<ChapterContentData | null> {
  if (!chapterId) return Promise.resolve(null);
  const existing = chapterCache.get(chapterId);
  if (existing) return existing;

  const req = (async () => {
    const catalog = await loadCatalog().catch(() => null);
    const meta = catalog?.chapters.find((c) => c.id === chapterId);
    const paths: string[] = [];
    if (meta?.content_path) paths.push(meta.content_path);
    paths.push(`chapters/${encodeURIComponent(chapterId)}.json`);

    for (const relPath of paths) {
      try {
        const res = await fetch(dataUrl(relPath));
        if (res.ok) {
          return (await res.json()) as ChapterContentData;
        }
      } catch {
        // try next fallback path
      }
    }
    return null;
  })();

  chapterCache.set(chapterId, req);
  return req;
}
