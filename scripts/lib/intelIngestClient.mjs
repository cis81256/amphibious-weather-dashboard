/**
 * 受保護情報快照通道客戶端（供 GitHub Actions 每日排程使用）
 *
 * 透過 Project S1 Supabase Edge Function `ingest-intel-snapshot` 上傳／讀取受 RLS 保護之情資快照
 * （latest / osint_snapshot / intel_cards / mnd_ledger），
 * 確保所有非氣象之戰情、海岸登陸評估與軍事新聞絕不寫入公開 Git 儲存庫或 GitHub Pages 靜態目錄。
 */

const DEFAULT_INGEST_URL = 'https://ntjauxdwdcfyxehhppcn.supabase.co/functions/v1/ingest-intel-snapshot';

export function isIntelIngestConfigured() {
  return Boolean((process.env.INTEL_INGEST_TOKEN || '').trim());
}

export async function uploadProtectedSnapshot(key, payload) {
  const token = (process.env.INTEL_INGEST_TOKEN || '').trim();
  if (!token) {
    console.warn(`[intel-ingest] 未設定 INTEL_INGEST_TOKEN，略過上傳 ${key} 至受保護資料庫`);
    return { skipped: true };
  }
  const url = (process.env.INTEL_INGEST_URL || DEFAULT_INGEST_URL).trim();

  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ key, payload }),
        signal: AbortSignal.timeout(30000)
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status}: ${body.slice(0, 200)}`);
      }
      const data = await res.json();
      console.log(`[intel-ingest] 已上傳受保護快照: ${key}`);
      return { skipped: false, ...data };
    } catch (err) {
      lastErr = err;
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, attempt * 1500));
      }
    }
  }
  throw new Error(`[intel-ingest] 上傳 ${key} 失敗: ${lastErr instanceof Error ? lastErr.message : String(lastErr)}`);
}

export async function downloadProtectedSnapshot(key) {
  const token = (process.env.INTEL_INGEST_TOKEN || '').trim();
  if (!token) return null;
  const baseUrl = (process.env.INTEL_INGEST_URL || DEFAULT_INGEST_URL).trim();
  const url = `${baseUrl}?key=${encodeURIComponent(key)}`;

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`
      },
      signal: AbortSignal.timeout(20000)
    });
    if (!res.ok) return null;
    const row = await res.json();
    return row?.payload ?? null;
  } catch (err) {
    console.warn(`[intel-ingest] 下載 ${key} 備援失敗:`, err instanceof Error ? err.message : String(err));
    return null;
  }
}
