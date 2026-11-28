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
