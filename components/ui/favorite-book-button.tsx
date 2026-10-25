"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Heart } from "lucide-react";
import axios from "axios";
import { api } from "@/lib/axios";
import { useAuth } from "@/hooks/use-auth";
import { notifyResearchDeepAction } from "@/lib/research/usability-pending";

interface FavoriteBookButtonProps {
  bookId: string;
}

interface FavoriteResponse {
  success?: boolean;
  message?: string;
  data?: {
    saved?: boolean;
  };
}

export default function FavoriteBookButton({
  bookId,
}: FavoriteBookButtonProps) {
  const pathname = usePathname();
  const { user, loading: isAuthLoading } = useAuth();

  if (isAuthLoading) {
    return (
      <button
        type="button"
        disabled
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-emerald-700 px-6 py-3 font-semibold text-emerald-800 opacity-60"
      >
        Đang tải...
      </button>
    );
  }

  if (!user) {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(pathname || "/")}`}
        title="Đăng nhập để lưu sách"
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-emerald-700 px-6 py-3 font-semibold text-emerald-800 transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
      >
        <Heart aria-hidden="true" className="h-5 w-5" />
        Lưu sách
      </Link>
    );
  }

  return (
    <FavoriteBookButtonForUser
      key={user.id}
      bookId={bookId}
      returnPath={pathname || "/"}
    />
  );
}

function FavoriteBookButtonForUser({
  bookId,
  returnPath,
}: FavoriteBookButtonProps & { returnPath: string }) {
  const [saved, setSaved] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [requiresLogin, setRequiresLogin] = useState(false);
  const [error, setError] = useState("");
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadFavorite() {
      try {
        const response = await api.get<FavoriteResponse>(
          `/favorites/${bookId}`,
          { signal: controller.signal },
        );
        setSaved(response.data.data?.saved === true);
      } catch (cause) {
        if (axios.isCancel(cause)) {
          return;
        }
        if (
          axios.isAxiosError<FavoriteResponse>(cause) &&
          cause.response?.status === 401
        ) {
          setRequiresLogin(true);
        } else {
          setError(
            axios.isAxiosError<FavoriteResponse>(cause)
              ? cause.response?.data?.message ||
              "Không thể tải trạng thái yêu thích."
              : cause instanceof Error
                ? cause.message
                : "Không thể tải trạng thái yêu thích.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    void loadFavorite();
    return () => controller.abort();
  }, [bookId]);

  async function toggleFavorite() {
    if (isSaving || isLoading) return;

    setError("");
    setJustSaved(false);
    setIsSaving(true);

    try {
      await (saved
        ? api.delete(`/favorites/${bookId}`, {
          headers: { "Content-Type": "application/json" },
          data: {},
        })
        : api.post(`/favorites/${bookId}`, {}));

      const nextSaved = !saved;
      setSaved(nextSaved);
      if (nextSaved) {
        setJustSaved(true);
        notifyResearchDeepAction("favorites");
      }
    } catch (cause) {
      if (
        axios.isAxiosError<FavoriteResponse>(cause) &&
        cause.response?.status === 401
      ) {
        setRequiresLogin(true);
      } else {
        setError(
          axios.isAxiosError<FavoriteResponse>(cause)
            ? cause.response?.data?.message ||
            "Không thể cập nhật sách yêu thích."
            : cause instanceof Error
              ? cause.message
              : "Không thể cập nhật sách yêu thích.",
        );
      }
    } finally {
      setIsSaving(false);
    }
  }

  if (requiresLogin) {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(returnPath)}`}
        title="Đăng nhập để lưu sách"
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-emerald-700 px-6 py-3 font-semibold text-emerald-800 transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
      >
        <Heart aria-hidden="true" className="h-5 w-5" />
        Lưu sách
      </Link>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={toggleFavorite}
        disabled={isLoading || isSaving}
        aria-pressed={saved}
        className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-emerald-700 px-6 py-3 font-semibold text-emerald-800 transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700 disabled:cursor-wait disabled:opacity-60"
      >
        <Heart
          aria-hidden="true"
          className={`h-5 w-5 ${saved ? "fill-current" : ""}`}
        />
        {isLoading
          ? "Đang tải..."
          : isSaving
            ? "Đang lưu..."
            : saved
              ? "Đã lưu"
              : "Lưu sách"}
      </button>
      {justSaved && saved && (
        <p role="status" className="mt-2 text-sm text-emerald-800">
          Đã lưu sách vào thư viện. Bạn có thể tiếp tục khám phá hoặc mở thư viện khi muốn.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-rose-700">
          {error}
        </p>
      )}

    </div>
  );
}
