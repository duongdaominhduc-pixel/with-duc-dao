export type SkinId = 'dai-hoc' | 'doan-vien' | 'cap-3' | 'quan-su' | 'va-meo';
export type SkinPose = 'walk' | 'hi' | 'study' | 'peek' | 'card';

export interface SkinDefinition {
  id: SkinId;
  name: string;
  tagline: string;
  badgeColor: string;
  accentBg: string;
  poses: Record<SkinPose, string>;
}

export const DEFAULT_SKIN_ID: SkinId = 'dai-hoc';

export const SKIN_CATALOG: SkinDefinition[] = [
  {
    id: 'dai-hoc',
    name: 'Đức Đào đại học không học đại',
    tagline: 'Áo sơ mi sọc xanh, thẻ sinh viên & kính đen chuẩn bài',
    badgeColor: '#3B66A8',
    accentBg: '#EEF3F8',
    poses: {
      walk: './assets/skins/dai-hoc/chibi-walk.webp',
      hi: './assets/skins/dai-hoc/chibi-hi.webp',
      study: './assets/skins/dai-hoc/chibi-study.webp',
      peek: './assets/skins/dai-hoc/chibi-peek.webp',
      card: './assets/skins/dai-hoc/chibi-hi.webp',
    },
  },
  {
    id: 'doan-vien',
    name: 'Đoàn viên Đức Đào',
    tagline: 'Áo xanh Thanh niên Việt Nam, huy hiệu sao vàng năng động',
    badgeColor: '#1D4ED8',
    accentBg: '#DBEAFE',
    poses: {
      walk: './assets/skins/doan-vien/chibi-walk.webp',
      hi: './assets/skins/doan-vien/chibi-hi.webp',
      study: './assets/skins/doan-vien/chibi-study.webp',
      peek: './assets/skins/doan-vien/chibi-peek.webp',
      card: './assets/skins/doan-vien/chibi-card.webp',
    },
  },
  {
    id: 'cap-3',
    name: 'Đức Đào cấp 3',
    tagline: 'Sơ mi trắng, cà vạt xanh than thanh xuân vườn trường',
    badgeColor: '#0E7490',
    accentBg: '#E0F2FE',
    poses: {
      walk: './assets/skins/cap-3/chibi-walk.webp',
      hi: './assets/skins/cap-3/chibi-hi.webp',
      study: './assets/skins/cap-3/chibi-study.webp',
      peek: './assets/skins/cap-3/chibi-peek.webp',
      card: './assets/skins/cap-3/chibi-card.webp',
    },
  },
  {
    id: 'quan-su',
    name: 'Đồng chí Đức Đào',
    tagline: 'Quân phục xanh rêu, mũ tai bèo đi học kỳ quân sự',
    badgeColor: '#4B745D',
    accentBg: '#DCFCE7',
    poses: {
      walk: './assets/skins/quan-su/chibi-walk.webp',
      hi: './assets/skins/quan-su/chibi-hi.webp',
      study: './assets/skins/quan-su/chibi-study.webp',
      peek: './assets/skins/quan-su/chibi-peek.webp',
      card: './assets/skins/quan-su/chibi-card.webp',
    },
  },
  {
    id: 'va-meo',
    name: 'Đức Đào và Mèo',
    tagline: 'Áo cổ tàu xanh than cùng bé mèo mướp mũm mĩm đáng yêu',
    badgeColor: '#B45309',
    accentBg: '#FEF3C7',
    poses: {
      walk: './assets/skins/va-meo/chibi-walk.webp',
      hi: './assets/skins/va-meo/chibi-hi.webp',
      study: './assets/skins/va-meo/chibi-study.webp',
      peek: './assets/skins/va-meo/chibi-peek.webp',
      card: './assets/skins/va-meo/chibi-card.webp',
    },
  },
];

export function isValidSkinId(value: string | null | undefined): value is SkinId {
  return SKIN_CATALOG.some((s) => s.id === value);
}

export function resolveSkinById(id: string | null | undefined): SkinDefinition {
  const found = SKIN_CATALOG.find((s) => s.id === id);
  return found || SKIN_CATALOG[0];
}
