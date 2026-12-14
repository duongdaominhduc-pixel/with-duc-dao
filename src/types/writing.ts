export type WritingTaskType = 'task_1' | 'task_2';

export type WritingOutlinePart = 'Introduction' | 'Body 1' | 'Body 2 & Conclusion';

export interface WritingOutlineItem {
  part: WritingOutlinePart;
  label: string;
  hint: string;
}

export interface WritingKeyTerm {
  term: string;
  meaning: string;
}

export interface WritingRubricFocus {
  task_response: string;
  coherence_cohesion: string;
  lexical_resource: string;
  grammatical_range_accuracy: string;
}

export interface WritingBand85Sample {
  text: string;
  word_count: number;
  examiner_notes: string;
}

/**
 * Writing Lab module for a chapter (IELTS-style Writing Task 1 / Task 2).
 * Optional — chapters that omit `writing` continue working seamlessly.
 */
export interface ChapterWritingData {
  id: string;
  task_type: WritingTaskType;
  selection_rationale: string;
  title: string;
  prompt_text: string;
  word_limit: { min: number; max: number };
  estimated_minutes: number;
  outline: WritingOutlineItem[];
  key_terms: WritingKeyTerm[];
  rubric_focus: WritingRubricFocus;
  band_85_sample: WritingBand85Sample;
}
