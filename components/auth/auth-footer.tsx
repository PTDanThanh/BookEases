"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AuthMode } from "./lib/auth-form-config";

// [TÁCH] Điều hướng footer không đổi; giữ kiểm tra next cùng origin.
function getSafeReturnTo() {
    const requestedDestination = new URLSearchParams(window.location.search).get("next");
    if (!requestedDestination?.startsWith("/") || requestedDestination.startsWith("//")) return null;
    const target = new URL(requestedDestination, window.location.origin);
    return target.origin === window.location.origin ? `${target.pathname}${target.search}${target.hash}` : null;
}
export function AuthFooter({ mode, done, researchActive, pendingStart }: { mode: AuthMode; done: boolean; researchActive: boolean; pendingStart: boolean }) {
    const router = useRouter();
    return (
        <footer className="mt-6 border-t border-slate-100 pt-5 text-center">
            {!done && !researchActive && !pendingStart && (
                <p className=" text-[12px] md:text-sm text-slate-600">
                    {mode === "login"
                        ? "Bạn chưa có tài khoản? "
                        : "Bạn đã có tài khoản? "}
                    <Link
                        href={mode === "login" ? "/register" : "/login"}
                        onClick={(event) => {
                            const returnTo = getSafeReturnTo();
                            if (!returnTo) return;
                            event.preventDefault();
                            router.push(
                                `${mode === "login" ? "/register" : "/login"}?next=${encodeURIComponent(returnTo)}`,
                            );
                        }}
                        className="font-semibold text-emerald-700 hover:underline"
                    >
                        {mode === "login" ? "Đăng ký" : "Đăng nhập"}
                    </Link>
                </p>
            )}
            <Link
                href="/"
                className="inline-flex min-h-8 items-center justify-center rounded-xl px-4 text-[12px] md:text-sm  text-emerald-900 hover:underline"
            >
                Quay lại trang chủ
            </Link>
        </footer>
    );
}
