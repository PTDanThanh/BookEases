"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import axios from "axios";
import { BookOpen, Heart, Trash2 } from "lucide-react";
import { api } from "@/lib/axios";
import { useAuth } from "@/hooks/use-auth";

interface FavoriteBook {
  _id: string;
  slug: string;
  title: string;
  author: string;
  coverImage: string;
  description?: string;
  categories?: string[];
}

interface FavoritesResponse {
  success?: boolean;
  message?: string;
  data?: FavoriteBook[];
}

export default function FavoritesLibrary() {
  const { user, loading: isAuthLoading } = useAuth();

  if (isAuthLoading) {
    return (
      <p role="status" className="py-12 text-center text-slate-600">
        Đang kiểm tra phiên đăng nhập...
      </p>
    );
  }

  if (!user) return <LoginPrompt />;

  return <FavoritesList key={user.id} />;
}

function LoginPrompt() {
  return (
    <div className="rounded-3xl border border-emerald-100 bg-white p-8 text-center shadow-sm sm:p-12">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
        <Heart aria-hidden="true" className="h-7 w-7" />
      </div>
      <h2 className="mt-5 text-xl font-bold text-slate-900">
        Đăng nhập để xem thư viện riêng
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
        Sách yêu thích được lưu theo tài khoản để bạn có thể tìm lại bất cứ lúc nào.
      </p>
      <Link
        href="/login?next=%2Fsave"
        className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-emerald-700 px-6 py-2.5 font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
      >
        Đăng nhập
      </Link>
    </div>
  );
}

function FavoritesList() {
  const [books, setBooks] = useState<FavoriteBook[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [requiresLogin, setRequiresLogin] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadFavorites() {
      try {
        const response = await api.get<FavoritesResponse>("/favorites", {
          signal: controller.signal,
        });
        setBooks(response.data.data ?? []);
      } catch (cause) {
        if (axios.isCancel(cause)) {
          return;
        }
        if (
          axios.isAxiosError<FavoritesResponse>(cause) &&
          cause.response?.status === 401
        ) {
          setRequiresLogin(true);
        } else {
          setError(
            axios.isAxiosError<FavoritesResponse>(cause)
              ? cause.response?.data?.message ||
                "Không thể tải sách yêu thích."
              : cause instanceof Error
                ? cause.message
                : "Không thể tải sách yêu thích.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    void loadFavorites();
    return () => controller.abort();
  }, []);

  async function removeFavorite(book: FavoriteBook) {
    if (removingId) return;

    setError("");
    setRemovingId(book._id);

    try {
      await api.delete(`/favorites/${book._id}`);

      setBooks((current) => current.filter((item) => item._id !== book._id));
    } catch (cause) {
      if (
        axios.isAxiosError<FavoritesResponse>(cause) &&
        cause.response?.status === 401
      ) {
        setRequiresLogin(true);
      } else {
        setError(
          axios.isAxiosError<FavoritesResponse>(cause)
            ? cause.response?.data?.message || "Không thể bỏ lưu sách."
            : cause instanceof Error
              ? cause.message
              : "Không thể bỏ lưu sách.",
        );
      }
    } finally {
      setRemovingId(null);
    }
  }

  if (requiresLogin) {
    return <LoginPrompt />;
  }

  if (isLoading) {
    return (
      <p role="status" className="py-12 text-center text-slate-600">
        Đang tải sách yêu thích...
      </p>
    );
  }

  return (
    <div>
      {error && (
        <p
          role="alert"
          className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </p>
      )}

      {books.length === 0 ? (
        <div className="rounded-3xl border border-emerald-100 bg-white p-8 text-center shadow-sm sm:p-12">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <BookOpen aria-hidden="true" className="h-7 w-7" />
          </div>
          <h2 className="mt-5 text-xl font-bold text-slate-900">
            Thư viện yêu thích đang trống
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
            Mở trang một cuốn sách và chọn “Lưu sách” để lưu sách tại đây.
          </p>
          <Link
            href="/warehouse"
            className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-emerald-700 px-6 py-2.5 font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
          >
            Khám phá kho sách
          </Link>
        </div>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {books.map((book) => (
            <li
              key={book._id}
              className="overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-sm"
            >
              <Link
                href={`/books/${book.slug}`}
                className="group block focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-700"
              >
                <div className="relative aspect-[3/2] overflow-hidden bg-emerald-50">
                  <Image
                    src={book.coverImage}
                    alt={`Bìa sách ${book.title}`}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover transition duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="p-5">
                  <h2 className="line-clamp-2 text-lg font-bold text-slate-900 group-hover:text-emerald-800">
                    {book.title}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Tác giả: {book.author}
                  </p>
                  {book.description && (
                    <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-600">
                      {book.description}
                    </p>
                  )}
                </div>
              </Link>
              <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-4">
                <Link
                  href={`/books/${book.slug}`}
                  className="text-sm font-semibold text-emerald-800 hover:underline"
                >
                  Xem thông tin sách
                </Link>
                <button
                  type="button"
                  onClick={() => void removeFavorite(book)}
                  disabled={removingId !== null}
                  aria-label={`Bỏ ${book.title} khỏi sách yêu thích`}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700 disabled:cursor-wait disabled:opacity-60"
                >
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                  {removingId === book._id ? "Đang bỏ..." : "Bỏ lưu"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
