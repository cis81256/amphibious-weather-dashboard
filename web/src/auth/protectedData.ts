import { isS1AuthConfigured, s1AuthSupabase } from './s1Supabase';

export type ProtectedSnapshotKey = 'latest' | 'osint_snapshot' | 'intel_cards';

/**
 * 透過 Project S1 已登入 JWT 向 Supabase `public.intel_snapshots` 讀取受 RLS 保護之情資快照。
 * Postgres 端強制驗證 `auth.uid()` 且 `user_profiles.is_active = true`，未授權請求一律無法取得資料。
 */
export async function fetchProtectedSnapshot<T>(key: ProtectedSnapshotKey): Promise<T> {
  if (!isS1AuthConfigured || !s1AuthSupabase) {
    throw new Error('尚未設定 Project S1 安全資料通道');
  }
  const { data, error } = await s1AuthSupabase
    .from('intel_snapshots')
    .select('payload')
    .eq('key', key)
    .maybeSingle();

  if (error) {
    throw new Error(`受保護資料讀取失敗（${error.code || 'RLS'}）：${error.message}`);
  }
  if (!data || data.payload === undefined || data.payload === null) {
    throw new Error('尚未授權存取此情資資料，或後端尚未完成首次同步');
  }
  return data.payload as T;
}

/**
 * 外部連結協定白名單驗證：僅允許 http:// 與 https://，阻絕 javascript: / data: 等惡意協定注入。
 */
export function safeExternalUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
