"use client";
import { useContext } from "react";
import { AuthContext } from "@/components/auth/auth-provider";
export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be inside AuthProvider");
  return auth;
}
