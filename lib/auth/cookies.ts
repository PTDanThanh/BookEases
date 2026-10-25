import type { NextResponse } from "next/server";
import { ACCESS_SECONDS, REFRESH_SECONDS } from "./tokens";
export const ACCESS_COOKIE = "be_access";
export const REFRESH_COOKIE = "be_refresh";
const base = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
};
export function setAuthCookies(
  response: NextResponse,
  access: string,
  refresh: string,
) {
  response.cookies.set(ACCESS_COOKIE, access, {
    ...base,
    path: "/",
    maxAge: ACCESS_SECONDS,
  });
  response.cookies.set(REFRESH_COOKIE, refresh, {
    ...base,
    path: "/api/auth",
    maxAge: REFRESH_SECONDS,
  });
}
export function clearAuthCookies(response: NextResponse) {
  response.cookies.set(ACCESS_COOKIE, "", { ...base, path: "/", maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, "", {
    ...base,
    path: "/api/auth",
    maxAge: 0,
  });
}
