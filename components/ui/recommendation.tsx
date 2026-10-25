
"use client";

import { useEffect, useState } from "react";
import {
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";

import NotificationToast from "@/components/ui/notification-toast";
import {
  useStudyVersion,
  VERSION_KEY,
} from "@/lib/research/client-version";

type RecommendedBook = {
  _id: string;
  title: string;
  slug: string;
  author?: string;
  coverImage?: string;
  description?: string;
  categories?: string[];
};

export default function RecommendationModal() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const version = useStudyVersion();

  const shouldOpen = searchParams.get("recommend") === "1";

  const [books, setBooks] = useState<RecommendedBook[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showExploreToast, setShowExploreToast] = useState(false);

  // Mỗi lượt nghiên cứu có bộ khóa thông báo riêng.
  const assignment =
    typeof window !== "undefined"
      ? sessionStorage.getItem(VERSION_KEY) ?? "unknown"
      : "unknown";

  const recommendationToastKey =
    `bookease:recommendation-toast:${assignment}`;

  const exploreToastKey =
    `bookease:explore-toast:${assignment}`;

  // Chỉ tải sách khi modal được mở.
  useEffect(() => {
    if (!shouldOpen) return;

    const controller = new AbortController();

    async function loadBooks() {
      setLoading(true);
      setError("");
      setBooks([]);

      try {
        const response = await fetch("/api/books/recommended", {
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.message ?? "Không thể tải sách đề xuất."
          );
        }

        if (!controller.signal.aborted) {
          setBooks(
            Array.isArray(result.data) ? result.data : []
          );
        }
      } catch (err) {
        if (controller.signal.aborted) return;

        setError(
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi tải sách."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadBooks();

    return () => controller.abort();
  }, [shouldOpen]);

  // Chỉ xóa tham số recommend, giữ nguyên các tham số khác.
  function closeModal() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("recommend");

    const query = params.toString();
    const destination = query
      ? `${pathname}?${query}`
      : pathname;

    router.replace(destination, { scroll: false });
  }

  function handleExploreContinue() {
    if (version === "V2") {
      setShowExploreToast(true);
    }

    closeModal();
  }

  return (
    <>
      {/* MODAL ĐỀ XUẤT SÁCH */}
      {shouldOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeModal();
            }
          }}
        >
          {/* Toast 1: Sách đề xuất */}
          {version === "V2" && (
            <NotificationToast
              open={
                !loading &&
                !error &&
                books.length > 0
              }
              storageKey={recommendationToastKey}
            />
          )}

          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="recommendation-title"
            className="relative max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-8"
          >
            <button
              type="button"
              onClick={closeModal}
              aria-label="Đóng gợi ý sách"
              className="absolute right-4 top-4 rounded-full px-3 py-1 text-2xl text-slate-500 hover:bg-slate-100"
            >
              ×
            </button>

            <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
              Dành riêng cho bạn
            </p>

            <h2
              id="recommendation-title"
              className="mt-2 pr-8 text-2xl font-bold text-slate-900 sm:text-3xl"
            >
              Những cuốn sách có thể bạn sẽ thích
            </h2>

            <p className="mt-2 text-slate-600">
              Dựa trên các thể loại bạn đã chọn.
            </p>

            {/* LOADING */}
            {loading && (
              <p
                role="status"
                className="py-10 text-center text-slate-600"
              >
                Đang tìm sách phù hợp...
              </p>
            )}

            {/* ERROR */}
            {!loading && error && (
              <div className="py-8 text-center">
                <p role="alert" className="text-red-600">
                  {error}
                </p>

                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="mt-3 rounded-lg border px-4 py-2"
                >
                  Thử lại
                </button>
              </div>
            )}

            {/* KHÔNG CÓ SÁCH */}
            {!loading && !error && books.length === 0 && (
              <p className="py-10 text-center text-slate-600">
                Chưa tìm thấy sách phù hợp. Bạn có thể
                thay đổi thể loại yêu thích để khám phá thêm.
              </p>
            )}

            {/* DANH SÁCH SÁCH */}
            {!loading && !error && books.length > 0 && (
              <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {books.map((book) => (
                  <article
                    key={book._id}
                    className="min-w-0"
                  >
                    <a
                      href={`/books/${book.slug}`}
                      className="group block"
                    >
                      <div className="aspect-[3/4] overflow-hidden rounded-xl bg-slate-100">
                        {book.coverImage ? (
                          <img
                            src={book.coverImage}
                            alt={`Bìa sách ${book.title}`}
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center p-3 text-center text-slate-500">
                            Chưa có ảnh bìa
                          </div>
                        )}
                      </div>

                      <h3 className="mt-3 line-clamp-2 font-semibold text-slate-900 group-hover:text-emerald-700">
                        {book.title}
                      </h3>

                      <p className="mt-1 line-clamp-1 text-sm text-slate-600">
                        {book.author || "Chưa cập nhật tác giả"}
                      </p>
                    </a>

                    {book.categories &&
                      book.categories.length > 0 && (
                        <p className="mt-2 line-clamp-2 text-xs text-emerald-700">
                          {book.categories.join(" · ")}
                        </p>
                      )}
                  </article>
                ))}
              </div>
            )}

            {/* NÚT KHÁM PHÁ TIẾP */}
            <div className="mt-7 flex justify-end">
              <button
                type="button"
                onClick={handleExploreContinue}
                className="rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800"
              >
                Khám phá tiếp
              </button>
            </div>
          </section>
        </div>
      )}

      {/* TOAST 2: KHÁM PHÁ TRANG CHỦ */}
      {version === "V2" && (
        <NotificationToast
          open={showExploreToast && !shouldOpen}
          storageKey={exploreToastKey}
          title="Hãy kéo xuống để khám phá những điều bất ngờ!"
          message="Khám phá thêm những nội dung thú vị đang chờ bạn ở phía dưới."
        />
      )}
    </>
  );
}
