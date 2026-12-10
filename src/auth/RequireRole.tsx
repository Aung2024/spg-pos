import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loading } from '@/components/ui';
import type { Role } from '@/lib/types';
import { homePathFor, useAuth } from './AuthProvider';

/** Route guard. The database enforces the same rules with RLS; this only keeps the UI tidy. */
export function RequireRole({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { session, profile, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading />;
  if (!session || !profile?.active) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(profile.role)) return <Navigate to={homePathFor(profile.role)} replace />;
  return <>{children}</>;
}
