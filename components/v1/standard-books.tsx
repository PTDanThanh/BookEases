"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import FavoriteBookButton from "@/components/ui/favorite-book-button";

type Book = { _id: string; title: string; slug: string; author?: string; coverImage?: string; categories?: string[] };
type ApiResponse = { success?: boolean; data?: Book[]; message?: string };

export default function StandardBooks() {
  const [books, setBooks] = useState<Book[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true); setError("");
      try {
        const response = await fetch("/api/books", { signal: controller.signal, cache: "no-store" });
        const payload = (await response.json()) as ApiResponse;
        if (!response.ok || !payload.success || !Array.isArray(payload.data)) throw new Error(payload.message || "Không tải được sách.");
        setBooks(payload.data);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Không tải được sách.");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    return () => controller.abort();
  }, [retry]);

  const categories = useMemo(() => [...new Set(books.flatMap(book => book.categories ?? []))].sort((a, b) => a.localeCompare(b, "vi")), [books]);
  const visible = useMemo(() => books.filter(book => {
    const needle = query.trim().toLocaleLowerCase("vi");
    const matchesText = !needle || `${book.title} ${book.author ?? ""}`.toLocaleLowerCase("vi").includes(needle);
    return matchesText && (!category || book.categories?.includes(category));
  }), [books, query, category]);

  return (
    <main className="mx-auto min-h-[70vh] max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Danh sách</h1>
      <p className="mt-2 text-base text-slate-600">Chọn một cuốn sách bạn quan tâm.</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
        <label className="block text-sm font-medium text-slate-700">Tìm sách
          <input aria-label="Tìm theo tên sách hoặc tác giả" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Nhập tên sách hoặc tác giả" className="mt-1 block min-h-12 w-full rounded-lg border border-slate-300 bg-white px-4 text-base focus-visible:outline-2 focus-visible:outline-emerald-700" />
        </label>
        <label className="block text-sm font-medium text-slate-700">Thể loại (không bắt buộc)
          <select value={category} onChange={event => setCategory(event.target.value)} className="mt-1 block min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3 text-base focus-visible:outline-2 focus-visible:outline-emerald-700">
            <option value="">Tất cả thể loại</option>
            {categories.map(item => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
      </div>
      {loading ? <p role="status" className="mt-8">Đang tải danh sách sách...</p> : error ? (
        <div role="alert" className="mt-8 space-y-3"><p className="text-red-700">{error}</p><button className="min-h-12 rounded-lg border px-5" onClick={() => setRetry(n => n + 1)}>Tải lại</button></div>
      ) : <>
        <p role="status" className="mt-5 text-sm text-slate-600">Hiển thị {visible.length} cuốn sách</p>
        {visible.length === 0 ? <p className="mt-6">Không tìm thấy sách phù hợp.</p> : (
          <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map(book => <li key={book._id} className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-4">
              <Link href={`/books/${encodeURIComponent(book.slug)}`} className="group flex flex-1 items-start gap-3 focus-visible:outline-2 focus-visible:outline-emerald-700">
                <div className="flex h-28 w-20 shrink-0 items-center justify-center overflow-hidden rounded bg-slate-100 text-xs text-slate-500">
                  {book.coverImage ? <img src={book.coverImage} alt={`Bìa sách ${book.title}`} loading="lazy" className="h-full w-full object-cover" /> : "Chưa có bìa"}
                </div>
                <div className="min-w-0"><h2 className="break-words font-semibold text-slate-900 group-hover:underline">{book.title}</h2><p className="mt-1 text-sm text-slate-600">{book.author || "Chưa rõ tác giả"}</p><span className="mt-2 inline-block text-sm text-emerald-800">Xem sách →</span></div>
              </Link>
              <div className="mt-4 border-t border-slate-100 pt-3"><FavoriteBookButton bookId={book._id} /></div>
            </li>)}
          </ul>
        )}
      </>}
    </main>
  );
}
