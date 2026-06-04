import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from '@/components/layout/AppLayout';
import ProtectedRoute from '@/components/layout/ProtectedRoute';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import ErrorBoundary from '@/components/common/ErrorBoundary';
import { useAuth } from '@/hooks/useAuth';

// Eager: critical for first paint (login page is the usual entry)
import Login from '@/pages/Login/Login';

const PreLogin = lazy(() => import('@/pages/PreLogin/PreLogin'));

/**
 * Root gate.
 *
 * Anonymous visitor → renders the Spline 3D pre-login page (React-native,
 *   no full-page redirect). The static GSAP landing at /landing.html is
 *   still accessible via the "Explore the method" link.
 *
 * Authenticated user → /dashboard.
 */
function RootGate() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <PreLogin />;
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
const QuickBlueprintEdit = lazy(() => import('@/pages/Admin/BlueprintEditor/QuickBlueprintEdit'));
const BlueprintHistory = lazy(() => import('@/pages/Admin/BlueprintHistory/BlueprintHistory'));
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
const BlueprintEndorsement = lazy(() => import('@/pages/Reviewer/BlueprintEndorsement/BlueprintEndorsement'));
const AgentIntake = lazy(() => import('@/pages/Admin/AgentIntake/AgentIntake'));
const SessionDetail = lazy(() => import('@/pages/Admin/Sessions/SessionDetail'));
const SessionFormEditor = lazy(() => import('@/pages/Admin/SessionFormEditor/SessionFormEditor'));
const HelpCenter = lazy(() => import('@/pages/Help/HelpCenter'));
const NormsViewer = lazy(() => import('@/pages/Norms/NormsViewer'));
const NotificationsCenter = lazy(() => import('@/pages/Notifications/NotificationsCenter'));
const OnboardingWizard = lazy(() => import('@/pages/Onboarding/OnboardingWizard'));
const CompareCandidates = lazy(() => import('@/pages/Compare/CompareCandidates'));
const InterviewGuide = lazy(() => import('@/pages/InterviewGuide/InterviewGuide'));
const DevelopmentPlan = lazy(() => import('@/pages/DevPlan/DevelopmentPlan'));
const CohortAnalytics = lazy(() => import('@/pages/Cohort/CohortAnalytics'));
const ShareReport = lazy(() => import('@/pages/Share/ShareReport'));
const SharedReportViewer = lazy(() => import('@/pages/Share/ShareReport').then(m => ({ default: m.SharedReportViewer })));
const AuditTrail = lazy(() => import('@/pages/Admin/AuditTrail/AuditTrail'));
const CreateCandidate = lazy(() => import('@/pages/Candidates/CreateCandidate'));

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
            <Route path="/admin/sessions/:sessionId" element={<SessionDetail />} />
            <Route path="/admin/session-forms/:id" element={<SessionFormEditor />} />
            <Route path="/admin/assessments" element={<AssessmentManagement />} />
            <Route path="/admin/assessment-agent" element={<AssessmentAgent />} />
            <Route path="/admin/governance" element={<Governance />} />
            <Route path="/admin/scoring" element={<ScoringDashboard />} />
            <Route path="/admin/qc" element={<QCDashboard />} />
            <Route path="/admin/context-form" element={<ContextForm />} />
            <Route path="/admin/blueprints" element={<BlueprintList />} />
            <Route path="/admin/blueprints/:id/history" element={<BlueprintHistory />} />
            <Route path="/admin/blueprints/:id/advanced" element={<BlueprintEditor />} />
            <Route path="/admin/blueprints/:id" element={<QuickBlueprintEdit />} />
            <Route path="/reports" element={<ReportList />} />
            <Route path="/reports/:sessionId/:audience" element={<ReportViewer />} />
            <Route path="/admin/analytics" element={<AnalyticsDashboard />} />
            <Route path="/admin/domain6" element={<DomainSixCompute />} />
            <Route path="/admin/role-fit" element={<RoleFitCompute />} />
            <Route path="/admin/users" element={<UserManagement />} />
            <Route path="/candidates" element={
              <ProtectedRoute allowedRoles={['admin', 'assessor']}>
                <CreateCandidate />
              </ProtectedRoute>
            } />
            <Route path="/settings" element={<Settings />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/coach" element={<AICoach />} />
            <Route path="/admin/control-grid" element={<ControlGrid />} />
            <Route path="/admin/agent-intake" element={<AgentIntake />} />
            <Route path="/role-fit/:sessionId/:blueprintId" element={<RoleFitSection />} />
            <Route path="/help" element={<HelpCenter />} />
            <Route path="/norms" element={<NormsViewer />} />
            <Route path="/notifications" element={<NotificationsCenter />} />
            <Route path="/onboarding" element={<OnboardingWizard />} />
            <Route path="/compare" element={<CompareCandidates />} />
            <Route path="/interview-guide" element={<InterviewGuide />} />
            <Route path="/interview-guide/:sessionId" element={<InterviewGuide />} />
            <Route path="/dev-plan" element={<DevelopmentPlan />} />
            <Route path="/dev-plan/:sessionId" element={<DevelopmentPlan />} />
            <Route path="/cohort" element={<CohortAnalytics />} />
            <Route path="/share" element={<ShareReport />} />
            <Route path="/share/:sessionId" element={<ShareReport />} />
            <Route path="/admin/audit" element={<AuditTrail />} />
          </Route>

          {/* Public read-only shared-report viewer — no auth required */}
          <Route path="/shared/:token" element={<SharedReportViewer />} />

          {/* Reviewer route — outside admin-only wrapper; any authenticated user can be a reviewer */}
          <Route path="/reviewer/blueprints/:id" element={
            <ProtectedRoute>
              <BlueprintEndorsement />
            </ProtectedRoute>
          } />

          <Route path="/" element={<RootGate />} />
          <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
