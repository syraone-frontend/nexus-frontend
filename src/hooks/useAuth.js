import { useEffect } from 'react';
import useAuthStore from '../store/authStore';

export function useAuth() {
  const { user, token, isLoading, error, userLoadError, login, logout, fetchUser } = useAuthStore();

  useEffect(() => {
    // After a failed load, wait for an explicit retry instead of refetching
    // from every component that mounts.
    if (token && !user && !userLoadError) {
      fetchUser();
    }
  }, [token, user, userLoadError, fetchUser]);

  return { user, token, isLoading, error, userLoadError, login, logout, fetchUser, isAuthenticated: !!token };
}
