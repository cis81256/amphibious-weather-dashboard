import React, { useState, type FormEvent } from 'react';
import {
  Clock,
  CloudSun,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck
} from 'lucide-react';
import { useS1Auth } from './S1AuthContext';

interface S1AuthGateProps {
  children: React.ReactNode;
  /** fullPage = 覆蓋整個 index.html；inline = 內嵌在 cards.html 的受保護分頁內 */
  variant?: 'fullPage' | 'inline';
  /** 受保護區域的顯示名稱 */
  sectionTitle?: string;
  /** 是否顯示「免登入前往每日氣象圖卡」快捷連結 */
  showWeatherLink?: boolean;
}

export const S1AuthGate: React.FC<S1AuthGateProps> = ({
  children,
  variant = 'fullPage',
  sectionTitle = '北臺公開情報與登陸天候戰情系統',
  showWeatherLink = true
}) => {
  const {
    profile,
    isAuthenticated,
    isActiveUser,
    loading,
    isConfigured,
    signInWithPassword,
    signUpWithPassword,
    signOut,
    refreshProfile
  } = useS1Auth();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  if (isActiveUser) {
    return <>{children}</>;
  }

  const wrapCls =
    variant === 'fullPage'
      ? 'min-h-screen w-full bg-[#060b14] text-slate-100 flex items-center justify-center px-4 py-10'
      : 'w-full flex items-center justify-center py-8 px-2';

  if (loading) {
    return (
      <div className={wrapCls}>
        <div className="max-w-md w-full rounded-2xl bg-[#0A1628] border border-[#2A4B7C] p-8 text-center space-y-3">
          <div className="w-10 h-10 mx-auto rounded-full border-2 border-sky-400 border-t-transparent animate-spin" />
          <div className="text-sm font-bold text-sky-200">正在驗證 Project S1 帳號授權狀態...</div>
        </div>
      </div>
    );
  }

  if (!isConfigured) {
    return (
      <div className={wrapCls}>
        <div className="max-w-md w-full rounded-2xl bg-[#0A1628] border border-red-500/50 p-7 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-red-400 mx-auto" />
          <h2 className="text-lg font-black text-white">尚未設定 Project S1 共用驗證</h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            請確認建置環境已設定 <code className="font-mono text-amber-300">VITE_S1_AUTH_SUPABASE_URL</code> 與{' '}
            <code className="font-mono text-amber-300">VITE_S1_AUTH_SUPABASE_ANON_KEY</code>。
          </p>
          {showWeatherLink && (
            <a
              href="./cards.html"
              className="mt-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFC72C] text-[#0A1628] font-black text-xs"
            >
              <CloudSun className="w-4 h-4" />
              免登入前往：每日氣象戰情圖卡
            </a>
          )}
        </div>
      </div>
    );
  }

  // 已登入但 Project S1 後台尚未啟用（is_active = false）或讀取不到 profile
  if (isAuthenticated && !isActiveUser) {
    return (
      <div className={wrapCls}>
        <div className="max-w-md w-full rounded-2xl bg-[#0A1628] border border-[#2A4B7C] p-7 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-400">
            {profile ? <Clock className="w-7 h-7" /> : <ShieldAlert className="w-7 h-7" />}
          </div>
          <h2 className="text-lg font-black text-white">帳號尚未啟用存取權限</h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {profile
              ? `您好，${profile.display_name || profile.email}！您的 Project S1 帳號目前為「待審核／停用」狀態，請聯繫系統管理員於 Project S1 後台啟用帳號即可同步存取本系統。`
              : '無法讀取您的 Project S1 帳號權限資料，請重新整理或聯繫系統管理員確認。'}
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
            <button
              type="button"
              onClick={() => void refreshProfile()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              重新檢查權限
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              登出帳號
            </button>
          </div>
          {showWeatherLink && (
            <div className="pt-3 border-t border-slate-800">
              <a
                href="./cards.html"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FFC72C] hover:underline"
              >
                <CloudSun className="w-4 h-4" />
                免登入前往：每日氣象戰情圖卡（新竹湖口天氣）
              </a>
            </div>
          )}
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      if (mode === 'login') {
        await signInWithPassword(email, password);
      } else {
        const msg = await signUpWithPassword(email, password, displayName);
        setInfoMsg(msg);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '驗證失敗，請重試');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={wrapCls}>
      <div className="max-w-md w-full rounded-2xl bg-[#0A1628] border border-[#2A4B7C] p-6 sm:p-7 shadow-2xl space-y-5">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-400/35 text-[11px] font-bold text-sky-200">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
            與 Project S1 共用同一套帳號密碼管理
          </div>
          <h1 className="text-lg sm:text-xl font-black text-white">{sectionTitle}</h1>
          <p className="text-xs text-slate-400 leading-relaxed">
            除「每日氣象戰情圖卡」維持公開免登入外，其餘情資與戰情分析需使用 Project S1 已啟用帳號登入。
          </p>
        </div>

        {/* 登入／申請註冊切換 */}
        <div className="grid grid-cols-2 rounded-xl bg-[#081221] p-1 border border-[#2A4B7C] text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`py-2 rounded-lg transition cursor-pointer ${
              mode === 'login' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            帳號登入
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`py-2 rounded-lg transition cursor-pointer ${
              mode === 'signup' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            註冊新帳號
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-red-950/50 border border-red-500/50 px-3.5 py-2.5 text-xs text-red-200 font-medium">
            {errorMsg}
          </div>
        )}
        {infoMsg && (
          <div className="rounded-xl bg-emerald-950/50 border border-emerald-500/50 px-3.5 py-2.5 text-xs text-emerald-200 font-medium">
            {infoMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-300">姓名／級職顯示名稱</span>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="例如：王小明 上尉"
                className="w-full rounded-xl bg-[#081221] border border-[#2A4B7C] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </label>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-300">Project S1 電子郵件帳號</span>
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-xl bg-[#081221] border border-[#2A4B7C] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-300">密碼</span>
            <input
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? '至少 6 碼' : '請輸入密碼'}
              className="w-full rounded-xl bg-[#081221] border border-[#2A4B7C] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-black py-2.5 text-sm transition cursor-pointer"
          >
            {mode === 'login' ? <Lock className="w-4 h-4" /> : <KeyRound className="w-4 h-4" />}
            {submitting ? '驗證中...' : mode === 'login' ? '使用 Project S1 帳號登入' : '送出註冊申請'}
          </button>

          {mode === 'signup' && (
            <p className="text-[11px] text-slate-400 leading-relaxed">
              註冊後與 Project S1 共用同一組帳號，需由 Project S1 系統管理員於後台啟用後始可登入瀏覽。
            </p>
          )}
        </form>

        {showWeatherLink && (
          <div className="pt-4 border-t border-[#2A4B7C]/70 text-center">
            <a
              href="./cards.html"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FFC72C]/15 hover:bg-[#FFC72C] text-[#FFC72C] hover:text-[#0A1628] border border-[#FFC72C]/60 font-black text-xs transition"
            >
              <CloudSun className="w-4 h-4" />
              免登入直接使用：每日氣象戰情圖卡（新竹湖口天氣）
            </a>
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * 頂部導覽列用：顯示已登入之 Project S1 帳號與一鍵登出
 */
export const S1UserBadge: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { profile, isActiveUser, signOut } = useS1Auth();
  if (!isActiveUser || !profile) return null;

  return (
    <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#0d1729] border border-slate-700 px-2 py-1 text-[11px] text-slate-200 shrink-0">
      <UserCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
      {!compact && (
        <span className="max-w-[110px] truncate font-semibold">
          {profile.display_name || profile.email}
        </span>
      )}
      <button
        type="button"
        onClick={() => void signOut()}
        title="登出 Project S1 帳號"
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-red-500/25 hover:text-red-200 text-slate-300 font-bold cursor-pointer transition"
      >
        <LogOut className="w-3 h-3" />
        <span>登出</span>
      </button>
    </div>
  );
};
