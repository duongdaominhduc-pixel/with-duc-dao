import type {
  ChapterReadingData,
  ReadingEvidence,
  ReadingSection,
} from '../types/reading';

export type ReadingAnswerMap = Record<string, string | string[]>;

export interface EvaluatedReadingQuestion {
  id: string;
  order_index: number;
  isCorrect: boolean;
  userAnswer: string | string[];
  correctDisplay: string;
  evidence: ReadingEvidence;
  explanation: string;
}

export interface ReadingEvaluationResult {
  score: number;
  totalQuestions: number;
  byId: Record<string, EvaluatedReadingQuestion>;
}

export function normalizeAnswer(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[.,;:!?'"`]+$/g, '')
    .replace(/\s+/g, ' ');
}

export function countWords(raw: string): number {
  const cleaned = raw.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function countReadingQuestions(reading: ChapterReadingData): number {
  return reading.sections.reduce((sum, section) => {
    if (section.engine === 'choice' || section.engine === 'matching') {
      return sum + section.items.length;
    }
    return sum + section.gaps.length;
  }, 0);
}

export function evaluateReadingAttempt(
  sections: ReadingSection[],
  answers: ReadingAnswerMap
): ReadingEvaluationResult {
  const byId: Record<string, EvaluatedReadingQuestion> = {};
  let score = 0;
  let totalQuestions = 0;

  for (const section of sections) {
    if (section.engine === 'choice') {
      for (const item of section.items) {
        totalQuestions += 1;
        const answer = answers[item.id];
        const selected = Array.isArray(answer) ? answer : answer ? [answer] : [];
        const expected = new Set(item.correct_option_ids);
        const actual = new Set(selected);
        const isCorrect =
          actual.size === expected.size && [...expected].every((id) => actual.has(id));
        if (isCorrect) score += 1;

        byId[item.id] = {
          id: item.id,
          order_index: item.order_index,
          isCorrect,
          userAnswer: selected,
          correctDisplay: item.options
            .filter((option) => expected.has(option.id))
            .map((option) => option.text)
            .join(', '),
          evidence: item.evidence,
          explanation: item.explanation,
        };
      }
    } else if (section.engine === 'matching') {
      const optionMap = new Map(section.shared_options.map((option) => [option.id, option.text]));
      for (const item of section.items) {
        totalQuestions += 1;
        const answer = answers[item.id];
        const selected = typeof answer === 'string' ? answer : '';
        const isCorrect = selected === item.correct_option_id;
        if (isCorrect) score += 1;

        byId[item.id] = {
          id: item.id,
          order_index: item.order_index,
          isCorrect,
          userAnswer: selected,
          correctDisplay: optionMap.get(item.correct_option_id) || item.correct_option_id,
          evidence: item.evidence,
          explanation: item.explanation,
        };
      }
    } else {
      for (const gap of section.gaps) {
        totalQuestions += 1;
        const answer = answers[gap.id];
        const selected = typeof answer === 'string' ? answer : '';
        const normalizedAnswer = normalizeAnswer(selected);
        const withinLimit = !section.max_words || countWords(selected) <= section.max_words;
        const isCorrect =
          Boolean(normalizedAnswer) &&
          withinLimit &&
          gap.accepted_answers.some((accepted) => normalizeAnswer(accepted) === normalizedAnswer);
        if (isCorrect) score += 1;

        byId[gap.id] = {
          id: gap.id,
          order_index: gap.order_index,
          isCorrect,
          userAnswer: selected,
          correctDisplay: gap.accepted_answers[0] || '',
          evidence: gap.evidence,
          explanation: gap.explanation,
        };
      }
    }
  }

  return { score, totalQuestions, byId };
}
