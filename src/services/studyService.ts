import { supabase } from '../lib/supabase';
import { loadCatalog, loadChapterContent } from '../lib/contentLoader';

export interface QuestionOption {
  id: string;
  text: string;
}

export interface QuestionItem {
  id: string;
  chapter_id: string;
  question_type: 'single_choice' | 'multi_select';
  prompt: string;
  options: QuestionOption[];
  correct_option_ids: string[];
  explanation: string;
  order_index: number;
}

export interface FlashcardItem {
  id: string;
  chapter_id: string;
  front_text: string;
  back_text: string;
  hint: string;
  order_index: number;
}

export interface ChapterContext {
  id: string;
  chapter_number: number;
  slug: string;
  title: string;
  summary: string;
  book: {
    id: string;
    slug: string;
    title: string;
    domain: {
      slug: string;
      title: string;
    } | null;
  } | null;
}

export async function getChapterContext(chapterId: string): Promise<ChapterContext | null> {
  const catalog = await loadCatalog();
  const chapter = catalog.chapters.find((c) => c.id === chapterId);
  if (!chapter) return null;

  const rawBook = catalog.books.find((b) => b.id === chapter.book_id) || null;
  const rawDomain = rawBook
    ? catalog.domains.find((d) => d.id === rawBook.domain_id) || null
    : null;

  return {
    id: chapter.id,
    chapter_number: chapter.chapter_number,
    slug: chapter.slug,
    title: chapter.title,
    summary: chapter.summary || '',
    book: rawBook
      ? {
          id: rawBook.id,
          slug: rawBook.slug,
          title: rawBook.title,
          domain: rawDomain ? { slug: rawDomain.slug, title: rawDomain.title } : null,
        }
      : null,
  };
}

export async function getQuestionsByChapter(chapterId: string): Promise<QuestionItem[]> {
  const content = await loadChapterContent(chapterId);
  if (!content) return [];

  return [...content.questions]
    .sort((a, b) => a.order_index - b.order_index)
    .map((row) => ({
      id: row.id,
      chapter_id: row.chapter_id,
      question_type: row.question_type === 'multi_select' ? 'multi_select' : 'single_choice',
      prompt: row.prompt,
      options: Array.isArray(row.options) ? row.options : [],
      correct_option_ids: Array.isArray(row.correct_option_ids) ? row.correct_option_ids : [],
      explanation: row.explanation || '',
      order_index: row.order_index,
    }));
}

/** Pure evaluator for single_choice and multi_select questions. */
export function evaluateAnswer(question: QuestionItem, selectedIds: string[]): boolean {
  const expectedSet = new Set(question.correct_option_ids);
  const actualSet = new Set(selectedIds);
  if (actualSet.size !== expectedSet.size) return false;
  for (const id of expectedSet) {
    if (!actualSet.has(id)) return false;
  }
  return true;
}

export async function submitChapterAttempt(
  chapterId: string,
  score: number,
  totalQuestions: number,
  durationSeconds: number
): Promise<{ ok: boolean; errorMessage?: string }> {
  const { error } = await supabase.rpc('submit_chapter_attempt', {
    p_chapter_id: chapterId,
    p_score: score,
    p_total_questions: totalQuestions,
    p_duration_seconds: Math.max(0, Math.round(durationSeconds)),
  });

  if (error) {
    return { ok: false, errorMessage: error.message };
  }
  return { ok: true };
}

export async function getFlashcardsByChapter(
  chapterId: string,
  userId: string | null
): Promise<{ flashcards: FlashcardItem[]; masteredIds: string[] }> {
  const [content, progRes] = await Promise.all([
    loadChapterContent(chapterId),
    userId
      ? supabase
          .from('user_chapter_progress')
          .select('mastered_flashcard_ids')
          .eq('user_id', userId)
          .eq('chapter_id', chapterId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  const flashcards = [...(content?.flashcards || [])]
    .sort((a, b) => a.order_index - b.order_index)
    .map((c) => ({
      id: c.id,
      chapter_id: c.chapter_id,
      front_text: c.front_text,
      back_text: c.back_text,
      hint: c.hint || '',
      order_index: c.order_index,
    }));

  const masteredIds = Array.isArray(progRes.data?.mastered_flashcard_ids)
    ? (progRes.data.mastered_flashcard_ids as string[])
    : [];

  return { flashcards, masteredIds };
}

export async function saveFlashcardMastery(
  chapterId: string,
  masteredIds: string[]
): Promise<{ ok: boolean; errorMessage?: string }> {
  const uniqueIds = Array.from(new Set(masteredIds));
  const { error } = await supabase.rpc('save_flashcard_mastery', {
    p_chapter_id: chapterId,
    p_mastered_ids: uniqueIds,
  });

  if (error) {
    return { ok: false, errorMessage: error.message };
  }
  return { ok: true };
}
