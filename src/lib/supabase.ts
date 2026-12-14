import { createClient } from '@supabase/supabase-js';

const supabaseUrl = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
// Supabase renamed the browser-safe `anon` key to `publishable`. Support both
// names so the production build cannot accidentally initialize an empty client.
const supabaseAnonKey = String(
  import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || ''
).trim();

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('[WithĐứcĐào] Thiếu VITE_SUPABASE_URL hoặc key trình duyệt Supabase trong biến môi trường');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
