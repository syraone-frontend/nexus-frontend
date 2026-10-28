import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import { canAccess } from '@/routes/routeAccess';

/**
 * `routePath` checks the user against ROUTE_ROLES (routes/routeAccess.js);
 * `allowedRoles` is an explicit list for one-off guards.
 */
export default function ProtectedRoute({ children, allowedRoles, routePath }) {
  const { isAuthenticated, user, userLoadError, fetchUser } = useAuth();
  const { t } = useTranslation('auth');

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Loading the user failed without ending the session (network error, 5xx)
  if (!user && userLoadError) {
    return (
      <div role="alert" className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-[var(--text-secondary)]">{t('session.loadFailed')}</p>
        <button
          type="button"
          onClick={() => fetchUser()}
          className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white font-medium"
        >
          {t('session.retry')}
        </button>
      </div>
    );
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
