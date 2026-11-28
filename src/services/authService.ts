import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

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
      return { ok: false, message: 'Email hoặc mật khẩu chưa chính xác.' };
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
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export async function getMyProfile(userId: string): Promise<UserProfile | null> {
  const { data } = await supabase
    .from('profiles')
    .select('id, display_name, friend_group, avatar_color')
    .eq('id', userId)
    .maybeSingle();
  return data;
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}
