import type { DailySnapshot } from '../types';
import { fetchProtectedSnapshot } from '../auth/protectedData';

/**
 * 載入最新每日海岸登陸評估資料：
 * 僅由已通過 Project S1 驗證且 `user_profiles.is_active = true` 之登入憑證，
 * 向 Supabase 受 RLS 保護之 `public.intel_snapshots`（key = 'latest'）讀取，
 * 絕不讀取公開靜態 JSON 或匿名資料庫端點。
 */
export async function loadLatestAssessment(): Promise<DailySnapshot> {
  return fetchProtectedSnapshot<DailySnapshot>('latest');
}
