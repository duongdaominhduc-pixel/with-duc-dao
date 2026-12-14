import { ref } from 'vue';
import { supabase } from '../lib/supabase';
import { loadCatalog, loadChapterContent } from '../lib/contentLoader';
import type {
  BookReviewStats,
  ChapterProgressSnapshot,
  ContinueLearningItem,
  RetentionSummary,
  ReviewFlashcardItem,
  ReviewQuizItem,
} from '../types/retention';

export const retentionSummaryState = ref<RetentionSummary | null>(null);

export async function getRetentionSummary(force = false): Promise<RetentionSummary> {
  if (retentionSummaryState.value && !force) {
    return retentionSummaryState.value;
  }

  const [rpcRes, catalog] = await Promise.all([
    supabase.rpc('get_my_retention_summary'),
    loadCatalog(),
  ]);

  const raw = (rpcRes.data || {}) as {
    current_streak?: number;
    longest_streak?: number;
    last_active_date?: string | null;
    today_date?: string;
    active_week_dates?: string[];
    progress_rows?: ChapterProgressSnapshot[];
  };

  const progressRows: ChapterProgressSnapshot[] = Array.isArray(raw.progress_rows)
    ? raw.progress_rows
    : [];

  const chapterMap = new Map(catalog.chapters.map((c) => [c.id, c]));
  const bookMap = new Map(catalog.books.map((b) => [b.id, b]));
  const byBook: Record<string, BookReviewStats> = {};

  let totalWrongQuizzes = 0;
  let totalReviewFlashcards = 0;
  let continueItem: ContinueLearningItem | null = null;

  for (const row of progressRows) {
    const ch = chapterMap.get(row.chapter_id);
    if (!ch) continue;
    const book = bookMap.get(ch.book_id);
    if (!book) continue;

    const wrongLen = Array.isArray(row.wrong_question_ids) ? row.wrong_question_ids.length : 0;
    const reviewLen = Array.isArray(row.review_flashcard_ids) ? row.review_flashcard_ids.length : 0;

    totalWrongQuizzes += wrongLen;
    totalReviewFlashcards += reviewLen;

    if (!byBook[book.slug]) {
      byBook[book.slug] = {
        bookSlug: book.slug,
        bookTitle: book.title,
        wrongQuizCount: 0,
        reviewFlashcardCount: 0,
        studiedChapters: 0,
      };
    }
    byBook[book.slug].wrongQuizCount += wrongLen;
    byBook[book.slug].reviewFlashcardCount += reviewLen;
    byBook[book.slug].studiedChapters += 1;

    if (!continueItem) {
      continueItem = {
        chapterId: ch.id,
        chapterNumber: ch.chapter_number,
        chapterTitle: ch.title,
        bookSlug: book.slug,
        bookTitle: book.title,
        bestScore: row.best_score || 0,
        totalQuestions: row.total_questions || ch.questionCount || 0,
        attemptsCount: row.attempts_count || 0,
        masteredFlashcards: Array.isArray(row.mastered_flashcard_ids)
          ? row.mastered_flashcard_ids.length
          : 0,
        totalFlashcards: ch.flashcardCount || 0,
        lastStudiedAt: row.last_studied_at,
      };
    }
  }

  const summary: RetentionSummary = {
    currentStreak: raw.current_streak ?? 0,
    longestStreak: raw.longest_streak ?? 0,
    lastActiveDate: raw.last_active_date ?? null,
    todayDate: raw.today_date ?? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()),
    activeWeekDates: Array.isArray(raw.active_week_dates) ? raw.active_week_dates : [],
    totalWrongQuizzes,
    totalReviewFlashcards,
    byBook,
    continueItem,
    progressRows,
  };

  retentionSummaryState.value = summary;
  return summary;
}

export async function recordQuizWrongQuestions(
  chapterId: string,
  wrongIds: string[],
  resolvedIds: string[] = []
): Promise<void> {
  await supabase.rpc('record_quiz_wrong_questions', {
    p_chapter_id: chapterId,
    p_wrong_ids: wrongIds,
    p_resolved_ids: resolvedIds,
  });
  await getRetentionSummary(true);
}

export async function saveFlashcardStates(
  chapterId: string,
  masteredIds: string[],
  reviewIds: string[]
): Promise<void> {
  await supabase.rpc('save_flashcard_states', {
    p_chapter_id: chapterId,
    p_mastered_ids: masteredIds,
    p_review_ids: reviewIds,
  });
  await getRetentionSummary(true);
}

export async function getReviewQueue(bookSlug?: string): Promise<{
  quizzes: ReviewQuizItem[];
  flashcards: ReviewFlashcardItem[];
}> {
  const [summary, catalog] = await Promise.all([
    getRetentionSummary(true),
    loadCatalog(),
  ]);

  const chapterMap = new Map(catalog.chapters.map((c) => [c.id, c]));
  const bookMap = new Map(catalog.books.map((b) => [b.id, b]));

  const relevantRows = summary.progressRows.filter((row) => {
    const hasItems =
      (row.wrong_question_ids?.length || 0) > 0 || (row.review_flashcard_ids?.length || 0) > 0;
    if (!hasItems) return false;
    if (!bookSlug || bookSlug === 'all') return true;
    const ch = chapterMap.get(row.chapter_id);
    const book = ch ? bookMap.get(ch.book_id) : null;
    return book?.slug === bookSlug;
  });

  const quizzes: ReviewQuizItem[] = [];
  const flashcards: ReviewFlashcardItem[] = [];

  await Promise.all(
    relevantRows.map(async (row) => {
      const ch = chapterMap.get(row.chapter_id);
      const book = ch ? bookMap.get(ch.book_id) : null;
      if (!ch || !book) return;

      const content = await loadChapterContent(ch.id);
      if (!content) return;

      const wrongSet = new Set(row.wrong_question_ids || []);
      const reviewSet = new Set(row.review_flashcard_ids || []);

      for (const q of content.questions) {
        if (wrongSet.has(q.id)) {
          quizzes.push({
            id: q.id,
            chapterId: ch.id,
            chapterLabel: `Chương ${ch.chapter_number}`,
            bookSlug: book.slug,
            bookTitle: book.title,
            questionType: q.question_type,
            prompt: q.prompt,
            options: q.options,
            correctOptionIds: q.correct_option_ids,
            explanation: q.explanation,
          });
        }
      }

      for (const f of content.flashcards) {
        if (reviewSet.has(f.id)) {
          flashcards.push({
            id: f.id,
            chapterId: ch.id,
            chapterLabel: `Chương ${ch.chapter_number}`,
            bookSlug: book.slug,
            bookTitle: book.title,
            frontText: f.front_text,
            backText: f.back_text,
            hint: f.hint,
          });
        }
      }
    })
  );

  return { quizzes, flashcards };
}

export async function resolveReviewFlashcard(chapterId: string, flashcardId: string): Promise<void> {
  const summary = await getRetentionSummary();
  const row = summary.progressRows.find((r) => r.chapter_id === chapterId);
  if (!row) return;

  const nextMastered = Array.from(new Set([...(row.mastered_flashcard_ids || []), flashcardId]));
  const nextReview = (row.review_flashcard_ids || []).filter((id) => id !== flashcardId);

  await saveFlashcardStates(chapterId, nextMastered, nextReview);
}
