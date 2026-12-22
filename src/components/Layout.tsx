import { clsx } from 'clsx';
import { BarChart3, Boxes, Columns3, LogOut, Menu, Receipt, ScrollText, Settings, ShoppingCart, Users, Wallet, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { useGoldPriceRealtime } from '@/hooks/data';
import type { Role } from '@/lib/types';
import { LanguageToggle } from './LanguageToggle';

const NAV: { to: string; key: string; icon: typeof BarChart3; roles: Role[] }[] = [
  { to: '/dashboard', key: 'nav.dashboard', icon: BarChart3, roles: ['admin'] },
  { to: '/pos', key: 'nav.pos', icon: ShoppingCart, roles: ['admin', 'sales'] },
  { to: '/sales', key: 'nav.sales', icon: ScrollText, roles: ['admin', 'account', 'sales'] },
  { to: '/tasks', key: 'nav.tasks', icon: Columns3, roles: ['admin', 'account', 'sales'] },
  { to: '/inventory', key: 'nav.inventory', icon: Boxes, roles: ['admin', 'account'] },
  { to: '/expenses', key: 'nav.expenses', icon: Wallet, roles: ['admin', 'account'] },
  { to: '/users', key: 'nav.users', icon: Users, roles: ['admin'] },
  { to: '/settings', key: 'nav.settings', icon: Settings, roles: ['admin', 'account'] },
];

export function Layout() {
  const { t } = useTranslation();
  const { profile, signOut, session } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  useGoldPriceRealtime(!!session);
  const items = NAV.filter((n) => profile && n.roles.includes(profile.role));

  const nav = (
    <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-3">
      {items.map(({ to, key, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={() => setMobileOpen(false)}
          className={({ isActive }) => clsx('flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
            isActive ? 'bg-gold-500 text-navy-900' : 'text-navy-100 hover:bg-navy-700 hover:text-white')}
        >
          <Icon className="h-5 w-5 shrink-0" />
          {t(key)}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex h-full min-h-0 overflow-hidden">
      {/* Sidebar (desktop) */}
      <aside className="hidden h-full min-h-0 w-56 shrink-0 flex-col overflow-hidden bg-navy-800 lg:flex">
        <Brand />
        {nav}
        <UserBox onLogout={signOut} />
      </aside>

      {/* Sidebar (mobile/tablet) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-[min(18rem,88vw)] flex-col bg-navy-800 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
            <div className="flex items-center justify-between pr-2"><Brand /><button onClick={() => setMobileOpen(false)} className="rounded-lg p-2 text-navy-100" aria-label="Close"><X /></button></div>
            {nav}
            <UserBox onLogout={signOut} />
          </aside>
        </div>
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="no-print flex min-w-0 items-center gap-2 bg-navy-700 px-2 pb-1.5 text-white shadow pt-[max(0.375rem,env(safe-area-inset-top))] sm:gap-3 sm:px-4 sm:pb-2 sm:pt-[max(0.5rem,env(safe-area-inset-top))]">
          <button className="shrink-0 rounded-lg p-2 hover:bg-navy-800 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Menu" aria-expanded={mobileOpen}><Menu /></button>
          <div className="ml-auto"><LanguageToggle dark /></div>
        </header>
        <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-5 sm:pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function Brand() {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-2 px-4 py-4">
      <img src="/logo-mark.png" alt="" className="h-10 w-10" />
      <div className="leading-tight">
        <div className="font-bold text-gold-300">{t('app.short')}</div>
        <div className="text-[11px] text-navy-200">POS · Management</div>
      </div>
    </div>
  );
}

function UserBox({ onLogout }: { onLogout: () => void }) {
  const { t } = useTranslation();
  const { profile } = useAuth();
  return (
    <div className="mt-auto shrink-0 border-t border-navy-700 p-3">
      <div className="mb-2 px-1 text-sm">
        <div className="truncate font-medium text-white">{profile?.full_name || profile?.username}</div>
        <div className="flex items-center gap-1 text-xs text-gold-300"><Receipt className="h-3 w-3" />{profile && t(`role.${profile.role}`)}</div>
      </div>
      <button onClick={onLogout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-navy-100 hover:bg-navy-700 hover:text-white">
        <LogOut className="h-4 w-4" />{t('nav.logout')}
      </button>
    </div>
  );
}
