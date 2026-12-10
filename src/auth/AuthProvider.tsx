import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { enterDemo, exitDemo, isDemo } from '@/demo/mode';
import { getDemoStore, resetDemoStore } from '@/demo/store';
import { toLoginEmail } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Profile, Role } from '@/lib/types';

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  demo: boolean;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  enterDemoMode: (role?: Role) => void;
  hasRole: (...roles: Role[]) => boolean;
}

const AuthCtx = createContext<AuthState | null>(null);

function demoSession(profile: Profile): Session {
  return {
    access_token: 'demo',
    refresh_token: 'demo',
    expires_in: 3600,
    token_type: 'bearer',
    user: {
      id: profile.id,
      app_metadata: { role: profile.role },
      user_metadata: { full_name: profile.full_name },
      aud: 'authenticated',
      created_at: profile.created_at,
    },
  } as Session;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [demo, setDemo] = useState(false);

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) {
      setProfile(null);
      return;
    }
    const { data } = await supabase.from('profiles').select('*').eq('id', s.user.id).maybeSingle();
    setProfile((data as Profile | null) ?? null);
  }, []);

  useEffect(() => {
    let mounted = true;
    if (isDemo()) {
      const store = getDemoStore();
      setDemo(true);
      setSession(demoSession(store.profile));
      setProfile(store.profile);
      setLoading(false);
      return;
    }
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      await loadProfile(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        setTimeout(() => void loadProfile(s), 0);
      }
      if (event === 'SIGNED_OUT') qc.clear();
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile, qc]);

  const signIn = useCallback(async (username: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: toLoginEmail(username), password });
    if (error) throw error;
    setSession(data.session);
    await loadProfile(data.session);
  }, [loadProfile]);

  const signOut = useCallback(async () => {
    if (isDemo() || demo) {
      exitDemo();
      setDemo(false);
      setSession(null);
      setProfile(null);
      qc.clear();
      return;
    }
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
  }, [demo, qc]);

  const enterDemoMode = useCallback((role: Role = 'admin') => {
    enterDemo();
    const store = resetDemoStore(role);
    setDemo(true);
    setSession(demoSession(store.profile));
    setProfile(store.profile);
    qc.clear();
  }, [qc]);

  const hasRole = useCallback((...roles: Role[]) => !!profile?.active && roles.includes(profile.role), [profile]);

  return (
    <AuthCtx.Provider value={{ session, profile, loading, demo, signIn, signOut, enterDemoMode, hasRole }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}

export function homePathFor(role: Role | undefined): string {
  return role === 'admin' ? '/dashboard' : role === 'account' ? '/expenses' : '/pos';
}
