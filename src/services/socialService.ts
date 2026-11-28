import { supabase } from '../lib/supabase';

export interface LeaderboardEntry {
  display_name: string;
  avatar_color: string;
  best_score: number;
  total_questions: number;
  attempts_count: number;
  last_studied_at: string;
  percent: number;
  initial: string;
}

export async function getChapterLeaderboard(chapterId: string): Promise<LeaderboardEntry[]> {
  if (!chapterId) return [];

  const { data, error } = await supabase.rpc('get_chapter_leaderboard', {
    p_chapter_id: chapterId,
  });

  if (error || !Array.isArray(data)) return [];

  return data.map((row) => {
    const name = String(row.display_name || 'Bạn học');
    const total = Number(row.total_questions || 0);
    const best = Number(row.best_score || 0);
    return {
      display_name: name,
      avatar_color: String(row.avatar_color || '#3B66A8'),
      best_score: best,
      total_questions: total,
      attempts_count: Number(row.attempts_count || 0),
      last_studied_at: String(row.last_studied_at || ''),
      percent: total > 0 ? Math.round((best / total) * 100) : 0,
      initial: name.trim().charAt(0).toUpperCase() || 'B',
    };
  });
}

export interface BookLeaderboardEntry {
  display_name: string;
  avatar_color: string;
  total_best_score: number;
  total_questions: number;
  chapters_completed: number;
  total_attempts: number;
  last_studied_at: string;
  percent: number;
  initial: string;
}

export async function getBookLeaderboard(chapterIds: string[]): Promise<BookLeaderboardEntry[]> {
  if (chapterIds.length === 0) return [];

  const results = await Promise.all(chapterIds.map((id) => getChapterLeaderboard(id)));
  const map = new Map<string, BookLeaderboardEntry>();

  for (const entries of results) {
    for (const e of entries) {
      const key = `${e.display_name}::${e.avatar_color}`;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          display_name: e.display_name,
          avatar_color: e.avatar_color,
          total_best_score: e.best_score,
          total_questions: e.total_questions,
          chapters_completed: 1,
          total_attempts: e.attempts_count,
          last_studied_at: e.last_studied_at,
          percent: 0,
          initial: e.initial,
        });
      } else {
        existing.total_best_score += e.best_score;
        existing.total_questions += e.total_questions;
        existing.chapters_completed += 1;
        existing.total_attempts += e.attempts_count;
        if (e.last_studied_at && (!existing.last_studied_at || e.last_studied_at > existing.last_studied_at)) {
          existing.last_studied_at = e.last_studied_at;
        }
      }
    }
  }

  return Array.from(map.values())
    .map((item) => ({
      ...item,
      percent: item.total_questions > 0 ? Math.round((item.total_best_score / item.total_questions) * 100) : 0,
    }))
    .sort((a, b) => {
      if (b.total_best_score !== a.total_best_score) return b.total_best_score - a.total_best_score;
      if (b.chapters_completed !== a.chapters_completed) return b.chapters_completed - a.chapters_completed;
      return b.percent - a.percent;
    });
}

export function formatRelativeStudyDate(isoDate: string): string {
  if (!isoDate) return 'Gần đây';
  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) return 'Gần đây';

  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  const diffDays = Math.round((startToday - startTarget) / 86400000);

  if (diffDays <= 0) return 'Hôm nay';
  if (diffDays === 1) return 'Hôm qua';
  return `${diffDays} ngày trước`;
}
