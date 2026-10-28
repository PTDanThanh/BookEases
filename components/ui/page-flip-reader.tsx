"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  forwardRef,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";

interface FlipEngine {
  getState(): string;
  getOrientation(): "portrait" | "landscape";
  getCurrentPageIndex(): number;
  getPageCount(): number;
  turnToPage(index: number): void;
  flipNext(corner?: "top" | "bottom"): void;
  flipPrev(corner?: "top" | "bottom"): void;
}

interface ReadingChapter {
  title: string;
  slug: string;
  order: number;
  content: string;
}

interface ReadingPage {
  chapterSlug: string;
  chapterTitle: string;
  chapterOrder: number;
  html: string;
  page: number;
  totalPages: number;
  offset: number;
}

interface Props {
  title: string;
  author: string;
  bookHref: string;
  chapters: ReadingChapter[];
  initialChapter: string;
  initialPage: number;
  initialOffset?: number;
  onNextChapter?: () => void;
  //[thêm để gọi audio]
  onPositionChange?: (position: {
    chapter: string,
    page: number;
    offset: number;
  }) => void;
  audioUrl?: string | null;
  expanded?: boolean;
  //chuyển chương
  nextChapterHref?: string | null;
}

interface Geometry {
  width: number;
  height: number;
  spread: boolean;
}

interface PreparedBook {
  pages: ReadingPage[];
  startPage: number;
  geometry: Geometry;
  revision: number;
}

interface Position {
  chapterSlug: string;
  offset: number;
}

const HTMLFlipBook = dynamic(() => import("react-pageflip"), {
  ssr: false,
  loading: () => (
    <p role="status" className="py-8 text-center text-slate-500">
      Đang mở sách…
    </p>
  ),
});

// Dùng chung cho vùng đo và nội dung thật.
const CONTENT_CLASS =
  "be-reading-content min-h-0 overflow-hidden break-words " +
  "font-sans tracking-normal " +
  "[&_p]:mb-3 [&_p:last-child]:mb-0 " +
  "[&_h1]:mb-3 [&_h1]:text-xl [&_h1]:font-bold " +
  "[&_h2]:my-3 [&_h2]:text-lg [&_h2]:font-bold " +
  "[&_h3]:my-3 [&_h3]:font-semibold " +
  "[&_blockquote]:my-3 [&_blockquote]:border-l-2 " +
  "[&_blockquote]:border-emerald-500 [&_blockquote]:pl-3 " +
  "[&_blockquote]:italic " +
  "[&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-5 " +
  "[&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-5 " +
  "[&_img]:max-w-full " +
  "[&_img]:max-h-[var(--reader-content-height)] " +
  "[&_img]:object-contain " +
  "[&_pre]:whitespace-pre-wrap [&_pre]:break-words " +
  "[&_table]:w-full [&_table]:table-fixed";

// Border 2px + padding 40px + header 48px
// + footer 20px + hai khoảng gap 24px.
function contentHeight(geometry: Geometry) {
  return geometry.height - 134;
}

// [SỬA] Áp dụng cùng cỡ chữ cho vùng đo và trang thật.
function contentStyle(
  geometry: Geometry,
  fontSize: number
): CSSProperties {
  return {
    "--reader-content-height": `${contentHeight(geometry)}px`,
    fontSize: `${fontSize}px`,
    lineHeight: 1.75,
  } as CSSProperties;
}

/**
 * Chia HTML bằng chiều cao thực tế.
 * Range.cloneContents() giữ các thẻ như p, strong, em...
 */
function paginateHTML(
  html: string,
  measure: HTMLDivElement,
): Array<{ html: string; offset: number }> {
  const source = document.createElement("div");
  source.innerHTML = html;

  const textNodes: Array<{
    node: Text;
    start: number;
    end: number;
  }> = [];

  const walker = document.createTreeWalker(source, NodeFilter.SHOW_TEXT);

  let total = 0;
  let node = walker.nextNode();

  while (node) {
    const text = node as Text;
    const length = text.data.length;

    textNodes.push({
      node: text,
      start: total,
      end: total + length,
    });

    total += length;
    node = walker.nextNode();
  }

  function fits(value: string) {
    measure.innerHTML = value;

    return (
      measure.scrollHeight <= measure.clientHeight &&
      measure.scrollWidth <= measure.clientWidth
    );
  }

  function extract(start: number, end: number) {
    const range = document.createRange();

    if (start === 0) {
      range.setStart(source, 0);
    } else {
      const point = textNodes.find(
        (item) => start >= item.start && start < item.end,
      );

      if (!point) return "";

      range.setStart(point.node, start - point.start);
    }

    if (end === total) {
      range.setEnd(source, source.childNodes.length);
    } else {
      const point = textNodes.find(
        (item) => end > item.start && end <= item.end,
      );

      if (!point) return "";

      range.setEnd(point.node, end - point.start);
    }

    const container = document.createElement("div");
    container.append(range.cloneContents());

    return container.innerHTML;
  }

  if (fits(html)) {
    return [{ html, offset: 0 }];
  }

  if (total === 0) {
    throw new Error(
      "Có nội dung không thể đặt vừa trang giấy ở kích thước hiện tại.",
    );
  }

  const text = textNodes.map((item) => item.node.data).join("");
  const result: Array<{ html: string; offset: number }> = [];

  let start = 0;

  while (start < total) {
    let low = start + 1;
    let high = total;
    let best = start;

    // Tìm lượng nội dung lớn nhất đặt vừa trang.
    while (low <= high) {
      const middle = Math.floor((low + high) / 2);

      if (fits(extract(start, middle))) {
        best = middle;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }

    if (best === start) {
      throw new Error(
        "Có nội dung quá cao so với trang giấy. Hãy kiểm tra hình ảnh hoặc bảng trong chương.",
      );
    }

    // Ưu tiên ngắt ở khoảng trắng để không cắt giữa một từ.
    let end = best;

    if (end < total && !/\s/.test(text[end])) {
      let boundary = end;

      while (boundary > start && !/\s/.test(text[boundary - 1])) {
        boundary--;
      }

      if (boundary > start) {
        end = boundary;
      }
    }

    let piece = extract(start, end);

    // Kiểm tra lại sau khi chọn điểm ngắt.
    while (!fits(piece) && end > start + 1) {
      end--;
      piece = extract(start, end);
    }

    if (!fits(piece)) {
      throw new Error("Nội dung không đặt vừa vùng đọc hiện tại.");
    }

    result.push({ html: piece, offset: start });
    start = end;
  }

  return result;
}

const Paper = forwardRef<
  HTMLDivElement,
  {
    page: ReadingPage;
    geometry: Geometry;
    bookTitle: string;
    fontSize: number;
  }
>(({ page, geometry, bookTitle, fontSize }, ref) => (
  <div
    ref={ref}
    data-density="soft"
    className="overflow-hidden border border-[#ded7c7] bg-[#fffdf5] text-slate-800"
  >
    <div className="grid h-full grid-rows-[48px_minmax(0,1fr)_20px] gap-3 p-5">
      <header className="overflow-hidden border-b border-[#e5ddcc]">
        <h1
          title={bookTitle}
          className="truncate text-center text-[14px] font-bold text-emerald-900"
        >
          {bookTitle}
        </h1>
        <h2
          title={`Chương ${page.chapterOrder}: ${page.chapterTitle}`}
          className="line-clamp-2 text-center text-sm font-semibold leading-5.5"
        >
          Chương {page.chapterOrder}
        </h2>
      </header>

      <div
        className={CONTENT_CLASS}
        style={contentStyle(geometry, fontSize)}
        dangerouslySetInnerHTML={{ __html: page.html }}
      />

      <p className="text-center text-xs leading-5 text-slate-500">
        Trang {page.page} / {page.totalPages}
      </p>
    </div>
  </div>
));

Paper.displayName = "Paper";
//[thêm callback]
const EndPaper = forwardRef<
  HTMLDivElement,
  {
    bookHref: string;
    chapterOrder: number;
    nextChapterHref?: string | null;
    onNextChapter?: () => void;
  }
>(({ bookHref, nextChapterHref, chapterOrder, onNextChapter }, ref) => (
  <div
    ref={ref}
    data-density="soft"
    className="overflow-hidden border border-[#ded7c7] bg-[#fffdf5]"
  >
    <div className="flex h-full flex-col items-center justify-center gap-5 p-5 text-center">
      <p className="font-serif text-xl text-emerald-900">
        {nextChapterHref
          ? `Đã hết chương ${chapterOrder}`
          : "Bạn đã đọc đến cuối sách"}
      </p>
      {nextChapterHref && onNextChapter ? (
        <button
          type="button"
          onClick={onNextChapter}
          className="rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          Chương tiếp theo
        </button>
      ) : (
        <Link
          href={nextChapterHref ?? bookHref}
          className="rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          {nextChapterHref ? "Chương tiếp theo" : "Thông tin sách"}
        </Link>
      )}
    </div>
  </div>
));

EndPaper.displayName = "EndPaper";

export default function PageFlipReader({
  title,
  author,
  bookHref,
  chapters,
  initialChapter,
  initialPage,
  initialOffset,
  expanded = false,
  //[thêm]
  onPositionChange,
  nextChapterHref,
  onNextChapter,
}: Props) {
  const [geometry, setGeometry] = useState<Geometry | null>(null);
  const [prepared, setPrepared] = useState<PreparedBook | null>(null);
  const [activePage, setActivePage] = useState(0);

  //kích thước chữ trong trang 
  const [fontSize, setFontSize] = useState(16);

  const decreaseFontSize = () => {
    setFontSize((current) => Math.max(14, current - 2));
  };

  const increaseFontSize = () => {
    setFontSize((current) => Math.min(24, current + 2));
  };

  const [error, setError] = useState("");

  const host = useRef<HTMLDivElement>(null);
  const measure = useRef<HTMLDivElement>(null);
  const engine = useRef<FlipEngine | null>(null);

  const position = useRef<Position | null>(
    initialOffset === undefined
      ? null
      : { chapterSlug: initialChapter, offset: initialOffset },
  );

  const revision = useRef(0);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const wasDragged = useRef(false);
  const pointerType = useRef("");
  const reducedMotion = useRef(false);
  const restoringHistory = useRef(false);

  //lưu vị trí ban đầu 1 lần 
  const initialLocation = useRef({
    chapter: initialChapter,
    page: initialPage,
  });


  // [SỬA] Đo kích thước trang sách dựa trên vùng chứa sử dụng dvh.
  useEffect(() => {
    const element = host.current;
    if (!element) return;

    let frame = 0;

    function updateSize() {
      // [SỬA] Kiểm tra element trước khi sử dụng.
      const currentElement = host.current;
      if (!currentElement) return;

      const bounds = currentElement.getBoundingClientRect();

      const availableHeight = Math.max(
        0,
        currentElement.clientHeight
      );

      const spread =
        window.innerWidth >= 1100 &&
        bounds.width >= 700;

      const columns = spread ? 2 : 1;

      // Giữ tỷ lệ trang sách 0.78.
      const pageWidth = Math.floor(
        Math.min(
          bounds.width / columns,
          availableHeight * 0.78,
          expanded ? 800 : 660
        )
      );

      const pageHeight = Math.floor(
        pageWidth / 0.78
      );

      if (pageWidth <= 0 || pageHeight <= 150) {
        setError(
          "Không đủ chiều cao để hiển thị trang sách."
        );
        setGeometry(null);
        return;
      }

      setGeometry((previous) => {
        if (
          previous?.width === pageWidth &&
          previous.height === pageHeight &&
          previous.spread === spread
        ) {
          return previous;
        }

        return {
          width: pageWidth,
          height: pageHeight,
          spread,
        };
      });
    }

    function scheduleUpdate() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updateSize);
    }

    const observer = new ResizeObserver(scheduleUpdate);

    observer.observe(element);
    window.addEventListener("resize", scheduleUpdate);
    window.visualViewport?.addEventListener(
      "resize",
      scheduleUpdate
    );

    scheduleUpdate();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener(
        "resize",
        scheduleUpdate
      );
      window.visualViewport?.removeEventListener(
        "resize",
        scheduleUpdate
      );
    };
  }, [expanded]);


  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");

    const update = () => {
      reducedMotion.current = media.matches;
    };

    update();
    media.addEventListener("change", update);

    return () => media.removeEventListener("change", update);
  }, []);

  // Chia lại trang sau khi font và kích thước vùng đọc sẵn sàng.
  useEffect(() => {
    if (!geometry) return;

    const currentGeometry = geometry;
    let cancelled = false;

    const frame = requestAnimationFrame(() => {
      void preparePages();
    });

    async function preparePages() {
      await document.fonts.ready;

      const measuringElement = measure.current;

      if (cancelled || !measuringElement) return;

      try {
        const nextPages: ReadingPage[] = [];

        for (const chapter of chapters) {
          // Chờ ảnh tải xong trước khi đo.
          measuringElement.innerHTML = chapter.content;

          await Promise.all(
            Array.from(measuringElement.querySelectorAll("img")).map(
              (image) => image.decode().catch(() => undefined),
            ),
          );

          if (cancelled) return;

          const parts = paginateHTML(chapter.content, measuringElement);

          parts.forEach((part, index) => {
            nextPages.push({
              chapterSlug: chapter.slug,
              chapterTitle: chapter.title,
              chapterOrder: chapter.order,
              html: part.html,
              offset: part.offset,
              page: index + 1,
              totalPages: parts.length,
            });
          });
        }

        let startPage = 0;

        if (position.current) {
          const saved = position.current;

          // Giữ vị trí nội dung khi đổi kích thước màn hình.
          nextPages.forEach((page, index) => {
            if (
              page.chapterSlug === saved.chapterSlug &&
              page.offset <= saved.offset
            ) {
              startPage = index;
            }
          });

          //[sửa]
        } else {
          const initial = initialLocation.current;

          const chapterIndexes = nextPages
            .map((page, index) =>
              page.chapterSlug === initialChapter ? index : -1,
            )
            .filter((index) => index >= 0);

          const pageIndex = Math.min(
            Math.max(initial.page - 1, 0),
            chapterIndexes.length - 1
          );
          startPage = chapterIndexes[pageIndex] ?? 0;
        }

        const selected = nextPages[startPage];

        if (selected) {
          position.current = {
            chapterSlug: selected.chapterSlug,
            offset: selected.offset,
          };
        }

        if (cancelled) return;

        revision.current++;
        engine.current = null;

        setError("");
        setActivePage(startPage);
        setPrepared({
          pages: nextPages,
          startPage,
          geometry: currentGeometry,
          revision: revision.current,
        });
      } catch (cause) {
        if (cancelled) return;

        setError(
          cause instanceof Error
            ? cause.message
            : "Không thể chuẩn bị nội dung sách.",
        );
      }
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [geometry, chapters]);

  useEffect(() => {
    if (!prepared) return;

    function restorePage() {
      if (!prepared) return;

      const currentURL = new URL(window.location.href);
      const offsetValue = currentURL.searchParams.get("offset");
      const offset =
        offsetValue === null ? null : Number(offsetValue);

      const wantedPage = Number(
        currentURL.searchParams.get("page") ?? "1",
      );

      let index = -1;

      prepared.pages.forEach((page, pageIndex) => {
        const pathname = `${bookHref}/read/${page.chapterSlug}`;

        if (pathname !== currentURL.pathname) return;

        if (offset !== null && Number.isFinite(offset)) {
          if (page.offset <= offset) index = pageIndex;
        } else if (page.page === wantedPage) {
          index = pageIndex;
        }
      });

      if (index < 0 || !engine.current) return;

      const selected = prepared.pages[index];

      restoringHistory.current = true;

      try {
        engine.current.turnToPage(index);
        setActivePage(engine.current.getCurrentPageIndex());

        position.current = {
          chapterSlug: selected.chapterSlug,
          offset: selected.offset,
        };
      } finally {
        restoringHistory.current = false;
      }
    }

    window.addEventListener("popstate", restorePage);

    return () => window.removeEventListener("popstate", restorePage);
  }, [prepared, bookHref]);

  // [SỬA] Điều khiển lật trang trước và trang tiếp theo.
  function flip(direction: "next" | "previous") {
    const book = engine.current;

    if (!book) return;

    // Không gửi lệnh mới khi trang đang lật.
    if (book.getState() === "flipping") return;

    const currentIndex = book.getCurrentPageIndex();
    const step = book.getOrientation() === "landscape" ? 2 : 1;
    const lastIndex = book.getPageCount() - 1;

    if (direction === "previous" && currentIndex <= 0) return;
    if (direction === "next" && currentIndex >= lastIndex) return;

    if (reducedMotion.current) {
      const target = currentIndex +
        (direction === "next" ? step : -step);

      book.turnToPage(
        Math.min(Math.max(target, 0), lastIndex)
      );

      return;
    }

    if (direction === "next") {
      book.flipNext("top");
    } else {
      book.flipPrev("top");
    }
  }

  const current = prepared?.pages[activePage];

  const ready =
    prepared !== null &&
    geometry !== null &&
    prepared.geometry.width === geometry.width &&
    prepared.geometry.height === geometry.height &&
    prepared.geometry.spread === geometry.spread;

  // Thêm trang kết thúc để tổng số mặt giấy là số chẵn.
  const endPageCount = prepared
    ? prepared.pages.length % 2 === 0
      ? 2
      : 1
    : 0;
  const totalPageCount = prepared
    ? prepared.pages.length + endPageCount
    : 0;

  return (
    <section
      className="mt-2"
      aria-label="Đọc sách với hiệu ứng lật giấy"
    >
      {/* <header className="mb-3 text-center">
        <h1
          title={title}
          className="truncate text-xl font-bold text-emerald-900 sm:text-2xl"
        >
          {title}
        </h1>

        <p className="mt-1 text-xs text-slate-500">
          Tác giả: {author}
        </p>

      </header> */}

      {/* Vùng đo có cùng kiểu chữ và kích thước với nội dung thật. */}
      {geometry && (
        <div
          ref={measure}
          aria-hidden="true"
          className={CONTENT_CLASS}
          style={{
            ...contentStyle(geometry, fontSize),
            position: "fixed",
            left: -10000,
            top: 0,
            visibility: "hidden",
            pointerEvents: "none",
            width: geometry.width - 42,
            height: contentHeight(geometry),
          }}
        />
      )}

      <div
        ref={host}
        tabIndex={0}
        aria-describedby="flip-help"
        className="
    relative mx-auto flex w-full
    h-[calc(85dvh-160px)]
    min-h-0 items-center justify-center
    touch-pan-y
    focus-visible:outline-2
    focus-visible:outline-offset-4
    focus-visible:outline-emerald-700
  "
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;

          if (event.key === "ArrowRight") {
            event.preventDefault();
            flip("next");
          }

          if (event.key === "ArrowLeft") {
            event.preventDefault();
            flip("previous");
          }
        }}
        onPointerDownCapture={(event) => {
          pointerType.current = event.pointerType;

          drag.current = {
            x: event.clientX,
            y: event.clientY,
          };

          wasDragged.current = false;
        }}
        onPointerMoveCapture={(event) => {
          if (
            drag.current &&
            Math.hypot(
              event.clientX - drag.current.x,
              event.clientY - drag.current.y,
            ) > 10
          ) {
            wasDragged.current = true;
          }
        }}
        onPointerUpCapture={() => {
          drag.current = null;
        }}
        onPointerCancelCapture={() => {
          drag.current = null;
          wasDragged.current = true;
        }}
        onClickCapture={(event) => {
          if (
            wasDragged.current ||
            pointerType.current === "touch" ||
            event.detail === 0
          ) {
            return;
          }

          const target = event.target as HTMLElement;

          if (
            target.closest(
              "a, button, input, textarea, select, [contenteditable]",
            )
          ) {
            return;
          }

          const bounds = host.current
            ?.querySelector(".stf__parent")
            ?.getBoundingClientRect();

          if (!bounds) return;

          const x = event.clientX - bounds.left;
          const y = event.clientY - bounds.top;

          if (
            x < 0 ||
            x > bounds.width ||
            y < 0 ||
            y > bounds.height
          ) {
            return;
          }

          if (!prepared?.geometry.spread) {
            event.stopPropagation();
            flip(x < bounds.width / 2 ? "previous" : "next");
          } else if (x <= bounds.width * 0.14) {
            event.stopPropagation();
            flip("previous");
          } else if (x >= bounds.width * 0.86) {
            event.stopPropagation();
            flip("next");
          }
        }}
      >
        {error ? (
          <p role="alert" className="py-6 text-center text-red-700">
            {error}
          </p>
        ) : ready && prepared ? (
          <HTMLFlipBook
            key={prepared.revision}
            width={prepared.geometry.width}
            height={prepared.geometry.height}
            size="fixed"
            minWidth={prepared.geometry.width}
            maxWidth={prepared.geometry.width}
            minHeight={prepared.geometry.height}
            maxHeight={prepared.geometry.height}
            startPage={prepared.startPage}
            usePortrait={!prepared.geometry.spread}
            drawShadow
            flippingTime={800}
            startZIndex={1}
            autoSize
            maxShadowOpacity={0.3}
            showCover={false}
            mobileScrollSupport
            clickEventForward
            useMouseEvents
            swipeDistance={50}
            showPageCorners
            disableFlipByClick={false}
            renderOnlyPageLengthChange={false}
            className="mx-auto shadow-[0_12px_35px_rgba(66,51,25,0.2)]"
            style={{ margin: "0 auto" }}
            onInit={(event: {
              data: { page: number };
              object: FlipEngine;
            }) => {
              engine.current = event.object;
              setActivePage(event.data.page);
            }}
            onFlip={(event: {
              data: number;
              object: FlipEngine;
            }) => {
              engine.current = event.object;
              setActivePage(event.data);

              const selected = prepared.pages[event.data];

              if (!selected) return;

              //[thêm gọi audio]
              onPositionChange?.({
                chapter: selected.chapterSlug,
                page: selected.page,
                offset: selected.offset,
              })

              position.current = {
                chapterSlug: selected.chapterSlug,
                offset: selected.offset,
              };

              if (restoringHistory.current) return;

              const href =
                `${bookHref}/read/${selected.chapterSlug}` +
                `?page=${selected.page}&offset=${selected.offset}`;

              if (
                window.location.pathname + window.location.search !==
                href
              ) {
                window.history.pushState(null, "", href);
              }
            }}
          >
            {prepared.pages.map((page) => (
              <Paper
                key={`${page.chapterSlug}-${page.offset}`}
                page={page}
                geometry={prepared.geometry}
                bookTitle={title}
                fontSize={fontSize}
              />
            ))}

            {Array.from({ length: endPageCount }, (_, index) => (

              <EndPaper
                key={`end-${index}`}
                bookHref={bookHref}
                chapterOrder={
                  prepared.pages[prepared.pages.length - 1]?.chapterOrder ?? 0
                }
                nextChapterHref={nextChapterHref}
                onNextChapter={onNextChapter}
              />
            ))}
          </HTMLFlipBook>
        ) : (
          <p role="status" className="py-8 text-center text-slate-500">
            Đang sắp xếp trang sách…
          </p>
        )}
      </div>

      {ready && prepared && (
        <nav
          aria-label="Điều khiển lật trang"
          className="mx-auto mt-4 flex w-full max-w-2xl items-center justify-between gap-3 px-1 sm:mt-5"
        >
          <button
            type="button"
            onClick={() => flip("previous")}
            disabled={activePage <= 0}
            aria-label="Lật về trang trước"
            className="
              inline-flex min-h-12 min-w-12 items-center justify-center gap-2
              rounded-full border border-[#ded7c7] bg-[#fffdf5] px-4
              font-semibold text-emerald-900 shadow-sm transition
              hover:bg-emerald-50 disabled:cursor-not-allowed
              disabled:opacity-40 focus-visible:outline-2
              focus-visible:outline-offset-2 focus-visible:outline-emerald-700
              sm:min-w-36
            "
          >
            <ChevronLeft aria-hidden="true" className="size-5" />
            <span className="hidden sm:inline">Trang trước</span>
          </button>

          {/* [MỚI] Điều chỉnh kích thước chữ */}
          <div className="flex items-center gap-2 rounded-full border border-[#ded7c7] bg-[#fffdf5] px-2 py-1 shadow-sm">
            <button
              type="button"
              onClick={decreaseFontSize}
              disabled={fontSize <= 14}
              aria-label="Thu nhỏ chữ"
              title="Thu nhỏ chữ"
              className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold text-emerald-900 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              A−
            </button>

            <span className="min-w-10 text-center text-xs font-semibold tabular-nums text-slate-700">
              {fontSize}px
            </span>

            <button
              type="button"
              onClick={increaseFontSize}
              disabled={fontSize >= 24}
              aria-label="Phóng to chữ"
              title="Phóng to chữ"
              className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold text-emerald-900 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              A+
            </button>
          </div>

          <button
            type="button"
            onClick={() => flip("next")}
            disabled={activePage >= totalPageCount - 1}
            aria-label="Lật sang trang tiếp theo"
            className="
              inline-flex min-h-12 min-w-12 items-center justify-center gap-2
              rounded-full border border-emerald-800 bg-emerald-800 px-4
              font-semibold text-white shadow-sm transition
              hover:bg-emerald-900 disabled:cursor-not-allowed
              disabled:opacity-40 focus-visible:outline-2
              focus-visible:outline-offset-2 focus-visible:outline-emerald-700
              sm:min-w-36
            "
          >
            <span className="hidden cursor-pointer sm:inline">Trang tiếp</span>
            <ChevronRight aria-hidden="true" className="size-5" />
          </button>
        </nav>
      )}

    </section>
  );
}