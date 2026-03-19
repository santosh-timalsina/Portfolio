"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

interface AdminContextType {
  token: string | null;
  isAuthenticated: boolean;
  login: (token: string, expiresAt: number) => void;
  logout: () => void;
  getAuthHeaders: () => Record<string, string>;
  tokenExpiry: number | null;
}

const AdminContext = createContext<AdminContextType | undefined>(undefined);

export function AdminProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [tokenExpiry, setTokenExpiry] = useState<number | null>(null);

  useEffect(() => {
    // Load token from localStorage on mount
    const savedToken = localStorage.getItem('adminToken');
    const savedExpiry = localStorage.getItem('adminTokenExpiry');
    
    if (savedToken && savedExpiry) {
      const expiry = parseInt(savedExpiry);
      if (Date.now() < expiry) {
        setToken(savedToken);
        setTokenExpiry(expiry);
      } else {
        // Expired token - cleanup
        localStorage.removeItem('adminToken');
        localStorage.removeItem('adminTokenExpiry');
      }
    }
  }, []);

  const login = (newToken: string, expiresAt: number) => {
    setToken(newToken);
    setTokenExpiry(expiresAt);
    localStorage.setItem('adminToken', newToken);
    localStorage.setItem('adminTokenExpiry', expiresAt.toString());
  };

  const logout = () => {
    setToken(null);
    setTokenExpiry(null);
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminTokenExpiry');
  };

  const getAuthHeaders = () => {
    return {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    };
  };

  const isAuthenticated = !!token && !!tokenExpiry && Date.now() < tokenExpiry;

  return (
    <AdminContext.Provider value={{ 
      token, 
      isAuthenticated, 
      login, 
      logout, 
      getAuthHeaders,
      tokenExpiry 
    }}>
      {children}
    </AdminContext.Provider>
  );
}

export const useAdmin = () => {
  const context = useContext(AdminContext);
  if (!context) {
    throw new Error('useAdmin must be used within AdminProvider');
  }
  return context;
};

