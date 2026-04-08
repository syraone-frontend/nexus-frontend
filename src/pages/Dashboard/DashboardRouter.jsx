import { useAuth } from '@/hooks/useAuth';
import Dashboard from './Dashboard';
import CandidateDashboard from './CandidateDashboard';
import AssessorDashboard from './AssessorDashboard';
import ManagerDashboard from './ManagerDashboard';
import GovernanceDashboard from './GovernanceDashboard';
import AnalyticsDashboardMini from './AnalyticsDashboardMini';

const ROLE_DASHBOARDS = {
  admin: Dashboard,
  candidate: CandidateDashboard,
  assessor: AssessorDashboard,
  manager: ManagerDashboard,
  governance: GovernanceDashboard,
  analytics: AnalyticsDashboardMini,
};

export default function DashboardRouter() {
  const { user } = useAuth();
  const DashboardComponent = ROLE_DASHBOARDS[user?.role] || CandidateDashboard;
  return <DashboardComponent />;
}
