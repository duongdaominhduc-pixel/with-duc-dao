import { ref } from 'vue';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { DEFAULT_SKIN_ID, isValidSkinId, type SkinId } from '../lib/skinCatalog';
import { setSkinId } from '../stores/skinStore';

export const profileState = ref<UserProfile | null>(null);

export interface InviteCheckResult {
  valid: boolean;
  friendGroup?: string;
  message?: string;
}

export interface AuthActionResult {
  ok: boolean;
  session?: Session | null;
  needsEmailConfirm?: boolean;
  message?: string;
}

export interface UserProfile {
  id: string;
  display_name: string;
  friend_group: string;
  avatar_color: string;
  bio: string;
  equipped_skin_id: SkinId;
}

export interface StudyStats {
  chapters_completed: number;
  total_attempts: number;
  total_best_score: number;
  total_questions_scored: number;
  total_mastered_flashcards: number;
}

/** Verify 4-digit invite code via SECURITY DEFINER RPC (VAL-D06, RULE-02). */
export async function verifyInviteCode(rawCode: string): Promise<InviteCheckResult> {
  const code = rawCode.trim();
  if (!/^\d{4}$/.test(code)) {
    return { valid: false, message: 'Mã mời phải gồm đúng 4 chữ số.' };
  }

  try {
    const { data, error } = await supabase.rpc('verify_invite_code', { p_code: code });
    if (error || !Array.isArray(data) || data.length === 0 || !data[0]?.valid) {
      return { valid: false, message: 'Mã mời 4 số không hợp lệ hoặc đã khóa.' };
    }
    return { valid: true, friendGroup: data[0].category_label };
  } catch {
    return { valid: false, message: 'Không thể kết nối máy chủ kiểm tra mã.' };
  }
}

export async function signIn(email: string, password: string): Promise<AuthActionResult> {
  if (!email.trim() || !password) {
    return { ok: false, message: 'Vui lòng nhập đầy đủ Email và Mật khẩu.' };
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      const message = error.message.toLowerCase();
      if (message.includes('email not confirmed')) {
        return { ok: false, message: 'Vui lòng xác nhận email trước khi đăng nhập.' };
      }
      if (message.includes('fetch') || message.includes('network') || message.includes('api key')) {
        return { ok: false, message: 'Không thể kết nối máy chủ đăng nhập. Vui lòng thử lại sau.' };
      }
      return { ok: false, message: 'Email hoặc mật khẩu chưa chính xác.' };
    }
    if (!data.session) {
      return { ok: false, message: 'Đăng nhập chưa tạo được phiên làm việc. Vui lòng thử lại.' };
    }
    return { ok: true, session: data.session };
  } catch {
    return { ok: false, message: 'Lỗi kết nối khi đăng nhập.' };
  }
}

function mapSignUpError(msg: string): string {
  const lower = msg.toLowerCase();
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Hệ thống gửi email xác nhận đang tạm đạt giới hạn. Vui lòng thử lại sau ít phút.';
  }
  if (lower.includes('already registered') || lower.includes('already exists')) {
    return 'Email này đã được đăng ký trước đó.';
  }
  if (lower.includes('password')) {
    return 'Mật khẩu cần tối thiểu 6 ký tự.';
  }
  return msg || 'Không thể tạo tài khoản lúc này.';
}

export async function signUp(
  email: string,
  password: string,
  displayName: string,
  friendGroup: string
): Promise<AuthActionResult> {
  const trimmedName = displayName.trim();
  if (trimmedName.length < 2 || trimmedName.length > 40) {
    return { ok: false, message: 'Tên hiển thị phải từ 2 đến 40 ký tự.' };
  }
  if (!friendGroup) {
    return { ok: false, message: 'Vui lòng xác thực mã mời 4 số trước.' };
  }

  try {
    const emailRedirectTo = `${window.location.origin}${window.location.pathname}`;
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo,
        data: {
          display_name: trimmedName,
          friend_group: friendGroup,
        },
      },
    });
    if (error) {
      return { ok: false, message: mapSignUpError(error.message) };
    }
    // When Confirm email is enabled, Supabase returns a user with empty identities[] instead of an error for existing emails
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return {
        ok: false,
        message: 'Email này đã được đăng ký trước đó. Vui lòng chuyển sang tab Đăng nhập.',
      };
    }
    return {
      ok: true,
      session: data.session,
      needsEmailConfirm: !data.session,
    };
  } catch {
    return { ok: false, message: 'Lỗi kết nối khi tạo tài khoản.' };
  }
}

export async function getSession(): Promise<Session | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return data.session;
  } catch {
    // A temporary network failure must not abort router navigation.
    return null;
  }
}

export async function getMyProfile(userId: string): Promise<UserProfile | null> {
  const { data } = await supabase
    .from('profiles')
    .select('id, display_name, friend_group, avatar_color, bio, equipped_skin_id')
    .eq('id', userId)
    .maybeSingle();

  if (!data) return null;
  const skinId = isValidSkinId(data.equipped_skin_id) ? data.equipped_skin_id : DEFAULT_SKIN_ID;
  setSkinId(skinId);

  const result: UserProfile = {
    id: data.id,
    display_name: data.display_name,
    friend_group: data.friend_group,
    avatar_color: data.avatar_color,
    bio: data.bio || '',
    equipped_skin_id: skinId,
  };
  profileState.value = result;
  return result;
}

export async function updateMyProfile(payload: {
  display_name: string;
  bio: string;
  avatar_color: string;
  equipped_skin_id: SkinId;
}): Promise<{ ok: boolean; profile?: UserProfile; message?: string }> {
  const trimmedName = payload.display_name.trim();
  const trimmedBio = payload.bio.trim();
  if (trimmedName.length < 2 || trimmedName.length > 40) {
    return { ok: false, message: 'Tên hiển thị phải từ 2 đến 40 ký tự.' };
  }
  if (trimmedBio.length > 160) {
    return { ok: false, message: 'Giới thiệu tối đa 160 ký tự.' };
  }
  if (!/^#[0-9A-Fa-f]{6}$/.test(payload.avatar_color)) {
    return { ok: false, message: 'Mã màu không hợp lệ.' };
  }
  if (!isValidSkinId(payload.equipped_skin_id)) {
    return { ok: false, message: 'Skin không hợp lệ.' };
  }

  const { data, error } = await supabase.rpc('update_my_profile', {
    p_display_name: trimmedName,
    p_bio: trimmedBio,
    p_avatar_color: payload.avatar_color,
    p_equipped_skin_id: payload.equipped_skin_id,
  });

  if (error) {
    return { ok: false, message: error.message || 'Không thể cập nhật hồ sơ.' };
  }

  const row = Array.isArray(data) ? data[0] : data;
  const skinId = isValidSkinId(row?.equipped_skin_id) ? row.equipped_skin_id : payload.equipped_skin_id;
  setSkinId(skinId);

  const updated: UserProfile = {
    id: row?.id || '',
    display_name: row?.display_name || trimmedName,
    friend_group: row?.friend_group || 'Bạn bè',
    avatar_color: row?.avatar_color || payload.avatar_color,
    bio: row?.bio ?? trimmedBio,
    equipped_skin_id: skinId,
  };
  profileState.value = updated;
  return {
    ok: true,
    profile: updated,
  };
}

export async function getMyStudyStats(): Promise<StudyStats> {
  const { data, error } = await supabase.rpc('get_my_study_stats');
  if (error) {
    return {
      chapters_completed: 0,
      total_attempts: 0,
      total_best_score: 0,
      total_questions_scored: 0,
      total_mastered_flashcards: 0,
    };
  }
  const row = Array.isArray(data) ? data[0] : data;
  return {
    chapters_completed: Number(row?.chapters_completed || 0),
    total_attempts: Number(row?.total_attempts || 0),
    total_best_score: Number(row?.total_best_score || 0),
    total_questions_scored: Number(row?.total_questions_scored || 0),
    total_mastered_flashcards: Number(row?.total_mastered_flashcards || 0),
  };
}

export async function signOut(): Promise<void> {
  profileState.value = null;
  await supabase.auth.signOut();
}
