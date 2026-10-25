"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronLeft, ChevronRight, X } from "lucide-react";

interface CarouselBook {
  _id: string;
  title: string;
  slug: string;
  author: string;
  illustrator?: string;
  coverImage: string;
  description?: string;
}

// MỚI: Tính vị trí tương đối theo vòng lặp, kể cả khi có ít hơn 5 sách.
function getOffset(index: number, activeIndex: number, total: number) {
  let offset = (index - activeIndex + total) % total;
  if (offset > total / 2) offset -= total;
  return offset;
}

export default function Intro() {
  const router = useRouter();
  const [books, setBooks] = useState<CarouselBook[]>([]);
  const [personalized, setPersonalized] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  // MỚI: Thông tin chỉ hiện khi hover/focus hoặc chạm vào bìa.
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const dragStart = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const ignoreClick = useRef(false);

  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function cancelClosePopup() {
    if (closeTimer.current !== null) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }

  function scheduleClosePopup() {
    cancelClosePopup();

    closeTimer.current = setTimeout(() => {
      setPreviewIndex(null);
      closeTimer.current = null;
    }, 150);
  }

  useEffect(() => {
    return () => {
      if (closeTimer.current !== null) {
        clearTimeout(closeTimer.current);
      }
    };
  }, []);

  // GIỮ: API tải sách. MỚI: hủy request khi unmount và cho phép thử lại.
  useEffect(() => {
    const controller = new AbortController();

    async function loadBooks() {
      setIsLoading(true);
      setError(null);

      try {
        // Chỉ hiển thị cá nhân hóa khi người dùng đã có gợi ý thật.
        // 401/403 hoặc danh sách rỗng => quay về danh sách chung.
        let recommended: CarouselBook[] = [];
        try {
          const recommendedResponse = await fetch("/api/books/recommended", { signal: controller.signal });
          if (recommendedResponse.ok) {
            const payload = await recommendedResponse.json();
            if (payload.success && Array.isArray(payload.data)) recommended = payload.data;
          }
        } catch (recommendationError) {
          if (controller.signal.aborted) return;
          console.warn("Recommendations unavailable; using public books", recommendationError);
        }
        const usePersonalized = recommended.length > 0;
        const response = usePersonalized ? null : await fetch("/api/books", { signal: controller.signal });
        const result = usePersonalized ? { success: true, data: recommended } : await response!.json();

        if ((response && !response.ok) || !result.success || !Array.isArray(result.data)) {
          throw new Error("Không thể tải danh sách sách");
        }

        if (!controller.signal.aborted) {
          setBooks(result.data);
          setPersonalized(usePersonalized);
          setActiveIndex(0);
          setPreviewIndex(null);
        }
      } catch (loadError) {
        if (controller.signal.aborted) return;
        console.error("Load books:", loadError);
        setError("Không thể tải sách lúc này. Bạn hãy thử lại nhé.");
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    void loadBooks();
    return () => controller.abort();
  }, [reloadKey]);

  function changeBook(direction: number) {
    if (books.length <= 1) return;
    setPreviewIndex(null);
    setActiveIndex((current) =>
      (current + direction + books.length) % books.length,
    );
  }

  if (isLoading) {
    return (
      <section className="grid min-h-[600px] place-items-center bg-[#eeece5]">
        <p role="status" className="text-slate-500">Đang tải sách...</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="grid min-h-[600px] place-items-center bg-[#eeece5] px-4">
        <div className="text-center">
          <p role="alert" className="text-slate-600">{error}</p>
          <button
            type="button"
            onClick={() => setReloadKey((current) => current + 1)}
            className="mt-4 rounded-full bg-emerald-700 px-6 py-3 font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
          >
            Thử lại
          </button>
        </div>
      </section>
    );
  }

  const activeBook = books[activeIndex];
  const previewBook = previewIndex === null ? null : books[previewIndex];

  if (!activeBook) {
    return (
      <section className="grid min-h-[600px] place-items-center bg-[#eeece5]">
        <p className="text-slate-500">Chưa có sách trong thư viện.</p>
      </section>
    );
  }


  return (
    <section
      aria-labelledby="intro-books-title"
      className="overflow-hidden bg-[#eeece5] px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-3xl text-center">
          <h2
            id="intro-books-title"
            className="text-3xl font-bold leading-tight text-gray-900 sm:text-4xl"
          >
            {personalized ? "Những cuốn sách dành cho riêng bạn" : "Khám phá thế giới qua từng trang sách"}
          </h2>
          <p className="mt-5 text-base leading-8 text-gray-600 sm:text-lg">
            Mỗi cuốn sách dưới đây mở ra một thế giới riêng với những câu chuyện
            cuốn hút, nhân vật đáng nhớ và nhiều điều thú vị đang chờ bạn khám phá.
            Hãy chọn một cuốn khiến bạn tò mò và bắt đầu hành trình đọc ngay hôm nay.
          </p>
        </div>

        <div
          role="region"
          aria-roledescription="carousel"
          aria-label="Khám phá sách"
          className="relative mt-8 sm:mt-12"
          onMouseLeave={() => {
            cancelClosePopup();
            setPreviewIndex(null);
          }}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setPreviewIndex(null);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setPreviewIndex(null);
              event.stopPropagation();
            }
          }}
        >
          {/* ĐỔI: Các bìa cùng nằm quanh tâm; chỉ 5 vị trí gần nhất được hiện. */}
          <div
            className="relative isolate h-[330px] touch-pan-y select-none [--book-step:110px] sm:h-[430px] sm:[--book-step:180px] lg:[--book-step:235px]"
            onPointerDown={(event) => {
              if (!event.isPrimary || event.button !== 0) return;
              ignoreClick.current = false;
              dragStart.current = {
                x: event.clientX,
                y: event.clientY,
                pointerId: event.pointerId,
              };
            }}
            onPointerUp={(event) => {
              const start = dragStart.current;
              dragStart.current = null;
              if (!start || start.pointerId !== event.pointerId) return;

              const deltaX = event.clientX - start.x;
              const deltaY = event.clientY - start.y;
              if (Math.abs(deltaX) >= 50 && Math.abs(deltaX) > Math.abs(deltaY)) {
                ignoreClick.current = true;
                changeBook(deltaX < 0 ? 1 : -1);
              }
            }}
            onPointerCancel={() => { dragStart.current = null; }}
            onPointerLeave={() => { dragStart.current = null; }}
            onClickCapture={(event) => {
              if (!ignoreClick.current) return;
              event.preventDefault();
              event.stopPropagation();
              ignoreClick.current = false;
            }}
          >
            {books.map((book, index) => {
              const offset = getOffset(index, activeIndex, books.length);
              const distance = Math.abs(offset);
              const isActive = offset === 0;
              const isVisible = distance <= 2;
              const scale = isActive ? 1 : distance === 1 ? 0.82 : 0.66;
              const rotation = isActive ? 0 : offset < 0 ? 12 : -12;

              const style: CSSProperties = {
                transform: `translateX(calc(-50% + var(--book-step) * ${offset})) perspective(1000px) rotateY(${rotation}deg) scale(${scale})`,
                transformOrigin: "center bottom",
                opacity: isActive ? 1 : distance === 1 ? 0.8 : isVisible ? 0.45 : 0,
                zIndex: isActive ? 30 : 20 - Math.min(distance, 10),
                visibility: isVisible ? "visible" : "hidden",
                pointerEvents: isVisible ? "auto" : "none",
              };

              return (
                <div
                  key={book._id || book.slug}
                  aria-hidden={!isVisible}
                  className="absolute bottom-5 left-1/2 h-[285px] w-[190px] transition-[transform,opacity] duration-500 ease-out motion-reduce:transition-none sm:h-[375px] sm:w-[250px]"
                  style={style}
                >
                  <button
                    type="button"
                    tabIndex={isVisible ? 0 : -1}
                    aria-label={
                      isActive
                        ? `Xem thông tin sách ${book.title}`
                        : `Chọn sách ${book.title}`
                    }
                    onPointerEnter={(event) => {
                      if (event.pointerType !== "mouse") return;

                      cancelClosePopup();
                      if (isActive) {
                        setPreviewIndex(index);
                      } else {
                        setPreviewIndex(null);
                      }
                    }}
                    onFocus={() => {
                      cancelClosePopup();
                      if (isActive) setPreviewIndex(index);
                    }}
                    onPointerLeave={(event) => {
                      if (event.pointerType === "mouse") {
                        scheduleClosePopup();
                      }
                    }}
                    onClick={(event) => {
                      cancelClosePopup();
                      const nativeEvent = event.nativeEvent;
                      const isTouchInput =
                        "pointerType" in nativeEvent &&
                        nativeEvent.pointerType === "touch";
                      const isMobile =
                        window.matchMedia("(hover: none), (pointer: coarse)").matches;

                      if (!isMobile && !isTouchInput && isActive) {
                        router.push(`/books/${book.slug}`);
                      } else if (isActive) {
                        // Chạm vào bìa chính trên thiết bị di động sẽ mở popup.
                        setPreviewIndex(index);
                      } else {
                        // Chạm/click bìa bên cạnh chỉ đưa sách đó vào giữa.
                        setPreviewIndex(null);
                        setActiveIndex(index);
                      }
                    }}
                    className="group relative block h-full w-full cursor-pointer overflow-hidden rounded-2xl border border-black/5 shadow-[0_16px_35px_-12px_rgba(15,23,42,0.28)] transition-[transform,box-shadow] duration-300 hover:-translate-y-2 hover:shadow-[0_24px_50px_-14px_rgba(6,78,59,0.35)] focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-emerald-600 motion-reduce:transform-none motion-reduce:transition-none"
                  >
                    <Image
                      src={book.coverImage}
                      alt={`Bìa sách ${book.title}`}
                      fill
                      draggable={false}
                      priority={index === 0}
                      sizes="(min-width: 640px) 250px, 190px"
                      className="object-cover"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/10 via-transparent to-white/15 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
                    />
                  </button>
                </div>
              );
            })}
          </div>

          {/* ĐỔI: Popup thông tin chỉ xuất hiện khi tương tác với bìa sách.
              Nằm ngoài vùng kéo và transform để nội dung luôn rõ, có thể bấm. */}
          {previewBook && (
            <aside
              onMouseEnter={cancelClosePopup}
              onMouseLeave={scheduleClosePopup}
              aria-label={`Thông tin sách ${previewBook.title}`}
              className="absolute inset-x-2 top-8 z-50 rounded-3xl border border-emerald-100 bg-white/95 p-6 shadow-[0_24px_70px_rgba(15,23,42,0.2)] backdrop-blur-xl sm:inset-x-auto sm:right-2 sm:top-10 sm:w-[290px] lg:right-auto lg:left-1/2 lg:ml-[145px] lg:w-[340px]"

            >
              <button
                type="button"
                aria-label="Đóng thông tin sách"
                onClick={() => setPreviewIndex(null)}
                className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-700"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
              <p className="pr-8 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">
                Khám phá sách
              </p>
              <h3 className="font-title mt-3 pr-5 text-2xl font-bold leading-tight text-emerald-900">
                {previewBook.title}
              </h3>
              <p className="mt-2 text-sm font-medium text-slate-500">
                Tác giả: {previewBook.author}
              </p>
              {previewBook.illustrator && (
                <p className="mt-1 text-sm text-slate-500">
                  Minh họa: {previewBook.illustrator}
                </p>
              )}
              <p className="mt-4 max-h-40 overflow-y-auto text-sm leading-7 text-slate-600">
                {previewBook.description ||
                  "Khám phá câu chuyện hấp dẫn cùng những nhân vật và thông điệp thú vị trong cuốn sách này."}
              </p>
              {/* <Link
                href={`/books/${previewBook.slug}`}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
              >
                Đọc sách
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link> */}
            </aside>
          )}
          <p className="mt-3 text-center text-sm text-slate-500">
            <span className="hidden sm:inline">Rê chuột vào bìa để xem thông tin sách.</span>
            <span className="sm:hidden">Chạm vào bìa để xem thông tin sách.</span>
          </p>

          {/* MỚI: Điều hướng luôn có để dùng được bằng chuột, cảm ứng, bàn phím. */}
          {books.length > 1 && (
            <div className="mt-8 flex items-center justify-center gap-5">
              <button
                type="button"
                onClick={() => changeBook(-1)}
                aria-label="Cuốn sách trước"
                className="grid h-11 w-11 place-items-center rounded-full border border-emerald-200 bg-white text-emerald-800 transition-colors hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
              >
                <ChevronLeft aria-hidden="true" className="h-5 w-5" />
              </button>
              <span className="min-w-16 text-center text-sm font-medium text-slate-500">
                {activeIndex + 1} / {books.length}
              </span>
              <button
                type="button"
                onClick={() => changeBook(1)}
                aria-label="Cuốn sách tiếp theo"
                className="grid h-11 w-11 place-items-center rounded-full border border-emerald-200 bg-white text-emerald-800 transition-colors hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
              >
                <ChevronRight aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
