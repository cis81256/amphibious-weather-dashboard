import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * 專供共用 Project S1（unit-readiness-panel）帳號密碼驗證之 Supabase 客戶端。
 * 與本系統既有海岸評估資料用 Supabase（VITE_SUPABASE_URL）完全分離，確保兩套資料互不干擾，
 * 且與 Project S1 共用同一份 auth.users 與 public.user_profiles 帳號管理後台。
 */
const s1AuthUrl = (import.meta.env.VITE_S1_AUTH_SUPABASE_URL as string | undefined)?.trim() ?? '';
const s1AuthKey = (import.meta.env.VITE_S1_AUTH_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const isS1AuthConfigured = Boolean(s1AuthUrl && s1AuthKey);

export const s1AuthSupabase: SupabaseClient | null = isS1AuthConfigured
  ? createClient(s1AuthUrl, s1AuthKey, {
      auth: {
        storageKey: 'project_s1_shared_auth_v1',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : null;
