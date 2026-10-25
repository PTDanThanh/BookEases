"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/use-auth";

export default function StandardNav() {
  const { user, logout } = useAuth();
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
      <nav aria-label="Điều hướng chính" className="mx-auto flex min-h-16 max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <Link href="/home" className="text-xl font-bold text-emerald-800">BookEase</Link>
        <div className="flex flex-wrap items-center gap-1 text-sm sm:gap-3">
          <Link className="rounded-lg px-3 py-3 hover:bg-slate-100 focus-visible:outline-2" href="/home">Sách</Link>
          <Link className="rounded-lg px-3 py-3 hover:bg-slate-100 focus-visible:outline-2" href="/save">Đã lưu</Link>
          <Link className="rounded-lg px-3 py-3 hover:bg-slate-100 focus-visible:outline-2" href="/preferences">Sở thích</Link>
          {user ? <button type="button" className="rounded-lg px-3 py-3 hover:bg-slate-100" onClick={() => void logout()}>Đăng xuất</button> : <Link className="rounded-lg px-3 py-3" href="/login">Đăng nhập</Link>}
        </div>
      </nav>
    </header>
  );
}
