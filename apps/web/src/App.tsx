import React from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Role } from '@udaan/shared';
import { ApiError } from './lib/api';
import { AuthProvider, useAuth } from './app/AuthContext';
import {
  LoadingState,
  PermissionDeniedState,
} from './components/StateViews';
import { LandingPage } from './features/public/LandingPage';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { VerifyEmailPage } from './features/auth/VerifyEmailPage';
import { ForgotPasswordPage } from './features/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './features/auth/ResetPasswordPage';
import { AcceptInvitationPage } from './features/auth/AcceptInvitationPage';
import { AccountSettingsPage } from './features/auth/AccountSettingsPage';
import { OnboardingHubPage } from './features/onboarding/OnboardingHubPage';
import { OnboardingApprovalQueuePage } from './features/onboarding/OnboardingApprovalQueuePage';
import { DesktopPortalLayout } from './layouts/RoleLayouts';
import { WorkshopListPanel } from './features/workshops/WorkshopListPanel';
import { WorkshopRegistrationForm } from './features/workshops/WorkshopRegistrationForm';
import { WorkshopDetailPage } from './features/workshops/WorkshopDetailPage';
import { MechanicPortal } from './features/mechanic/MechanicPortal';
import { FieldAssessmentQueue } from './features/benefits/FieldAssessmentQueue';
import { DealerSupportView } from './features/benefits/DealerSupportView';
import { RegionalReviewQueue } from './features/benefits/RegionalReviewQueue';
import { RegionalRequestDetail } from './features/benefits/RegionalRequestDetail';
import { RegionalBudgetDashboard } from './features/benefits/RegionalBudgetDashboard';
import { NationalAdminPortal } from './features/benefits/NationalAdminPortal';
import { RegionalProcurementPortal } from './features/procurement/RegionalProcurementPortal';
import { DistributorPortal } from './features/procurement/DistributorPortal';
import { DealerFulfilmentPortal } from './features/procurement/DealerFulfilmentPortal';
import { PublicReferralPage } from './features/public/PublicReferralPage';
import { PublicIdentityPage } from './features/public/PublicIdentityPage';
import { DealerAdvocacyPortal } from './features/advocacy/DealerAdvocacyPortal';
import { AdminAdvocacyPortal } from './features/advocacy/AdminAdvocacyPortal';
import { IntelligenceDashboard } from './features/intelligence/IntelligenceDashboard';
import { FieldPracticalAssessmentView } from './features/learning/FieldPracticalAssessmentView';
import { SupportCenterView } from './features/support/SupportCenterView';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        if (
          error instanceof ApiError &&
          (error.status === 401 || error.status === 403 || error.status === 404)
        ) {
          return false;
        }
        return failureCount < 2;
      },
    },
  },
});

function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: Role[];
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingState label="Checking session..." />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const hasRole = user.roleAssignments.some((ra) =>
    allowedRoles.includes(ra.role),
  );
  if (!hasRole) {
    return (
      <div className="max-w-lg mx-auto p-6">
        <PermissionDeniedState message="Your account role does not have access to this portal." />
      </div>
    );
  }

  return <>{children}</>;
}

function AuthenticatedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return <LoadingState label="Checking session..." />;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

const DEALER_NAV = [
  { to: '/dealer', label: 'Cluster Workshops' },
  { to: '/dealer/register', label: 'Register Workshop' },
  { to: '/dealer/support', label: 'Support Requests' },
  { to: '/dealer/fulfilment', label: 'Shipments & Handover' },
  { to: '/dealer/referrals', label: 'Referrals & Purchases' },
];

const FIELD_NAV = [
  { to: '/field', label: 'Assigned Workshops' },
  { to: '/field/assessments', label: 'N2V Assessment Queue' },
  { to: '/field/practical', label: 'Practical Competency' },
  { to: '/field/applications', label: 'Onboarding Approvals' },
  { to: '/field/register', label: 'Register Workshop' },
];

const DISTRIBUTOR_NAV = [
  { to: '/distributor', label: 'Warehouse & Dispatch' },
];

const REGIONAL_NAV = [
  { to: '/regional', label: 'Regional Overview' },
  { to: '/regional/applications', label: 'Onboarding Approvals' },
  { to: '/regional/requests', label: 'Request Review Queue' },
  { to: '/regional/procurement', label: 'Procurement & POs' },
  { to: '/regional/budgets', label: 'Budgets & Ledger' },
  { to: '/regional/advocacy', label: 'Purchase Verification' },
  { to: '/regional/support', label: 'Support Tickets' },
  { to: '/regional/intelligence', label: 'Intelligence Center' },
];

const ADMIN_NAV = [
  { to: '/admin', label: 'National Overview' },
  { to: '/admin/applications', label: 'Onboarding Approvals' },
  { to: '/admin/advocacy', label: 'Advocacy & Purchases' },
  { to: '/admin/intelligence', label: 'Intelligence Center' },
];

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/invite/accept" element={<AcceptInvitationPage />} />
            <Route
              path="/onboarding"
              element={
                <AuthenticatedRoute>
                  <OnboardingHubPage />
                </AuthenticatedRoute>
              }
            />
            <Route
              path="/account"
              element={
                <AuthenticatedRoute>
                  <AccountSettingsPage />
                </AuthenticatedRoute>
              }
            />
            <Route path="/r/:token" element={<PublicReferralPage />} />
            <Route path="/identity/:token" element={<PublicIdentityPage />} />

            {/* Mechanic Mobile-First Portal */}
            <Route
              path="/m"
              element={
                <ProtectedRoute allowedRoles={[Role.MECHANIC]}>
                  <MechanicPortal section="home" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/m/passport"
              element={
                <ProtectedRoute allowedRoles={[Role.MECHANIC]}>
                  <MechanicPortal section="passport" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/m/tools"
              element={
                <ProtectedRoute allowedRoles={[Role.MECHANIC]}>
                  <MechanicPortal section="tools" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/m/refer"
              element={
                <ProtectedRoute allowedRoles={[Role.MECHANIC]}>
                  <MechanicPortal section="refer" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/m/growth"
              element={
                <ProtectedRoute allowedRoles={[Role.MECHANIC]}>
                  <MechanicPortal section="growth" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/m/help"
              element={
                <ProtectedRoute allowedRoles={[Role.MECHANIC]}>
                  <MechanicPortal section="help" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/m/learning"
              element={
                <ProtectedRoute allowedRoles={[Role.MECHANIC]}>
                  <MechanicPortal section="learning" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/m/tyre-health"
              element={
                <ProtectedRoute allowedRoles={[Role.MECHANIC]}>
                  <MechanicPortal section="tyre-health" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/m/assist"
              element={
                <ProtectedRoute allowedRoles={[Role.MECHANIC]}>
                  <MechanicPortal section="assist" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/m/profile"
              element={
                <ProtectedRoute allowedRoles={[Role.MECHANIC]}>
                  <MechanicPortal section="profile" />
                </ProtectedRoute>
              }
            />

            {/* Dealer Portal */}
            <Route
              path="/dealer"
              element={
                <ProtectedRoute allowedRoles={[Role.DEALER]}>
                  <DesktopPortalLayout
                    portalTitle="Dealer Hub Portal"
                    navItems={DEALER_NAV}
                  >
                    <WorkshopListPanel
                      title="Cluster Workshops"
                      detailBasePath="/dealer/workshops"
                      registerPath="/dealer/register"
                    />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dealer/register"
              element={
                <ProtectedRoute allowedRoles={[Role.DEALER]}>
                  <DesktopPortalLayout
                    portalTitle="Dealer Hub Portal"
                    navItems={DEALER_NAV}
                  >
                    <WorkshopRegistrationForm returnBasePath="/dealer/workshops" />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dealer/workshops/:id"
              element={
                <ProtectedRoute allowedRoles={[Role.DEALER]}>
                  <DesktopPortalLayout
                    portalTitle="Dealer Hub Portal"
                    navItems={DEALER_NAV}
                  >
                    <WorkshopDetailPage allowVerify allowAssess />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dealer/support"
              element={
                <ProtectedRoute allowedRoles={[Role.DEALER]}>
                  <DesktopPortalLayout
                    portalTitle="Dealer Hub Portal"
                    navItems={DEALER_NAV}
                  >
                    <DealerSupportView />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dealer/fulfilment"
              element={
                <ProtectedRoute allowedRoles={[Role.DEALER]}>
                  <DesktopPortalLayout
                    portalTitle="Dealer Hub Portal"
                    navItems={DEALER_NAV}
                  >
                    <DealerFulfilmentPortal />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dealer/referrals"
              element={
                <ProtectedRoute allowedRoles={[Role.DEALER]}>
                  <DesktopPortalLayout
                    portalTitle="Dealer Hub Portal"
                    navItems={DEALER_NAV}
                  >
                    <DealerAdvocacyPortal />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />

            {/* Field Representative Portal */}
            <Route
              path="/field"
              element={
                <ProtectedRoute allowedRoles={[Role.FIELD_REP]}>
                  <DesktopPortalLayout
                    portalTitle="Field Representative Portal"
                    navItems={FIELD_NAV}
                  >
                    <WorkshopListPanel
                      title="Assigned Territory Workshops"
                      detailBasePath="/field/workshops"
                      registerPath="/field/register"
                    />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/field/register"
              element={
                <ProtectedRoute allowedRoles={[Role.FIELD_REP]}>
                  <DesktopPortalLayout
                    portalTitle="Field Representative Portal"
                    navItems={FIELD_NAV}
                  >
                    <WorkshopRegistrationForm returnBasePath="/field/workshops" />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/field/workshops/:id"
              element={
                <ProtectedRoute allowedRoles={[Role.FIELD_REP]}>
                  <DesktopPortalLayout
                    portalTitle="Field Representative Portal"
                    navItems={FIELD_NAV}
                  >
                    <WorkshopDetailPage allowVerify allowAssess />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/field/assessments"
              element={
                <ProtectedRoute allowedRoles={[Role.FIELD_REP]}>
                  <DesktopPortalLayout
                    portalTitle="Field Representative Portal"
                    navItems={FIELD_NAV}
                  >
                    <FieldAssessmentQueue />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/field/practical"
              element={
                <ProtectedRoute allowedRoles={[Role.FIELD_REP]}>
                  <DesktopPortalLayout
                    portalTitle="Field Representative Portal"
                    navItems={FIELD_NAV}
                  >
                    <FieldPracticalAssessmentView />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/field/applications"
              element={
                <ProtectedRoute allowedRoles={[Role.FIELD_REP]}>
                  <DesktopPortalLayout
                    portalTitle="Field Representative Portal"
                    navItems={FIELD_NAV}
                  >
                    <OnboardingApprovalQueuePage />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />

            {/* Regional Admin Portal */}
            <Route
              path="/regional"
              element={
                <ProtectedRoute allowedRoles={[Role.REGIONAL_ADMIN]}>
                  <DesktopPortalLayout
                    portalTitle="Regional Admin Portal"
                    navItems={REGIONAL_NAV}
                  >
                    <WorkshopListPanel
                      title="Regional Workshop Enrolment Overview"
                      detailBasePath="/regional/workshops"
                    />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/regional/workshops/:id"
              element={
                <ProtectedRoute allowedRoles={[Role.REGIONAL_ADMIN]}>
                  <DesktopPortalLayout
                    portalTitle="Regional Admin Portal"
                    navItems={REGIONAL_NAV}
                  >
                    <WorkshopDetailPage />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/regional/applications"
              element={
                <ProtectedRoute allowedRoles={[Role.REGIONAL_ADMIN]}>
                  <DesktopPortalLayout
                    portalTitle="Regional Admin Portal"
                    navItems={REGIONAL_NAV}
                  >
                    <OnboardingApprovalQueuePage />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/regional/requests"
              element={
                <ProtectedRoute allowedRoles={[Role.REGIONAL_ADMIN]}>
                  <DesktopPortalLayout
                    portalTitle="Regional Admin Portal"
                    navItems={REGIONAL_NAV}
                  >
                    <RegionalReviewQueue />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/regional/requests/:id"
              element={
                <ProtectedRoute allowedRoles={[Role.REGIONAL_ADMIN]}>
                  <DesktopPortalLayout
                    portalTitle="Regional Admin Portal"
                    navItems={REGIONAL_NAV}
                  >
                    <RegionalRequestDetail />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/regional/budgets"
              element={
                <ProtectedRoute allowedRoles={[Role.REGIONAL_ADMIN]}>
                  <DesktopPortalLayout
                    portalTitle="Regional Admin Portal"
                    navItems={REGIONAL_NAV}
                  >
                    <RegionalBudgetDashboard />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/regional/procurement"
              element={
                <ProtectedRoute allowedRoles={[Role.REGIONAL_ADMIN]}>
                  <DesktopPortalLayout
                    portalTitle="Regional Admin Portal"
                    navItems={REGIONAL_NAV}
                  >
                    <RegionalProcurementPortal />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/regional/advocacy"
              element={
                <ProtectedRoute allowedRoles={[Role.REGIONAL_ADMIN]}>
                  <DesktopPortalLayout
                    portalTitle="Regional Admin Portal"
                    navItems={REGIONAL_NAV}
                  >
                    <AdminAdvocacyPortal />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/regional/intelligence"
              element={
                <ProtectedRoute allowedRoles={[Role.REGIONAL_ADMIN]}>
                  <DesktopPortalLayout
                    portalTitle="Regional Admin Portal"
                    navItems={REGIONAL_NAV}
                  >
                    <IntelligenceDashboard />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/regional/support"
              element={
                <ProtectedRoute allowedRoles={[Role.REGIONAL_ADMIN]}>
                  <DesktopPortalLayout
                    portalTitle="Regional Admin Portal"
                    navItems={REGIONAL_NAV}
                  >
                    <SupportCenterView canResolve />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />

            {/* Distributor & National Admin Shells */}
            <Route
              path="/distributor/*"
              element={
                <ProtectedRoute allowedRoles={[Role.DISTRIBUTOR]}>
                  <DesktopPortalLayout
                    portalTitle="Distributor Logistics Portal"
                    navItems={DISTRIBUTOR_NAV}
                  >
                    <DistributorPortal />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/applications"
              element={
                <ProtectedRoute allowedRoles={[Role.NATIONAL_ADMIN]}>
                  <DesktopPortalLayout
                    portalTitle="National Admin Portal"
                    navItems={ADMIN_NAV}
                  >
                    <OnboardingApprovalQueuePage />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/advocacy"
              element={
                <ProtectedRoute allowedRoles={[Role.NATIONAL_ADMIN]}>
                  <DesktopPortalLayout
                    portalTitle="National Admin Portal"
                    navItems={ADMIN_NAV}
                  >
                    <AdminAdvocacyPortal />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/intelligence"
              element={
                <ProtectedRoute allowedRoles={[Role.NATIONAL_ADMIN]}>
                  <DesktopPortalLayout
                    portalTitle="National Admin Portal"
                    navItems={ADMIN_NAV}
                  >
                    <IntelligenceDashboard />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/*"
              element={
                <ProtectedRoute allowedRoles={[Role.NATIONAL_ADMIN]}>
                  <DesktopPortalLayout
                    portalTitle="National Admin Portal"
                    navItems={ADMIN_NAV}
                  >
                    <NationalAdminPortal />
                  </DesktopPortalLayout>
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
