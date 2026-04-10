import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from '@/components/layout/AppLayout';
import ProtectedRoute from '@/components/layout/ProtectedRoute';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import ErrorBoundary from '@/components/common/ErrorBoundary';
import { useAuth } from '@/hooks/useAuth';

// Eager: critical for first paint (login page is the usual entry)
import Login from '@/pages/Login/Login';

/**
 * Root gate.
 *
 * Anonymous visitor → bounce to /landing.html (the cinematic Phase 1 mockup
 *   served from frontend/public/). Whole-page navigation, not React, so the
 *   landing's GSAP scroll experience runs in its own document.
 *
 * Authenticated user → /dashboard.
 */
function RootGate() {
  const { isAuthenticated } = useAuth();
  useEffect(() => {
    if (!isAuthenticated) {
      window.location.replace('/landing.html');
    }
  }, [isAuthenticated]);
  if (!isAuthenticated) return null;
  return <Navigate to="/dashboard" replace />;
}

// Lazy: everything else — split per route to shrink the main bundle
const DashboardRouter = lazy(() => import('@/pages/Dashboard/DashboardRouter'));
const CandidateDashboard = lazy(() => import('@/pages/Dashboard/CandidateDashboard'));
const Unauthorized = lazy(() => import('@/pages/Unauthorized/Unauthorized'));
const NotFound = lazy(() => import('@/pages/NotFound/NotFound'));
const ItemBankUpload = lazy(() => import('@/pages/Admin/ItemBankUpload/ItemBankUpload'));
const ItemExplorer = lazy(() => import('@/pages/Admin/ItemExplorer/ItemExplorer'));
const FormBuilder = lazy(() => import('@/pages/Admin/FormBuilder/FormBuilder'));
const AssessmentShell = lazy(() => import('@/pages/Assessment/AssessmentShell'));
const ScoringDashboard = lazy(() => import('@/pages/Admin/ScoringDashboard/ScoringDashboard'));
const QCDashboard = lazy(() => import('@/pages/Admin/QCDashboard/QCDashboard'));
const ReportViewer = lazy(() => import('@/pages/Reports/ReportViewer'));
const ReportList = lazy(() => import('@/pages/Reports/ReportList'));
const ContextForm = lazy(() => import('@/pages/Admin/ContextForm/ContextForm'));
const BlueprintList = lazy(() => import('@/pages/Admin/BlueprintList/BlueprintList'));
const BlueprintEditor = lazy(() => import('@/pages/Admin/BlueprintEditor/BlueprintEditor'));
const RoleFitSection = lazy(() => import('@/pages/Reports/RoleFitSection'));
const AnalyticsDashboard = lazy(() => import('@/pages/Analytics/AnalyticsDashboard'));
const Sessions = lazy(() => import('@/pages/Admin/Sessions/Sessions'));
const AssessmentManagement = lazy(() => import('@/pages/Admin/AssessmentManagement/AssessmentManagement'));
const Governance = lazy(() => import('@/pages/Admin/Governance/Governance'));
const DomainSixCompute = lazy(() => import('@/pages/Admin/DomainSixCompute/DomainSixCompute'));
const RoleFitCompute = lazy(() => import('@/pages/Admin/RoleFitCompute/RoleFitCompute'));
const UserManagement = lazy(() => import('@/pages/Admin/UserManagement/UserManagement'));
const AssessmentAgent = lazy(() => import('@/pages/Admin/AssessmentAgent/AssessmentAgent'));
const Settings = lazy(() => import('@/pages/Settings/Settings'));
const Profile = lazy(() => import('@/pages/Profile/Profile'));
const AICoach = lazy(() => import('@/pages/Coach/AICoach'));
const ControlGrid = lazy(() => import('@/pages/ControlGrid/ControlGrid'));

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <Suspense fallback={<LoadingSpinner text="Loading…" />}>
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
            <Route path="/coach" element={<AICoach />} />
            <Route path="/admin/control-grid" element={<ControlGrid />} />
            <Route path="/role-fit/:sessionId/:blueprintId" element={<RoleFitSection />} />
          </Route>

          <Route path="/" element={<RootGate />} />
          <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
