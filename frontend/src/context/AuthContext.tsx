"use client";

import { useRouter } from "next/navigation";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export const AUTH_TOKEN_KEY = "medico_auth_token_v1";
export const AUTH_USER_KEY = "medico_auth_user_v1";

export type AuthUser = {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  role: "PATIENT" | "DOCTOR" | "ADMIN";
};

export type AuthModalMode = "signin" | "signup";
export type AuthRoleOption = "PATIENT" | "DOCTOR" | "ADMIN";

interface OpenModalOptions {
  mode?: AuthModalMode;
  role?: AuthRoleOption;
  reason?: string;
  onSuccess?: () => void;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  ready: boolean;
  modalOpen: boolean;
  modalMode: AuthModalMode;
  modalRole: AuthRoleOption;
  modalReason: string | null;
  setModalMode: (mode: AuthModalMode) => void;
  setModalRole: (role: AuthRoleOption) => void;
  openAuthModal: (options?: OpenModalOptions) => void;
  closeAuthModal: () => void;
  loginWithEmail: (
    email: string,
    password: string,
    expectedRole?: AuthRoleOption
  ) => Promise<void>;
  signupPatient: (payload: {
    full_name: string;
    email: string;
    phone?: string;
    password: string;
  }) => Promise<void>;
  updateLocalUserName: (fullName: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState<boolean>(false);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<AuthModalMode>("signin");
  const [modalRole, setModalRole] = useState<AuthRoleOption>("PATIENT");
  const [modalReason, setModalReason] = useState<string | null>(null);
  const pendingCallbackRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    try {
      const savedToken = window.localStorage.getItem(AUTH_TOKEN_KEY);
      const savedUserRaw = window.localStorage.getItem(AUTH_USER_KEY);
      if (savedToken && savedUserRaw) {
        setToken(savedToken);
        setUser(JSON.parse(savedUserRaw) as AuthUser);
      }
    } catch {
      // Ignore storage errors
    } finally {
      setReady(true);
    }
  }, []);

  const persistSession = useCallback((nextToken: string, nextUser: AuthUser) => {
    setToken(nextToken);
    setUser(nextUser);
    try {
      window.localStorage.setItem(AUTH_TOKEN_KEY, nextToken);
      window.localStorage.setItem(AUTH_USER_KEY, JSON.stringify(nextUser));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const openAuthModal = useCallback((options?: OpenModalOptions) => {
    const nextRole = options?.role ?? "PATIENT";
    setModalRole(nextRole);
    setModalMode(
      nextRole === "PATIENT" ? (options?.mode ?? "signin") : "signin"
    );
    setModalReason(options?.reason ?? null);
    pendingCallbackRef.current = options?.onSuccess ?? null;
    setModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setModalOpen(false);
    setModalReason(null);
    pendingCallbackRef.current = null;
  }, []);

  const completeAuth = useCallback(
    (nextToken: string, nextUser: AuthUser) => {
      persistSession(nextToken, nextUser);
      const cb = pendingCallbackRef.current;
      pendingCallbackRef.current = null;
      setModalOpen(false);
      setModalReason(null);
      if (cb) {
        cb();
      } else if (nextUser.role === "ADMIN") {
        router.push("/admin");
      } else if (nextUser.role === "DOCTOR") {
        router.push("/doctor");
      }
    },
    [persistSession, router]
  );

  const loginWithEmail = useCallback(
    async (
      email: string,
      password: string,
      expectedRole?: AuthRoleOption
    ) => {
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          expected_role: expectedRole ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          typeof data?.detail === "string"
            ? data.detail
            : "Sign in failed. Please check your credentials."
        );
      }
      completeAuth(data.access_token, data.user);
    },
    [completeAuth]
  );

  const signupPatient = useCallback(
    async (payload: {
      full_name: string;
      email: string;
      phone?: string;
      password: string;
    }) => {
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          typeof data?.detail === "string"
            ? data.detail
            : "Could not create account."
        );
      }
      completeAuth(data.access_token, data.user);
    },
    [completeAuth]
  );

  const updateLocalUserName = useCallback((fullName: string) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, full_name: fullName };
      try {
        window.localStorage.setItem(AUTH_USER_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    try {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
      window.localStorage.removeItem(AUTH_USER_KEY);
    } catch {
      // Ignore
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        ready,
        modalOpen,
        modalMode,
        modalRole,
        modalReason,
        setModalMode,
        setModalRole,
        openAuthModal,
        closeAuthModal,
        loginWithEmail,
        signupPatient,
        updateLocalUserName,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
