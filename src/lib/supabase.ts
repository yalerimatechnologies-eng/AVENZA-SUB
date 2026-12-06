import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://lwwetqxpznxqawcyxjep.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_BY2ZpZVDOmQB8nZgEjaTpw_DuJAFA9X';

export const SUPABASE_URL = supabaseUrl;
export const SUPABASE_PUBLISHABLE_KEY = supabaseAnonKey;
export const SUPER_ADMIN_EMAIL = 'super@avenzsubng.com';
export const BUSINESS_CONTACT_EMAIL = 'companinyalerima@gmail.com';
export const PROJECT_UUID_REF = '2f52b9c4-ddee-45b0-a72b-585a5da46730';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'avenza_auth_session',
    experimental: { passkey: true },
  },
});

export function isAuthorizedSuperAdmin(user: { email?: string; app_metadata?: Record<string, unknown>; user_metadata?: Record<string, unknown> } | null): boolean {
  if (!user) return false;
  const emailMatch = user.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
  const roleMatch = user.app_metadata?.role === 'super_admin';
  return Boolean(emailMatch || roleMatch);
}
