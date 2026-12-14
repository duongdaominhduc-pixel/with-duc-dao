import { supabase } from '../lib/supabase';
import { UEL_COURSES, type UelCourse, type UelMaterial } from '../lib/uElCourses';

/**
 * Nguồn dữ liệu cho kệ "Học phần UEL": bảng Supabase `uel_courses`, với
 * fallback tĩnh `UEL_COURSES` (các học phần thật đang chờ import giáo trình)
 * khi bảng chưa có / query lỗi / chưa có bản ghi. Bản ghi DB thắng theo
 * `slug`; học phần tĩnh chưa có trên DB vẫn hiển thị trên kệ.
 * Khi bảng được tạo + có dữ liệu, mapping dưới đây sẽ nạp đúng các cột
 * (chấp nhận cả snake_case lẫn camelCase để linh hoạt khi seed).
 */

interface RawUelCourse {
  slug?: unknown;
  title?: unknown;
  credits?: unknown;
  desc?: unknown;
  description?: unknown;
  spineBg?: unknown;
  spine_bg?: unknown;
  coverWash?: unknown;
  cover_wash?: unknown;
  materialSummary?: unknown;
  material_summary?: unknown;
  progressPct?: unknown;
  progress_pct?: unknown;
  completed?: unknown;
  is_completed?: unknown;
  is_active?: unknown;
  active?: unknown;
  materials?: unknown;
  order_index?: unknown;
  track_type?: unknown;
  category?: unknown;
  bookSlug?: unknown;
  book_slug?: unknown;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function asMaterials(value: unknown): UelMaterial[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((m): m is Record<string, unknown> => typeof m === 'object' && m !== null)
    .map((m) => ({
      title: asString(m.title),
      kind: asString(m.kind, 'Tài liệu'),
      progress: Math.max(0, Math.min(100, asNumber(m.progress, 0))),
    }))
    .filter((m) => m.title.trim().length > 0);
}

function mapRow(row: RawUelCourse): UelCourse | null {
  const slug = asString(row.slug).trim();
  const title = asString(row.title).trim();
  if (!slug || !title) return null;

  const materials = asMaterials(row.materials);
  const progressPct = Math.max(0, Math.min(100, asNumber(row.progressPct ?? row.progress_pct, 0)));
  const completed = Boolean(row.completed ?? row.is_completed ?? progressPct >= 100);

  const bookSlug = asString(row.bookSlug ?? row.book_slug).trim();

  return {
    slug,
    title,
    ...(bookSlug ? { bookSlug } : {}),
    credits: asNumber(row.credits, 0),
    desc: asString(row.desc ?? row.description),
    spineBg: asString(row.spineBg ?? row.spine_bg, 'bg-uel-navy'),
    coverWash: asString(row.coverWash ?? row.cover_wash, 'bg-uel-tint'),
    materialSummary: asString(
      row.materialSummary ?? row.material_summary,
      materials.length ? `${materials.filter((m) => m.progress >= 100).length}/${materials.length} tài liệu` : '',
    ),
    progressPct,
    completed,
    materials,
  };
}

function withStaticFallback(courses: UelCourse[]): UelCourse[] {
  if (!courses.length) return [...UEL_COURSES];
  const staticBySlug = new Map(UEL_COURSES.map((c) => [c.slug, c]));
  // DB rows win by slug for display/progress, but a sparse DB row must not
  // strip the book link/materials that the static catalog book provides.
  const merged = courses.map((course) => {
    const fallback = staticBySlug.get(course.slug);
    if (!fallback) return course;
    return {
      ...course,
      ...((course.bookSlug ?? fallback.bookSlug)
        ? { bookSlug: course.bookSlug ?? fallback.bookSlug }
        : {}),
      desc: course.desc || fallback.desc,
      materialSummary: course.materialSummary || fallback.materialSummary,
      materials: course.materials.length ? course.materials : fallback.materials,
    };
  });
  const dbSlugs = new Set(courses.map((c) => c.slug));
  return [...merged, ...UEL_COURSES.filter((c) => !dbSlugs.has(c.slug))];
}

let uelPromise: Promise<UelCourse[]> | null = null;

/** Tải học phần UEL từ Supabase; lỗi / chưa có bản ghi → fallback UEL_COURSES tĩnh. */
export function getUelCourses(): Promise<UelCourse[]> {
  if (!uelPromise) {
    uelPromise = (async (): Promise<UelCourse[]> => {
      try {
        const { data, error } = await supabase
          .from('uel_courses')
          .select('*')
          .order('order_index', { ascending: true });
        if (error) {
          console.warn('[uelService] Supabase uel_courses unavailable; falling back to static UEL courses.', error);
          return withStaticFallback([]);
        }
        return withStaticFallback(
          ((data ?? []) as RawUelCourse[])
            .filter((row) => row.is_active !== false && row.active !== false)
            // UEL rows are "track_type/category: uel". Rows stamped with another
            // track (domain/language) are not UEL courses and are excluded.
            .filter((row) => {
              const track = asString(row.track_type ?? row.category).trim().toLowerCase();
              return !track || track === 'uel';
            })
            .map(mapRow)
            .filter((c): c is UelCourse => c !== null),
        );
      } catch (error) {
        console.warn('[uelService] Failed to load UEL courses; falling back to static UEL courses.', error);
        return withStaticFallback([]);
      }
    })().catch(() => [...UEL_COURSES]);
  }
  return uelPromise;
}

/** Cho phép tải lại (ví dụ sau khi contribute được duyệt) nếu cần. */
export function refreshUelCourses(): Promise<UelCourse[]> {
  uelPromise = null;
  return getUelCourses();
}

export { UEL_COURSES };
