export type ReadingQuestionType =
  | 'multiple_choice'
  | 'multiple_choice_multi'
  | 'tfng'
  | 'ynng'
  | 'matching_headings'
  | 'matching_information'
  | 'matching_features'
  | 'matching_sentence_endings'
  | 'sentence_completion'
  | 'summary_completion'
  | 'note_completion'
  | 'short_answer'
  | 'table_completion'
  | 'flow_chart_completion'
  | 'diagram_label_completion';

export interface ReadingParagraph {
  label: string;
  text: string;
}

export interface ReadingEvidence {
  paragraph: string;
  quote: string;
}

export interface ReadingGapItem {
  id: string;
  gap_key: string;
  order_index: number;
  accepted_answers: string[];
  evidence: ReadingEvidence;
  explanation: string;
}

export interface ReadingChoiceItem {
  id: string;
  order_index: number;
  prompt: string;
  options: Array<{ id: string; text: string }>;
  correct_option_ids: string[];
  evidence: ReadingEvidence;
  explanation: string;
}

export interface ReadingMatchingItem {
  id: string;
  order_index: number;
  prompt: string;
  correct_option_id: string;
  evidence: ReadingEvidence;
  explanation: string;
}

export type ReadingSection =
  | {
      id: string;
      engine: 'choice';
      question_type: 'multiple_choice' | 'multiple_choice_multi' | 'tfng' | 'ynng';
      instruction: string;
      items: ReadingChoiceItem[];
    }
  | {
      id: string;
      engine: 'matching';
      question_type:
        | 'matching_headings'
        | 'matching_information'
        | 'matching_features'
        | 'matching_sentence_endings';
      instruction: string;
      allow_reuse: boolean;
      shared_options: Array<{ id: string; text: string }>;
      items: ReadingMatchingItem[];
    }
  | {
      id: string;
      engine: 'text_gap';
      question_type: 'sentence_completion' | 'summary_completion' | 'note_completion' | 'short_answer';
      instruction: string;
      max_words: number;
      allow_numbers: boolean;
      word_bank?: Array<{ id: string; text: string }>;
      blocks: Array<{
        heading?: string;
        bullets?: string[];
        body?: string;
      }>;
      gaps: ReadingGapItem[];
    }
  | {
      id: string;
      engine: 'structured_gap';
      question_type: 'table_completion' | 'flow_chart_completion';
      instruction: string;
      max_words: number;
      allow_numbers: boolean;
      table?: {
        headers: string[];
        rows: string[][];
      };
      flow_steps?: Array<{
        step_title?: string;
        body: string;
      }>;
      gaps: ReadingGapItem[];
    }
  | {
      id: string;
      engine: 'diagram_label';
      question_type: 'diagram_label_completion';
      instruction: string;
      max_words: number;
      diagram_svg: string;
      word_bank?: Array<{ id: string; text: string }>;
      gaps: ReadingGapItem[];
    };

export interface ChapterReadingData {
  id: string;
  title: string;
  word_count: number;
  estimated_minutes: number;
  selected_types: ReadingQuestionType[];
  selection_rationale: string;
  paragraphs: ReadingParagraph[];
  sections: ReadingSection[];
}

export interface ReadingHighlight {
  id: string;
  paragraph: string;
  text: string;
  color: 'yellow' | 'green' | 'pink';
}
