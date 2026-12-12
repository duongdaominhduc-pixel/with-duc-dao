export interface ChapterProgressSnapshot {
  chapter_id: string;
  best_score: number;
  total_questions: number;
  attempts_count: number;
  mastered_flashcard_ids: string[];
  wrong_question_ids: string[];
  review_flashcard_ids: string[];
  last_studied_at: string;
}

export interface BookReviewStats {
  bookSlug: string;
  bookTitle: string;
  wrongQuizCount: number;
  reviewFlashcardCount: number;
  studiedChapters: number;
}

export interface ContinueLearningItem {
  chapterId: string;
  chapterNumber: number;
  chapterTitle: string;
  bookSlug: string;
  bookTitle: string;
  bestScore: number;
  totalQuestions: number;
  attemptsCount: number;
  masteredFlashcards: number;
  totalFlashcards: number;
  lastStudiedAt: string;
}

export interface RetentionSummary {
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
  todayDate: string;
  activeWeekDates: string[];
  totalWrongQuizzes: number;
  totalReviewFlashcards: number;
  byBook: Record<string, BookReviewStats>;
  continueItem: ContinueLearningItem | null;
  progressRows: ChapterProgressSnapshot[];
}

export interface ReviewQuizItem {
  id: string;
  chapterId: string;
  chapterLabel: string;
  bookSlug: string;
  bookTitle: string;
  questionType: 'single_choice' | 'multi_select';
  prompt: string;
  options: Array<{ id: string; text: string }>;
  correctOptionIds: string[];
  explanation: string;
}

export interface ReviewFlashcardItem {
  id: string;
  chapterId: string;
  chapterLabel: string;
  bookSlug: string;
  bookTitle: string;
  frontText: string;
  backText: string;
  hint: string;
}