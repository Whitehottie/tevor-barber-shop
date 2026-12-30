import React from 'react';
import { Navigate } from 'react-router-dom';
import { useApp, UserRole } from '../data/store';
import { dashboardPathForRole } from '../lib/routing';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export function ProtectedRoute({
  children,
  allowedRoles
}: ProtectedRouteProps) {
  const { currentUser, authReady } = useApp();

  if (!authReady) {
    return (
      <div role="status" className="grid min-h-screen place-items-center text-slate-600">
        Loading...
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/signin" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    return <Navigate to={dashboardPathForRole(currentUser.role)} replace />;
  }

  return <>{children}</>;
}
