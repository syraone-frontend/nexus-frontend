import { lazy, Suspense } from 'react';
import { useAuth } from '@/hooks/useAuth';
import LoadingSpinner from '@/components/common/LoadingSpinner';

// Lazy per role, so e.g. a candidate never downloads the admin dashboard
// (recharts, framer-motion).
const ROLE_DASHBOARDS = {
  admin: lazy(() => import('./Dashboard')),
  candidate: lazy(() => import('./CandidateDashboardHome')),
  assessor: lazy(() => import('./AssessorDashboard')),
  manager: lazy(() => import('./ManagerDashboard')),
  governance: lazy(() => import('./GovernanceDashboard')),
  analytics: lazy(() => import('./AnalyticsDashboardMini')),
};

export default function DashboardRouter() {
  const { user } = useAuth();
  const DashboardComponent = ROLE_DASHBOARDS[user?.role] || ROLE_DASHBOARDS.candidate;
  // Local boundary keeps the sidebar on screen while the chunk loads
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <DashboardComponent />
    </Suspense>
  );
}
