import { supabase } from '../lib/supabase';
import { loadChapterContent } from '../lib/contentLoader';
import type { ChapterReadingData, ReadingHighlight } from '../types/reading';
import type { ReadingAnswerMap } from './readingEvaluation';

export {
  countReadingQuestions,
  countWords,
  evaluateReadingAttempt,
  normalizeAnswer,
} from './readingEvaluation';
export type {
  EvaluatedReadingQuestion,
  ReadingAnswerMap,
  ReadingEvaluationResult,
} from './readingEvaluation';

export async function getReadingByChapter(chapterId: string): Promise<ChapterReadingData | null> {
  const content = await loadChapterContent(chapterId);
  return content?.reading ?? null;
}

function isReadingHighlight(value: unknown): value is ReadingHighlight {
  if (!value || typeof value !== 'object') return false;
  const highlight = value as Partial<ReadingHighlight>;
  return (
    typeof highlight.id === 'string' &&
    typeof highlight.paragraph === 'string' &&
    typeof highlight.text === 'string' &&
    (highlight.color === 'yellow' || highlight.color === 'green' || highlight.color === 'pink')
  );
}

export async function getReadingProgress(
  chapterId: string,
  userId: string
): Promise<{
  bestScore: number;
  totalQuestions: number;
  attemptsCount: number;
  highlights: ReadingHighlight[];
}> {
  const { data, error } = await supabase
    .from('user_reading_progress')
    .select('best_score, total_questions, attempts_count, highlights')
    .eq('chapter_id', chapterId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  const savedHighlights = data?.highlights;
  return {
    bestScore: data?.best_score ?? 0,
    totalQuestions: data?.total_questions ?? 0,
    attemptsCount: data?.attempts_count ?? 0,
    highlights: Array.isArray(savedHighlights) ? savedHighlights.filter(isReadingHighlight) : [],
  };
}

export async function submitReadingAttempt(
  chapterId: string,
  score: number,
  totalQuestions: number,
  durationSeconds: number,
  answersSnapshot: ReadingAnswerMap
): Promise<{ ok: boolean; errorMessage?: string }> {
  const { error } = await supabase.rpc('submit_reading_attempt', {
    p_chapter_id: chapterId,
    p_score: score,
    p_total_questions: totalQuestions,
    p_duration_seconds: Math.max(0, Math.round(durationSeconds)),
    p_answers_snapshot: answersSnapshot,
  });

  if (error) return { ok: false, errorMessage: error.message };
  return { ok: true };
}

export async function saveReadingHighlights(
  chapterId: string,
  highlights: ReadingHighlight[]
): Promise<{ ok: boolean; errorMessage?: string }> {
  const { error } = await supabase.rpc('save_reading_highlights', {
    p_chapter_id: chapterId,
    p_highlights: highlights,
  });

  if (error) return { ok: false, errorMessage: error.message };
  return { ok: true };
}
