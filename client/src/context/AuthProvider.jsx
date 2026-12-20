
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthContext } from './auth-context';
import { AUTH_LOGOUT_EVENT, tokenStore } from '../api/client';
import { fetchMe, loginUser, registerUser } from '../api/auth';

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  // Check a stored token when the app first loads.
  const [loading, setLoading] = useState(() => Boolean(tokenStore.get()));

  useEffect(() => {
    if (!tokenStore.get()) return undefined;

    let active = true;

    fetchMe()
      .then((u) => {
        if (active) setUser(u);
      })
      .catch((error) => {
        // Clear the token only when the server rejects authentication.
        // Network errors and server errors should not destroy a valid token.
        if (error?.response?.status === 401) {
          tokenStore.clear();
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Listen for invalid or expired sessions reported by the API client.
  useEffect(() => {
    const onLogout = () => setUser(null);

    window.addEventListener(AUTH_LOGOUT_EVENT, onLogout);

    return () => {
      window.removeEventListener(AUTH_LOGOUT_EVENT, onLogout);
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await loginUser(credentials);

    tokenStore.set(data.token);
    setUser(data.user);

    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await registerUser(payload);

    tokenStore.set(data.token);
    setUser(data.user);

    return data.user;
  }, []);

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      logout,
    }),
    [user, loading, login, register, logout]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
