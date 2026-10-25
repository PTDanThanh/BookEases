"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { LogOut } from "lucide-react";


interface HeaderProps {
  setIsOpenSidebar: (isOpen: boolean) => void;
}

const navItems = [
  { label: "Trang chủ", href: "/" },
  { label: "Kho sách", href: "/warehouse" },

  { label: "Lưu trữ", href: "/save" },
];



export default function Header({ setIsOpenSidebar }: HeaderProps) {

  const pathname = usePathname();
  //hiệu ứng gương
  const [hoveredAuth, setHoveredAuth] = useState<"login" | "sign-up" | null>(null);

  const { user, loading, logout } = useAuth();

  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const router = useRouter();

  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);
    setLogoutError("");

    try {
      await logout();
      router.replace("/");
      router.refresh();
    } catch (error) {
      console.error("Lỗi khi đăng xuất:", error);
      setLogoutError("Đăng xuất thất bại. Vui lòng thử lại.");
    } finally {
      setLoggingOut(false);
    }
  }



  return (
    <header className="sticky top-3 z-100 mx-auto w-full max-w-[1500px] rounded-full border border-emerald-100 bg-white/60 shadow-sm backdrop-blur-md">
      <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-3 px-3 py-1 sm:px-5 lg:px-7">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsOpenSidebar(true)}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 shadow-sm transition hover:border-emerald-200 hover:text-emerald-700 lg:hidden"
            aria-label="Mở menu"
          >
            ☰
          </button>

          <Link href="/" className="flex items-center gap-3">
            <div className="relative h-11 w-11 shrink-0 overflow-hidden md:h-14 md:w-14">
              <Image
                src="/logoBE.png"
                alt="Logo Book Ease"
                fill
                className="h-full w-full object-contain"
                priority
              />
            </div>

            <div>
              <p className="text-2xl font-bold tracking-tight">
                <span className="text-slate-900 [text-shadow:0_1px_0_rgba(255,255,255,0.8),0_3px_8px_rgba(15,23,42,0.25)]">Book</span>{" "}
                <span className="bg-linear-to-r from-emerald-600 to-green-500 bg-clip-text text-transparent drop-shadow-[0_2px_2px_rgba(5,150,105,0.25)]">
                  Ease
                </span>
              </p>

              <p className="mt-0.5 whitespace-nowrap text-[8px] leading-tight uppercase tracking-[0.04em] text-slate-500 sm:text-[10px] sm:tracking-[0.12em] md:text-[11px] md:tracking-[0.18em]">
                Thư viện đọc sách
              </p>
            </div>
          </Link>
        </div>

        <nav className="hidden items-center gap-10 md:flex">
          {navItems.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === item.href
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={[
                  "group relative rounded-full px-4 py-2",
                  "text-[18px] font-medium",
                  "focus-visible:outline-none",
                  "transition-colors duration-300",
                  isActive
                    ? "text-emerald-900"
                    : "text-slate-600",
                ].join(" ")}
              >
                <span
                  aria-hidden="true"
                  className={[
                    "absolute inset-0 rounded-full",
                    "bg-white/35 backdrop-blur-md",
                    "shadow-[inset_0_1px_1px_rgba(255,255,255,0.8),0_4px_12px_rgba(5,150,105,0.15)]",
                    "transition-all duration-300",
                    isActive
                      ? "scale-100 opacity-100"
                      : "scale-50 opacity-0 group-hover:scale-100 group-hover:opacity-50",
                  ].join(" ")}
                />

                <span
                  className={[
                    "relative z-10 transition-colors duration-300",
                    "group-hover:text-emerald-900",
                    "group-focus-visible:text-emerald-900",
                    isActive
                      ? "font-semibold text-emerald-900"
                      : "text-slate-600",
                  ].join(" ")}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        {loading ? (
          <div
            role="status"
            aria-label="Đang tải tài khoản"
            className="h-10 w-10 animate-pulse rounded-full bg-emerald-100"
          />
        ) : user ? (
          <div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                aria-label="Đăng xuất"
                title="Đăng xuất"
                className="cursor-pointer inline-flex min-h-10 items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-slate-600 transition  hover:text-emerald-600"
              >

                <span className="hidden sm:inline">
                  {loggingOut ? "Đang đăng xuất…" : "Đăng xuất"}
                </span>
                {/* <LogOut size={18} aria-hidden="true" /> */}
              </button>
              {/* Đường kẻ dọc màu đen */}
              <span
                aria-hidden="true"
                className="h-5 w-px shrink-0 bg-black"
              />

              <span className="hidden max-w-40 truncate text-sm font-medium text-emerald-950 sm:block">
                {user.fullName}
              </span>
              <div
                title={user.fullName}
                aria-label={`Ảnh đại diện của ${user.fullName}`}
                role="img"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-100 text-sm font-bold text-emerald-800"
              >
                {user.fullName?.trim().split(/\s+/).pop()?.charAt(0).toUpperCase() ||
                  "U"}
              </div>
            </div>

            {logoutError && (
              <p role="alert" className="mt-2 text-xs text-red-600">
                {logoutError}
              </p>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-xl px-4 py-2 text-sm font-medium text-emerald-800 transition hover:bg-emerald-50"
            >
              Đăng nhập
            </Link>

            <Link
              href="/register"
              className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
            >
              Đăng ký
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
