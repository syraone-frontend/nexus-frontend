import { useEffect } from 'react';
import useAuthStore from '../store/authStore';

export function useAuth() {
  const { user, token, isLoading, error, login, logout, fetchUser } = useAuthStore();

  useEffect(() => {
    if (token && !user) {
      fetchUser();
    }
  }, [token, user, fetchUser]);

  return { user, token, isLoading, error, login, logout, fetchUser, isAuthenticated: !!token };
}
