import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from '@/components/layout/AppLayout';
import ProtectedRoute from '@/components/layout/ProtectedRoute';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import ErrorBoundary from '@/components/common/ErrorBoundary';
import ConfirmHost from '@/components/common/ConfirmHost';
import Toaster from '@/components/common/Toaster';
import { useAuth } from '@/hooks/useAuth';

// Eager: critical for first paint (login page is the usual entry)
import Login from '@/pages/Login/Login';

/**
 * Root gate.
 *
 * Anonymous visitor → renders the login page (card-left + Spline 3D robot
 *   right). The standalone landing/pre-login page was retired.
 *
 * Authenticated user → /dashboard.
 */
function RootGate() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <Login />;
}

// Lazy: everything else — split per route to shrink the main bundle
const DashboardRouter = lazy(() => import('@/pages/Dashboard/DashboardRouter'));
const CandidateDashboard = lazy(() => import('@/pages/Dashboard/CandidateDashboard'));
const Unauthorized = lazy(() => import('@/pages/Unauthorized/Unauthorized'));
const NotFound = lazy(() => import('@/pages/NotFound/NotFound'));
const ItemBankUpload = lazy(() => import('@/pages/Admin/ItemBankUpload/ItemBankUpload'));
const ItemExplorer = lazy(() => import('@/pages/Admin/ItemExplorer/ItemExplorer'));
const FormBuilder = lazy(() => import('@/pages/Admin/FormBuilder/FormBuilder'));
const FormPreview = lazy(() => import('@/pages/Admin/FormPreview/FormPreview'));
const AssessmentShell = lazy(() => import('@/pages/Assessment/AssessmentShell'));
const ScoringDashboard = lazy(() => import('@/pages/Admin/ScoringDashboard/ScoringDashboard'));
const QCDashboard = lazy(() => import('@/pages/Admin/QCDashboard/QCDashboard'));
const ReportViewer = lazy(() => import('@/pages/Reports/ReportViewer'));
const ReportList = lazy(() => import('@/pages/Reports/ReportList'));
const ReviewQueue = lazy(() => import('@/pages/Reports/ReviewQueue'));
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
const OutcomesPage = lazy(() => import('@/pages/Admin/Outcomes/OutcomesPage'));
const TeamAggregate = lazy(() => import('@/pages/Teams/TeamAggregate'));

// Role check per route from ROUTE_ROLES; the layout's ProtectedRoute has
// already handled sign-in and user loading.
const guard = (path, element) => <ProtectedRoute routePath={path}>{element}</ProtectedRoute>;

export default function AppRoutes() {
  return (
    <BrowserRouter>
      {/* Toasts and confirmDialog(); here so every route, inside or outside the layout, has them */}
      <ConfirmHost />
      <Toaster />
      <ErrorBoundary>
        <Suspense fallback={<LoadingSpinner />}>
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
            <Route path="/dashboard" element={guard('/dashboard', <DashboardRouter />)} />
            <Route path="/assessments" element={guard('/assessments', <CandidateDashboard />)} />
            <Route path="/admin/item-banks" element={guard('/admin/item-banks', <ItemBankUpload />)} />
            <Route path="/admin/item-explorer" element={guard('/admin/item-explorer', <ItemExplorer />)} />
            <Route path="/admin/forms" element={guard('/admin/forms', <FormBuilder />)} />
            <Route path="/admin/forms/:formId" element={guard('/admin/forms/:formId', <FormPreview />)} />
            <Route path="/admin/sessions" element={guard('/admin/sessions', <Sessions />)} />
            <Route path="/admin/sessions/:sessionId" element={guard('/admin/sessions/:sessionId', <SessionDetail />)} />
            <Route path="/admin/session-forms/:id" element={guard('/admin/session-forms/:id', <SessionFormEditor />)} />
            <Route path="/admin/assessments" element={guard('/admin/assessments', <AssessmentManagement />)} />
            <Route path="/admin/assessment-agent" element={guard('/admin/assessment-agent', <AssessmentAgent />)} />
            <Route path="/admin/governance" element={guard('/admin/governance', <Governance />)} />
            <Route path="/admin/scoring" element={guard('/admin/scoring', <ScoringDashboard />)} />
            <Route path="/admin/qc" element={guard('/admin/qc', <QCDashboard />)} />
            <Route path="/admin/context-form" element={guard('/admin/context-form', <ContextForm />)} />
            <Route path="/admin/blueprints" element={guard('/admin/blueprints', <BlueprintList />)} />
            <Route path="/admin/blueprints/:id/history" element={guard('/admin/blueprints/:id/history', <BlueprintHistory />)} />
            <Route path="/admin/blueprints/:id/advanced" element={guard('/admin/blueprints/:id/advanced', <BlueprintEditor />)} />
            <Route path="/admin/blueprints/:id" element={guard('/admin/blueprints/:id', <QuickBlueprintEdit />)} />
            <Route path="/reports" element={guard('/reports', <ReportList />)} />
            <Route path="/reports/:sessionId/:audience" element={guard('/reports/:sessionId/:audience', <ReportViewer />)} />
            <Route path="/admin/report-reviews" element={guard('/admin/report-reviews', <ReviewQueue />)} />
            <Route path="/admin/analytics" element={guard('/admin/analytics', <AnalyticsDashboard />)} />
            <Route path="/admin/domain6" element={guard('/admin/domain6', <DomainSixCompute />)} />
            <Route path="/admin/role-fit" element={guard('/admin/role-fit', <RoleFitCompute />)} />
            <Route path="/admin/users" element={guard('/admin/users', <UserManagement />)} />
            <Route path="/candidates" element={guard('/candidates', <CreateCandidate />)} />
            <Route path="/settings" element={guard('/settings', <Settings />)} />
            <Route path="/profile" element={guard('/profile', <Profile />)} />
            <Route path="/coach" element={guard('/coach', <AICoach />)} />
            <Route path="/admin/control-grid" element={guard('/admin/control-grid', <ControlGrid />)} />
            <Route path="/admin/agent-intake" element={guard('/admin/agent-intake', <AgentIntake />)} />
            <Route path="/role-fit/:sessionId/:blueprintId" element={guard('/role-fit/:sessionId/:blueprintId', <RoleFitSection />)} />
            <Route path="/help" element={guard('/help', <HelpCenter />)} />
            <Route path="/norms" element={guard('/norms', <NormsViewer />)} />
            <Route path="/notifications" element={guard('/notifications', <NotificationsCenter />)} />
            <Route path="/onboarding" element={guard('/onboarding', <OnboardingWizard />)} />
            <Route path="/compare" element={guard('/compare', <CompareCandidates />)} />
            <Route path="/interview-guide" element={guard('/interview-guide', <InterviewGuide />)} />
            <Route path="/interview-guide/:sessionId" element={guard('/interview-guide/:sessionId', <InterviewGuide />)} />
            <Route path="/dev-plan" element={guard('/dev-plan', <DevelopmentPlan />)} />
            <Route path="/dev-plan/:sessionId" element={guard('/dev-plan/:sessionId', <DevelopmentPlan />)} />
            <Route path="/cohort" element={guard('/cohort', <CohortAnalytics />)} />
            <Route path="/share" element={guard('/share', <ShareReport />)} />
            <Route path="/share/:sessionId" element={guard('/share/:sessionId', <ShareReport />)} />
            <Route path="/admin/audit" element={guard('/admin/audit', <AuditTrail />)} />
            <Route path="/admin/outcomes" element={guard('/admin/outcomes', <OutcomesPage />)} />
            <Route path="/teams" element={guard('/teams', <TeamAggregate />)} />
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
