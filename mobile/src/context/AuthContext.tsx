import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { demoUser } from '@/api/demoData';
import { authService } from '@/api/services';
import type { User } from '@/types/domain';

interface AuthContextValue {
  user: User | null;
  isDemoMode: boolean;
  isBusy: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  enterDemoMode: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(demoUser);
  const [isDemoMode, setIsDemoMode] = useState(true);
  const [isBusy, setIsBusy] = useState(false);

  const signIn = useCallback(async (email: string, password: string) => {
    setIsBusy(true);
    try {
      const result = await authService.signIn(email, password);
      setUser(result.user);
      setIsDemoMode(result.isDemo);
    } finally {
      setIsBusy(false);
    }
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    setIsBusy(true);
    try {
      const result = await authService.signUp(name, email, password);
      setUser(result.user);
      setIsDemoMode(result.isDemo);
    } finally {
      setIsBusy(false);
    }
  }, []);

  const enterDemoMode = useCallback(() => {
    setUser(demoUser);
    setIsDemoMode(true);
  }, []);

  const signOut = useCallback(async () => {
    setIsBusy(true);
    try {
      await authService.signOut();
      setUser(null);
    } finally {
      setIsBusy(false);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isDemoMode,
      isBusy,
      signIn,
      signUp,
      enterDemoMode,
      signOut,
    }),
    [user, isDemoMode, isBusy, signIn, signUp, enterDemoMode, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
