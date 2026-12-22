import { Navigate, Route, Routes } from 'react-router-dom';
import { homePathFor, useAuth } from '@/auth/AuthProvider';
import { LoginPage } from '@/auth/LoginPage';
import { RequireRole } from '@/auth/RequireRole';
import { Layout } from '@/components/Layout';
import { Loading } from '@/components/ui';
import { lazy, Suspense, type ReactNode } from 'react';

const TasksPage = lazy(() => import('@/features/tasks/TasksPage').then((m) => ({ default: m.TasksPage })));
const SettingsPage = lazy(() => import('@/features/admin/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const UsersPage = lazy(() => import('@/features/admin/UsersPage').then((m) => ({ default: m.UsersPage })));
const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const ExpensesPage = lazy(() => import('@/features/expenses/ExpensesPage').then((m) => ({ default: m.ExpensesPage })));
const InventoryPage = lazy(() => import('@/features/inventory/InventoryPage').then((m) => ({ default: m.InventoryPage })));
const PosPage = lazy(() => import('@/features/pos/PosPage').then((m) => ({ default: m.PosPage })));
const SalesPage = lazy(() => import('@/features/sales/SalesPage').then((m) => ({ default: m.SalesPage })));

const page = (el: ReactNode) => <Suspense fallback={<Loading />}>{el}</Suspense>;

function Home() {
  const { profile, loading } = useAuth();
  if (loading) return <Loading />;
  return <Navigate to={profile?.active ? homePathFor(profile.role) : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireRole><Layout /></RequireRole>}>
        <Route index element={<Home />} />
        <Route path="dashboard" element={<RequireRole roles={['admin']}>{page(<DashboardPage />)}</RequireRole>} />
        <Route path="pos" element={<RequireRole roles={['admin', 'sales']}>{page(<PosPage />)}</RequireRole>} />
        <Route path="tasks" element={page(<TasksPage />)} />
        <Route path="sales" element={page(<SalesPage />)} />
        <Route path="inventory" element={<RequireRole roles={['admin', 'account']}>{page(<InventoryPage />)}</RequireRole>} />
        <Route path="expenses" element={<RequireRole roles={['admin', 'account']}>{page(<ExpensesPage />)}</RequireRole>} />
        <Route path="users" element={<RequireRole roles={['admin']}>{page(<UsersPage />)}</RequireRole>} />
        <Route path="settings" element={<RequireRole roles={['admin', 'account']}>{page(<SettingsPage />)}</RequireRole>} />
      </Route>
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
