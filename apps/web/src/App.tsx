import React from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Role } from '@udaan/shared';
import { AuthProvider, useAuth } from './app/AuthContext';
import {
  LoadingState,
  PermissionDeniedState,
} from './components/StateViews';
import { LandingPage } from './features/public/LandingPage';
import { LoginPage } from './features/auth/LoginPage';
import { RoleHomePage } from './features/portals/RoleHomePage';

const queryClient = new QueryClient();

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

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />

            <Route
              path="/m/*"
              element={
                <ProtectedRoute allowedRoles={[Role.MECHANIC]}>
                  <RoleHomePage portalTitle="Mechanic Portal" isMechanic />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dealer/*"
              element={
                <ProtectedRoute allowedRoles={[Role.DEALER]}>
                  <RoleHomePage portalTitle="Dealer Hub Portal" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/field/*"
              element={
                <ProtectedRoute allowedRoles={[Role.FIELD_REP]}>
                  <RoleHomePage portalTitle="Field Representative Portal" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/distributor/*"
              element={
                <ProtectedRoute allowedRoles={[Role.DISTRIBUTOR]}>
                  <RoleHomePage portalTitle="Distributor Logistics Portal" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/regional/*"
              element={
                <ProtectedRoute allowedRoles={[Role.REGIONAL_ADMIN]}>
                  <RoleHomePage portalTitle="Regional Admin Portal" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/*"
              element={
                <ProtectedRoute allowedRoles={[Role.NATIONAL_ADMIN]}>
                  <RoleHomePage portalTitle="National Admin Portal" />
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
