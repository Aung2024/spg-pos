import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router-dom';
import { Button, Field, Input } from '@/components/ui';
import { LanguageToggle } from '@/components/LanguageToggle';
import { errorMessage } from '@/lib/errors';
import { supabaseConfigured } from '@/lib/supabase';
import { homePathFor, useAuth } from './AuthProvider';

export function LoginPage() {
  const { t } = useTranslation();
  const { session, profile, loading, signIn, signOut, enterDemoMode } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && session && profile?.active) return <Navigate to={homePathFor(profile.role)} replace />;
  const disabled = !loading && session && profile && !profile.active;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn(username, password);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-full items-center justify-center overflow-hidden bg-navy-900 p-4">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 50% -10%, rgba(240,207,115,0.35), transparent 55%), radial-gradient(ellipse 50% 40% at 100% 100%, rgba(29,47,105,0.9), transparent), radial-gradient(ellipse 40% 30% at 0% 80%, rgba(185,138,31,0.2), transparent)',
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'url("data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23f0cf73\' fill-opacity=\'1\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")',
        }}
      />

      <div className="relative w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <img src="/logo.png" alt="" className="h-36 w-auto drop-shadow-[0_12px_40px_rgba(240,207,115,0.25)] sm:h-44" />
          <h1 className="mt-4 text-2xl font-bold tracking-wide text-gold-300 sm:text-3xl">{t('app.name')}</h1>
          <p className="mt-1 text-sm text-navy-100/80">{t('login.tagline')}</p>
        </div>

        <form onSubmit={submit} className="space-y-4 rounded-2xl border border-white/10 bg-white/95 p-6 shadow-2xl backdrop-blur">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-navy-900">{t('login.title')}</h2>
            <LanguageToggle />
          </div>
          {!supabaseConfigured && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200/80">{t('login.notConfigured')}</p>
          )}
          {disabled && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              {t('login.disabled')}{' '}
              <button type="button" className="underline" onClick={() => void signOut()}>{t('nav.logout')}</button>
            </p>
          )}
          <Field label={t('login.username')}>
            <Input autoFocus autoCapitalize="none" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
          </Field>
          <Field label={t('login.password')}>
            <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy} disabled={!supabaseConfigured}>
            {t('login.submit')}
          </Button>

          <div className="relative py-1 text-center text-xs text-slate-400">
            <span className="relative z-10 bg-white px-2">{t('login.or')}</span>
            <span className="absolute inset-x-0 top-1/2 h-px bg-slate-200" />
          </div>

          <Button type="button" variant="gold" size="lg" className="w-full" onClick={() => enterDemoMode('admin')}>
            {t('login.demo')}
          </Button>
          <p className="text-center text-xs text-slate-500">{t('login.demoHelp')}</p>
        </form>
      </div>
    </div>
  );
}
