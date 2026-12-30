import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isS1AuthConfigured, s1AuthSupabase } from './s1Supabase';

export interface S1UserProfile {
  id: string;
  email: string;
  display_name: string | null;
  title: string | null;
  role: string;
  is_active: boolean;
}

interface S1AuthContextValue {
  profile: S1UserProfile | null;
  isAuthenticated: boolean;
  isActiveUser: boolean;
  loading: boolean;
  isConfigured: boolean;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signUpWithPassword: (email: string, password: string, displayName: string) => Promise<string>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const S1AuthContext = createContext<S1AuthContextValue | null>(null);

export const S1AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profile, setProfile] = useState<S1UserProfile | null>(null);
  const [hasSession, setHasSession] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchUserProfile = useCallback(async (userId: string): Promise<S1UserProfile | null> => {
    if (!s1AuthSupabase) return null;
    const { data, error } = await s1AuthSupabase
      .from('user_profiles')
      .select('id, email, display_name, title, role, is_active')
      .eq('id', userId)
      .maybeSingle();
    if (error) {
      console.error('[S1Auth] 讀取 user_profiles 失敗:', error.message);
      return null;
    }
    return (data as S1UserProfile | null) ?? null;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!isS1AuthConfigured || !s1AuthSupabase) {
      setHasSession(false);
      setProfile(null);
      return;
    }
    const { data } = await s1AuthSupabase.auth.getSession();
    const user = data.session?.user;
    if (user) {
      setHasSession(true);
      const p = await fetchUserProfile(user.id);
      setProfile(p);
    } else {
      setHasSession(false);
      setProfile(null);
    }
  }, [fetchUserProfile]);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      setLoading(true);
      try {
        if (isS1AuthConfigured && s1AuthSupabase) {
          const { data } = await s1AuthSupabase.auth.getSession();
          const user = data.session?.user;
          if (user && active) {
            setHasSession(true);
            const p = await fetchUserProfile(user.id);
            if (active) setProfile(p);
          } else if (active) {
            setHasSession(false);
            setProfile(null);
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void bootstrap();

    if (isS1AuthConfigured && s1AuthSupabase) {
      const { data: sub } = s1AuthSupabase.auth.onAuthStateChange((_event, session) => {
        const user = session?.user;
        if (!user) {
          if (active) {
            setHasSession(false);
            setProfile(null);
          }
          return;
        }
        if (active) setHasSession(true);
        void fetchUserProfile(user.id).then((p) => {
          if (active) setProfile(p);
        });
      });

      return () => {
        active = false;
        sub.subscription.unsubscribe();
      };
    }

    return () => {
      active = false;
    };
  }, [fetchUserProfile]);

  const signInWithPassword = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !password) {
        throw new Error('請輸入電子郵件與密碼');
      }
      if (!isS1AuthConfigured || !s1AuthSupabase) {
        throw new Error('尚未設定 Project S1 共用驗證連線，請聯繫系統管理員');
      }
      const { data, error } = await s1AuthSupabase.auth.signInWithPassword({
        email: cleanEmail,
        password
      });
      if (error) {
        throw new Error(
          error.message === 'Invalid login credentials'
            ? '帳號或密碼錯誤，請重新確認'
            : `登入失敗：${error.message}`
        );
      }
      if (data.user) {
        setHasSession(true);
        const p = await fetchUserProfile(data.user.id);
        setProfile(p);
      }
    },
    [fetchUserProfile]
  );

  const signUpWithPassword = useCallback(
    async (email: string, password: string, displayName: string): Promise<string> => {
      const cleanEmail = email.trim().toLowerCase();
      const cleanName = displayName.trim();
      if (!cleanEmail || !password || !cleanName) {
        throw new Error('請完整填寫姓名、電子郵件與密碼');
      }
      if (password.length < 6) {
        throw new Error('密碼長度至少須 6 碼');
      }
      if (!isS1AuthConfigured || !s1AuthSupabase) {
        throw new Error('尚未設定 Project S1 共用驗證連線');
      }
      const { data, error } = await s1AuthSupabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { display_name: cleanName }
        }
      });
      if (error) {
        throw new Error(`註冊失敗：${error.message}`);
      }
      if (data.session?.user) {
        setHasSession(true);
        const p = await fetchUserProfile(data.session.user.id);
        setProfile(p);
      }
      return '註冊申請已送出！請聯繫 Project S1 管理員於後台啟用帳號權限。';
    },
    [fetchUserProfile]
  );

  const signOut = useCallback(async () => {
    if (s1AuthSupabase) {
      await s1AuthSupabase.auth.signOut();
    }
    setHasSession(false);
    setProfile(null);
  }, []);

  return (
    <S1AuthContext.Provider
      value={{
        profile,
        isAuthenticated: hasSession,
        isActiveUser: Boolean(hasSession && profile?.is_active),
        loading,
        isConfigured: isS1AuthConfigured,
        signInWithPassword,
        signUpWithPassword,
        signOut,
        refreshProfile
      }}
    >
      {children}
    </S1AuthContext.Provider>
  );
};

export function useS1Auth(): S1AuthContextValue {
  const ctx = useContext(S1AuthContext);
  if (!ctx) {
    throw new Error('useS1Auth 必須在 S1AuthProvider 內使用');
  }
  return ctx;
}
