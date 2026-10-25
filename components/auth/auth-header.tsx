import Link from "next/link";
import { BookOpen } from "lucide-react";
import type { AuthMode } from "./lib/auth-form-config";

// [SỬA] Responsive cho mobile, tablet và desktop
// [GIỮ] Logic mode và showIntro
export function AuthHeader({
    mode,
    showIntro,
}: {
    mode: AuthMode;
    showIntro: boolean;
}) {
    return (
        <header className="w-full px-2 text-center sm:px-4">

            {/* [SỬA] Logo nhỏ gọn trên mobile */}
            <Link
                href="/"
                aria-label="BookEase — Trang chủ"
                className="
                    mx-auto flex h-12 w-12
                    items-center justify-center
                    rounded-xl bg-emerald-50 text-emerald-700
                    transition-colors hover:bg-emerald-100
                    sm:h-14 sm:w-14 sm:rounded-2xl
                "
            >
                <BookOpen
                    aria-hidden="true"
                    className="h-6 w-6 sm:h-7 sm:w-7"
                />
            </Link>

            {/* [SỬA] Khoảng cách và cỡ chữ phù hợp mobile */}
            <p
                className="
                    mt-3 text-[10px] font-semibold
                    uppercase tracking-[0.12em]
                    text-emerald-700
                    sm:mt-5 sm:text-xs sm:tracking-[0.2em]
                "
            >
                {mode === "login"
                    ? "Góc đọc của bạn"
                    : "Chào mừng đến với BookEase"}
            </p>

            {/* [SỬA] Tiêu đề co giãn theo kích thước màn hình */}
            <h1
                id="auth-title"
                className="
                    mx-auto mt-2 max-w-xl
                    text-balance text-2xl
                    font-bold leading-tight
                    text-emerald-950
                    sm:text-3xl sm:leading-snug
                "
            >
                {showIntro
                    ? "Cùng cải thiện BookEase"
                    : mode === "login"
                        ? "Chào mừng bạn trở lại"
                        : "Mở đầu một hành trình đọc"}
            </h1>

            {/* [SỬA] Mô tả dễ đọc trên màn hình nhỏ */}
            {!showIntro && (
                <p
                    className="
                        mx-auto mt-2 max-w-md
                        text-[12px] md:text-sm leading-6
                        text-slate-600
                        sm:mt-3 sm:leading-7
                    "
                >
                    {mode === "login"
                        ? "Đăng nhập để giữ những cuốn sách yêu thích trong thư viện riêng."
                        : "Tạo tài khoản để lưu những cuốn sách yêu thích."}
                </p>
            )}
        </header>
    );
}