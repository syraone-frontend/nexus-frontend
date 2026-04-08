import { useAuth } from '@/hooks/useAuth';
import Dashboard from './Dashboard';
import CandidateDashboardHome from './CandidateDashboardHome';
import AssessorDashboard from './AssessorDashboard';
import ManagerDashboard from './ManagerDashboard';
import GovernanceDashboard from './GovernanceDashboard';
import AnalyticsDashboardMini from './AnalyticsDashboardMini';

const ROLE_DASHBOARDS = {
  admin: Dashboard,
  candidate: CandidateDashboardHome,
  assessor: AssessorDashboard,
  manager: ManagerDashboard,
  governance: GovernanceDashboard,
  analytics: AnalyticsDashboardMini,
};

export default function DashboardRouter() {
  const { user } = useAuth();
  const DashboardComponent = ROLE_DASHBOARDS[user?.role] || CandidateDashboardHome;
  return <DashboardComponent />;
}
