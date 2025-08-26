// src/contexts/AuthContext.tsx
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { login, register, logout } from "@/api/auth";
import { getSession, JwtSession, saveSession } from "@/lib/authClient";

type AuthContextValue = {
  user: JwtSession["user"];
  session: JwtSession | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, firstName?: string, lastName?: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<JwtSession | null>(null);
  const [loading, setLoading] = useState(true);

  // Bootstrap from localStorage
  useEffect(() => {
    const boot = getSession();
    if (boot.access && boot.user) {
      setSession(boot);
    } else {
      setSession(null);
    }
    setLoading(false);
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await login(email, password);
    if (!error) {
      const s = getSession();
      setSession(s.access && s.user ? s : null);
    }
    return { error: error ?? null };
  };

  // Keeping signature compatible with your Auth form (you can ignore names if you don't collect them)
  const signUp = async (email: string, password: string, firstName = "", lastName = "") => {
    const { error } = await register(email, password, firstName, lastName);
    // Do NOT auto-login by default (Swagger doesn't show tokens on register).
    return { error: error ?? null };
  };

  const signOut = async () => {
    await logout();
    setSession(null);
  };

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      session,
      loading,
      signIn,
      signUp,
      signOut,
    }),
    [session, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
