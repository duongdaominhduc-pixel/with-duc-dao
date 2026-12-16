export interface UelMaterial {
  title: string;
  kind: string;
  progress: number;
}

export interface UelCourse {
  slug: string;
  /** Full Vietnamese course title — rendered verbatim on the stitched Bookplate. */
  title: string;
  /** Optional link to a synced catalog book (track_type/category "uel"); enables /book/:slug chapters. */
  bookSlug?: string;
  credits: number;
  desc: string;
  spineBg: string;
  coverWash: string;
  materialSummary: string;
  progressPct: number;
  completed: boolean;
  materials: UelMaterial[];
}

/**
 * Học phần UEL — nguồn dữ liệu chính là Supabase (`uel_courses`), xem
 * `src/services/uelService.ts`: bản ghi DB thắng theo `slug`, còn mảng tĩnh
 * này là fallback khi chưa có bản ghi DB cho học phần đó.
 */
export const UEL_COURSES: UelCourse[] = [
  {
    slug: 'tri-tue-doanh-nghiep-va-he-ho-tro-ra-quyet-dinh',
    title: 'Trí tuệ doanh nghiệp và hệ hỗ trợ ra quyết định',
    bookSlug: 'business-intelligence-analytics-and-data-science-4e',
    credits: 0,
    desc: 'Giáo trình Business Intelligence, Analytics, and Data Science (4th Edition): tổng quan BI, phân tích mô tả/dự báo/đề xuất, kho dữ liệu, trực quan hóa, Big Data và các xu hướng tương lai.',
    spineBg: 'bg-uel-navy',
    coverWash: 'bg-uel-tint',
    materialSummary: '8 chương · Quiz · Flashcard',
    progressPct: 0,
    completed: false,
    materials: [
      {
        title: 'Business Intelligence, Analytics, and Data Science (4th Edition) — 8 chương',
        kind: 'Giáo trình',
        progress: 0,
      },
    ],
  },
  {
    slug: 'he-thong-thong-tin-ke-toan',
    // Full Vietnamese course title — rendered verbatim on the stitched Bookplate.
    title: 'Hệ thống thông tin kế toán',
    // Catalog book (track_type/category "uel") with the imported AIS 15e
    // textbook — deep-link to /book/:slug for its chapters.
    bookSlug: 'he-thong-thong-tin-ke-toan',
    credits: 0,
    desc: 'Giáo trình Accounting Information Systems (15th Edition): 24 chương AIS, ERP, cơ sở dữ liệu/REA và các chu trình nghiệp vụ, kèm Quiz, Flashcard, Reading Lab và Writing Lab.',
    spineBg: 'bg-uel-navy',
    coverWash: 'bg-uel-tint',
    materialSummary: '24 chương · 576 quiz · 786 flashcard',
    progressPct: 0,
    completed: false,
    materials: [
      {
        title: 'Accounting Information Systems (15th Edition) — 24 chương',
        kind: 'Giáo trình',
        progress: 0,
      },
    ],
  },
];

/** Ghim mặc định — trống cho tới khi có học phần UEL thật được ghim. */
export const UEL_DEFAULT_PINNED: string[] = [];
