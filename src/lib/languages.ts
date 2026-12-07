export interface LanguageItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  accent_color: string;
  order_index: number;
  flag: string;
  code: string;
  background: string;
  note: string;
  coverImage?: string;
}

export const LANGUAGES: LanguageItem[] = [
  {
    id: 'language-english',
    slug: 'english',
    title: 'Tiếng Anh',
    description: 'Mở rộng vốn từ và luyện tập tiếng Anh qua từng cuốn sách.',
    accent_color: '#3B66A8',
    order_index: 1,
    flag: '🇬🇧',
    code: 'EN',
    background: 'linear-gradient(135deg, #FFFFFF 0%, #EAF2FF 100%)',
    note: 'A little English, every day',
  },
  {
    id: 'language-german',
    slug: 'german',
    title: 'Tiếng Đức',
    description: 'Từng bước làm quen với ngữ pháp và từ vựng tiếng Đức.',
    accent_color: '#B45309',
    order_index: 2,
    flag: '🇩🇪',
    code: 'DE',
    background: 'linear-gradient(135deg, #FFFFFF 0%, #FFF2E5 100%)',
    note: 'Schritt für Schritt',
  },
  {
    id: 'language-japanese',
    slug: 'japanese',
    title: 'Tiếng Nhật',
    description: 'Cùng khám phá tiếng Nhật từ những trang sách đầu tiên.',
    accent_color: '#9F4562',
    order_index: 3,
    flag: '🇯🇵',
    code: 'JP',
    background: 'linear-gradient(135deg, #FFFFFF 0%, #FFF0F3 0%)',
    note: '一緒に学びましょう',
    coverImage: './assets/card tiếng nhật.png',
  },
];
