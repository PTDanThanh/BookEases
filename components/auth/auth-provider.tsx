"use client";
import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api, rawApi } from "@/lib/axios";
import type {
  AuthUser,
  LoginInput,
  RegisterInput,
  ResearchCapability,
} from "@/types/auth";
interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  login: (
    data: LoginInput,
    research?: ResearchCapability,
    adminOnly?: boolean,
  ) => Promise<boolean | null>;
  register: (
    data: RegisterInput,
    research?: ResearchCapability,
  ) => Promise<boolean | null>;
  logout: () => Promise<void>;
}
export const AuthContext = createContext<AuthContextValue | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{ user: AuthUser }>("/auth/me");
      setUser(data.user);
      setError(null);
    } catch (e) {
      const status = (e as { response?: { status: number } }).response?.status;
      if (status === 401) setUser(null);
      else setError("Không thể kiểm tra phiên đăng nhập.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const triggerReload = () => {
      window.setTimeout(() => {
        void reload();
      }, 0);
    };

    triggerReload();

    const listener = () => {
      triggerReload();
    };

    window.addEventListener("bookease-auth-change", listener);
    return () => window.removeEventListener("bookease-auth-change", listener);
  }, [reload]);
  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    const channel = new BroadcastChannel("bookease-auth");
    channel.onmessage = () => {
      void reload();
    };
    return () => channel.close();
  }, [reload]);
  function broadcast() {
    if ("BroadcastChannel" in window) {
      const channel = new BroadcastChannel("bookease-auth");
      channel.postMessage("changed");
      channel.close();
    }
  }
  const login = useCallback(
    async (
      input: LoginInput,
      research?: ResearchCapability,
      adminOnly = false,
    ) => {
      const { data } = await rawApi.post<{
        user: AuthUser;
        researchRecorded: boolean | null;
      }>(adminOnly ? "/auth/admin-login" : "/auth/login", {
        ...input,
        research,
      });
      setUser(data.user);
      setError(null);
      broadcast();
      return data.researchRecorded ?? null;
    },
    [],
  );
  const register = useCallback(
    async (input: RegisterInput, research?: ResearchCapability) => {
      const { data } = await rawApi.post<{
        user: AuthUser;
        researchRecorded: boolean | null;
      }>("/auth/register", {
        ...input,
        research,
      });
      setUser(data.user);
      setError(null);
      broadcast();
      return data.researchRecorded ?? null;
    },
    [],
  );
  const logout = useCallback(async () => {
    await rawApi.post("/auth/logout", {});
    setUser(null);
    broadcast();
  }, []);
  const value = useMemo(
    () => ({ user, loading, error, reload, login, register, logout }),
    [user, loading, error, reload, login, register, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
