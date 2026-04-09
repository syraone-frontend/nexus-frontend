import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from '@/pages/Login/Login';
import DashboardRouter from '@/pages/Dashboard/DashboardRouter';
import CandidateDashboard from '@/pages/Dashboard/CandidateDashboard';
import Unauthorized from '@/pages/Unauthorized/Unauthorized';
import NotFound from '@/pages/NotFound/NotFound';
import AppLayout from '@/components/layout/AppLayout';
import ProtectedRoute from '@/components/layout/ProtectedRoute';
import ItemBankUpload from '@/pages/Admin/ItemBankUpload/ItemBankUpload';
import ItemExplorer from '@/pages/Admin/ItemExplorer/ItemExplorer';
import FormBuilder from '@/pages/Admin/FormBuilder/FormBuilder';
import AssessmentShell from '@/pages/Assessment/AssessmentShell';
import ScoringDashboard from '@/pages/Admin/ScoringDashboard/ScoringDashboard';
import QCDashboard from '@/pages/Admin/QCDashboard/QCDashboard';
import ReportViewer from '@/pages/Reports/ReportViewer';
import ReportList from '@/pages/Reports/ReportList';
import ContextForm from '@/pages/Admin/ContextForm/ContextForm';
import BlueprintList from '@/pages/Admin/BlueprintList/BlueprintList';
import BlueprintEditor from '@/pages/Admin/BlueprintEditor/BlueprintEditor';
import RoleFitSection from '@/pages/Reports/RoleFitSection';
import AnalyticsDashboard from '@/pages/Analytics/AnalyticsDashboard';
import Sessions from '@/pages/Admin/Sessions/Sessions';
import AssessmentManagement from '@/pages/Admin/AssessmentManagement/AssessmentManagement';
import Governance from '@/pages/Admin/Governance/Governance';
import DomainSixCompute from '@/pages/Admin/DomainSixCompute/DomainSixCompute';
import RoleFitCompute from '@/pages/Admin/RoleFitCompute/RoleFitCompute';
import UserManagement from '@/pages/Admin/UserManagement/UserManagement';
import AssessmentAgent from '@/pages/Admin/AssessmentAgent/AssessmentAgent';
import Settings from '@/pages/Settings/Settings';
import Profile from '@/pages/Profile/Profile';

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/unauthorized" element={<Unauthorized />} />

        {/* Assessment route — full-screen, no sidebar */}
        <Route path="/assessment/:sessionId" element={
          <ProtectedRoute>
            <AssessmentShell />
          </ProtectedRoute>
        } />

        {/* Protected routes with layout */}
        <Route element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }>
          <Route path="/dashboard" element={<DashboardRouter />} />
          <Route path="/assessments" element={<CandidateDashboard />} />
          <Route path="/admin/item-banks" element={<ItemBankUpload />} />
          <Route path="/admin/item-explorer" element={<ItemExplorer />} />
          <Route path="/admin/forms" element={<FormBuilder />} />
          <Route path="/admin/sessions" element={<Sessions />} />
          <Route path="/admin/assessments" element={<AssessmentManagement />} />
          <Route path="/admin/assessment-agent" element={<AssessmentAgent />} />
          <Route path="/admin/governance" element={<Governance />} />
          <Route path="/admin/scoring" element={<ScoringDashboard />} />
          <Route path="/admin/qc" element={<QCDashboard />} />
          <Route path="/admin/context-form" element={<ContextForm />} />
          <Route path="/admin/blueprints" element={<BlueprintList />} />
          <Route path="/admin/blueprints/new" element={<BlueprintEditor />} />
          <Route path="/admin/blueprints/:id" element={<BlueprintEditor />} />
          <Route path="/reports" element={<ReportList />} />
          <Route path="/reports/:sessionId/:audience" element={<ReportViewer />} />
          <Route path="/admin/analytics" element={<AnalyticsDashboard />} />
          <Route path="/admin/domain6" element={<DomainSixCompute />} />
          <Route path="/admin/role-fit" element={<RoleFitCompute />} />
          <Route path="/admin/users" element={<UserManagement />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/role-fit/:sessionId/:blueprintId" element={<RoleFitSection />} />
        </Route>

        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
