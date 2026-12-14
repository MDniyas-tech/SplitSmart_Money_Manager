import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getApiToken, setApiToken } from '../services/api';
import { isFrontendSupabaseConfigured, supabaseClient } from '../services/supabaseClient';
import { User } from '../types';

interface RuntimeInfo {
  supabaseEnabled: boolean;
  aiConfigured: boolean;
  storageMode: string;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  authError: string | null;
  runtime: RuntimeInfo;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  enterDemoMode: () => Promise<void>;
  resetDemoData: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function extractUrlAuthError(): string | null {
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const desc =
    searchParams.get('error_description') ||
    hashParams.get('error_description') ||
    searchParams.get('error') ||
    hashParams.get('error');
  return desc ? decodeURIComponent(desc.replace(/\+/g, ' ')) : null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(() => extractUrlAuthError());
  const [runtime, setRuntime] = useState<RuntimeInfo>({
    supabaseEnabled: false,
    aiConfigured: false,
    storageMode: 'local',
  });

  const syncTokenWithBackend = useCallback(async (token: string) => {
    setApiToken(token);
    const me = await api.getMe();
    setUser(me.user);
    setAuthError(null);
    setRuntime({
      supabaseEnabled: me.supabaseEnabled,
      aiConfigured: me.aiConfigured,
      storageMode: me.storageMode,
    });
  }, []);

  const hydrateSession = useCallback(async () => {
    setLoading(true);
    try {
      const cfg = await api.getConfig().catch(() => ({
        supabaseEnabled: false,
        aiConfigured: false,
        storageMode: 'local',
      }));
      setRuntime(cfg);

      if (supabaseClient && isFrontendSupabaseConfigured) {
        const { data, error: sessionErr } = await supabaseClient.auth.getSession();
        if (sessionErr) {
          setAuthError(sessionErr.message);
        }
        if (data.session?.access_token) {
          await syncTokenWithBackend(data.session.access_token);
          if (
            window.location.search.includes('code=') ||
            window.location.hash.includes('access_token=')
          ) {
            window.history.replaceState({}, '', window.location.pathname);
          }
          return;
        }
      }

      const existingToken = getApiToken();
      if (existingToken) {
        await syncTokenWithBackend(existingToken);
      }
    } catch (err) {
      setApiToken(null);
      setUser(null);
      if (err instanceof Error && err.message && !err.message.includes('401')) {
        setAuthError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }, [syncTokenWithBackend]);

  useEffect(() => {
    void hydrateSession();
  }, [hydrateSession]);

  useEffect(() => {
    if (!supabaseClient || !isFrontendSupabaseConfigured) return;

    const { data: listener } = supabaseClient.auth.onAuthStateChange(async (event, session) => {
      if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && session?.access_token) {
        try {
          await syncTokenWithBackend(session.access_token);
          if (
            window.location.search.includes('code=') ||
            window.location.hash.includes('access_token=')
          ) {
            window.history.replaceState({}, '', window.location.pathname);
          }
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Failed to complete sign in.');
        } finally {
          setLoading(false);
        }
      } else if (event === 'SIGNED_OUT') {
        setApiToken(null);
        setUser(null);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [syncTokenWithBackend]);

  const login = async (email: string, password: string) => {
    setAuthError(null);
    if (runtime.supabaseEnabled && supabaseClient) {
      const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      if (data.session?.access_token) {
        await syncTokenWithBackend(data.session.access_token);
        return;
      }
    }
    const res = await api.login({ email, password });
    setApiToken(res.token);
    setUser(res.user);
  };

  const register = async (name: string, email: string, password: string) => {
    setAuthError(null);
    if (runtime.supabaseEnabled && supabaseClient) {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: { data: { name } },
      });
      if (error) throw new Error(error.message);
      if (data.session?.access_token) {
        await syncTokenWithBackend(data.session.access_token);
        return;
      }
      throw new Error('Check your email to confirm your account before signing in.');
    }
    const res = await api.register({ name, email, password });
    setApiToken(res.token);
    setUser(res.user);
  };

  const loginWithGoogle = async () => {
    setAuthError(null);
    if (!supabaseClient || !runtime.supabaseEnabled) {
      throw new Error('Google authentication requires Supabase Auth credentials in .env.');
    }

    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
    if (supabaseUrl && supabaseAnonKey) {
      const settingsRes = await fetch(`${supabaseUrl}/auth/v1/settings`, {
        headers: { apikey: supabaseAnonKey },
      }).catch(() => null);
      if (settingsRes?.ok) {
        const settings = (await settingsRes.json()) as { external?: { google?: boolean } };
        if (!settings.external?.google) {
          throw new Error(
            'Google provider is still disabled in your Supabase project (Authentication → Sign In / Providers → Google). Enable it and click Save, or use Email/Password below.'
          );
        }
      }
    }

    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) throw new Error(error.message);
  };

  const enterDemoMode = async () => {
    setAuthError(null);
    const res = await api.startDemo();
    setApiToken(res.token);
    setUser(res.user);
  };

  const resetDemoData = async () => {
    await api.resetDemo();
  };

  const logout = async () => {
    if (supabaseClient && !user?.isDemo) {
      await supabaseClient.auth.signOut().catch(() => undefined);
    }
    setApiToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        runtime,
        login,
        register,
        loginWithGoogle,
        enterDemoMode,
        resetDemoData,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
