"use client";

import FavoritesLibrary from "@/components/ui/favorites-library";

export default function SavePage() {
  return (
    <main className="min-h-screen bg-[#eeece5] px-4 py-12 sm:px-6 sm:py-16">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-700">
            Thư viện cá nhân
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">
            Sách yêu thích
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">
            Những cuốn sách bạn đã lưu sẽ được giữ trong tài khoản để dễ dàng
            tìm đọc lại.
          </p>
        </header>

        <FavoritesLibrary />
      </div>
    </main>
  );
}