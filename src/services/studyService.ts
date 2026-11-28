import { supabase } from '../lib/supabase';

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
  const { data, error } = await supabase
    .from('chapters')
    .select('id, chapter_number, slug, title, summary, books(id, slug, title, domains(slug, title))')
    .eq('id', chapterId)
    .maybeSingle();

  if (error || !data) return null;

  const rawBook = Array.isArray(data.books) ? data.books[0] : data.books;
  const rawDomain = rawBook ? (Array.isArray(rawBook.domains) ? rawBook.domains[0] : rawBook.domains) : null;

  return {
    id: data.id,
    chapter_number: data.chapter_number,
    slug: data.slug,
    title: data.title,
    summary: data.summary || '',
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
  const { data, error } = await supabase
    .from('questions')
    .select('id, chapter_id, question_type, prompt, options, correct_option_ids, explanation, order_index')
    .eq('chapter_id', chapterId)
    .order('order_index', { ascending: true });

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    chapter_id: row.chapter_id,
    question_type: row.question_type === 'multi_select' ? 'multi_select' : 'single_choice',
    prompt: row.prompt,
    options: Array.isArray(row.options) ? (row.options as QuestionOption[]) : [],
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
  const [cardsRes, progRes] = await Promise.all([
    supabase
      .from('flashcards')
      .select('id, chapter_id, front_text, back_text, hint, order_index')
      .eq('chapter_id', chapterId)
      .order('order_index', { ascending: true }),
    userId
      ? supabase
          .from('user_chapter_progress')
          .select('mastered_flashcard_ids')
          .eq('user_id', userId)
          .eq('chapter_id', chapterId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  const flashcards = (cardsRes.data || []).map((c) => ({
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
