import { Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import { canAccess } from '@/routes/routeAccess';

/**
 * `routePath` checks the user against ROUTE_ROLES (routes/routeAccess.js);
 * `allowedRoles` is an explicit list for one-off guards.
 */
export default function ProtectedRoute({ children, allowedRoles, routePath }) {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Still loading user data
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  // Check role if specified
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }
  if (routePath && !canAccess(user.role, routePath)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
}
