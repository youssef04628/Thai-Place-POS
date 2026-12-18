// AuthContext.jsx - Replaces Base44 auth with localStorage-based PIN auth
import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

const ADMIN_PIN = '0000'; // Default manager PIN - change this!
const AUTH_KEY = 'thaiplace_auth';

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(false);
  const [authError, setAuthError] = useState(null);

  useEffect(() => {
    // Check if already logged in
    try {
      const saved = localStorage.getItem(AUTH_KEY);
      if (saved) setCurrentUser(JSON.parse(saved));
    } catch {}
    setIsLoadingAuth(false);
  }, []);

  const login = async (email, password) => {
    // Simple credential check - customize as needed
    if (email === 'admin@thaiplace.com' && password === ADMIN_PIN) {
      const user = { email, role: 'admin', full_name: 'Admin' };
      localStorage.setItem(AUTH_KEY, JSON.stringify(user));
      setCurrentUser(user);
      setAuthError(null);
      return user;
    }
    throw new Error('Invalid credentials');
  };

  const loginWithPin = async (staffMember) => {
    // Called after PIN verified in StaffLogin
    const user = {
      email: staffMember.name + '@thaiplace.local',
      role: staffMember.role,
      full_name: staffMember.name,
      staffId: staffMember.id,
    };
    localStorage.setItem(AUTH_KEY, JSON.stringify(user));
    setCurrentUser(user);
    setAuthError(null);
    return user;
  };

  const logout = () => {
    localStorage.removeItem(AUTH_KEY);
    setCurrentUser(null);
  };

  const navigateToLogin = () => {
    logout();
    window.location.href = '/';
  };

  const register = async (data) => {
    // For local use, just auto-login
    const user = { email: data.email, role: 'user', full_name: data.full_name || data.email };
    localStorage.setItem(AUTH_KEY, JSON.stringify(user));
    setCurrentUser(user);
    return user;
  };

  return (
    <AuthContext.Provider value={{
      currentUser,
      isLoadingAuth,
      isLoadingPublicSettings,
      authError,
      login,
      loginWithPin,
      logout,
      register,
      navigateToLogin,
      isAuthenticated: !!currentUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
