"use client"
import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BookOpen, X } from "lucide-react";


interface Book {
    _id: string;
    title: string;
    slug: string;
    author: string;
    description?: string;
    coverImage: string;
    language?: string;
    categories: string[];
}

type SortOption = "newest" | "title-asc" | "title-desc"; // chỉ được nhận một trong ba cái
interface PreviewPosition {
    left: number;
    top: number;
    width: number;
}

function BookPreviewCard({
    book,
    index,
}: {
    book: Book;
    index: number;
}) {
    const [position, setPosition] = useState<PreviewPosition | null>(null);

    const cardRef = useRef<HTMLDivElement>(null);
    const popupRef = useRef<HTMLDivElement>(null);
    const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const popupId = useId();

    function cancelClose() {
        if (closeTimer.current !== null) {
            clearTimeout(closeTimer.current);
            closeTimer.current = null;
        }
    }

    function closePreview() {
        cancelClose();
        setPosition(null);
    }

    function scheduleClose() {
        cancelClose();
        // Cho phép đưa chuột từ bìa sang bảng thông tin.
        closeTimer.current = setTimeout(() => {
            setPosition(null);
        }, 180);
    }

    function openPreview() {
        cancelClose();

        const bounds = cardRef.current?.getBoundingClientRect();
        if (!bounds) return;

        const margin = 16;
        const width = Math.min(760, window.innerWidth - margin * 2);

        const isMobile = window.innerWidth < 640;

        // Ưu tiên mở bên phải; thiếu chỗ thì mở bên trái.
        let left = bounds.right + 12;

        if (left + width > window.innerWidth - margin) {
            left = bounds.left - width - 12;
        }

        left = Math.max(
            margin,
            Math.min(left, window.innerWidth - width - margin),
        );

        const estimatedHeight = Math.min(380, window.innerHeight - 32);

        const top = isMobile
            ? margin
            : Math.max(
                margin,
                Math.min(
                    bounds.top,
                    window.innerHeight - estimatedHeight - margin,
                ),
            );

        setPosition({ left, top, width });
    }

    function handleBlur(nextTarget: EventTarget | null) {
        const next = nextTarget as Node | null;

        if (
            next &&
            (cardRef.current?.contains(next) ||
                popupRef.current?.contains(next))
        ) {
            return;
        }

        scheduleClose();
    }

    useEffect(() => {
        return () => {
            if (closeTimer.current !== null) {
                clearTimeout(closeTimer.current);
            }
        };
    }, []);

    useEffect(() => {
        if (!position) return;

        function dismissOnOutsidePointer(event: PointerEvent) {
            const target = event.target as Node;

            if (
                cardRef.current?.contains(target) ||
                popupRef.current?.contains(target)
            ) {
                return;
            }

            setPosition(null);
        }

        function dismissOnResize() {
            setPosition(null);
        }

        function dismissOnScroll(event: Event) {
            // Vẫn cho phép cuộn nội dung trong popup trên màn hình nhỏ.
            if (
                event.target instanceof Node &&
                popupRef.current?.contains(event.target)
            ) {
                return;
            }

            setPosition(null);
        }

        document.addEventListener("pointerdown", dismissOnOutsidePointer);
        window.addEventListener("resize", dismissOnResize);
        window.addEventListener("scroll", dismissOnScroll, true);

        return () => {
            document.removeEventListener(
                "pointerdown",
                dismissOnOutsidePointer,
            );
            window.removeEventListener("resize", dismissOnResize);
            window.removeEventListener("scroll", dismissOnScroll, true);
        };
    }, [position]);

    return (
        <article
            onKeyDown={(event) => {
                if (event.key === "Escape") {
                    event.stopPropagation();
                    closePreview();
                }
            }}
        >
            <div
                ref={cardRef}
                onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") openPreview();
                }}
                onPointerLeave={(event) => {
                    if (event.pointerType === "mouse") scheduleClose();
                }}
                onFocus={openPreview}
                onBlur={(event) => handleBlur(event.relatedTarget)}
            >
                <Link
                    href={`/books/${book.slug}`}
                    aria-label={`Xem chi tiết sách ${book.title}`}
                    className="group block w-full cursor-pointer rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600"
                >
                    <div className="relative">
                        {/* Bóng mềm dưới bìa */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -bottom-4 left-[8%] right-[8%] h-8 rounded-full bg-slate-900/15 blur-xl"
                        />

                        <div className="relative aspect-2/3 overflow-hidden rounded-xl bg-white shadow-[0_12px_24px_rgba(15,23,42,0.10)] transition-transform duration-300 group-hover:-translate-y-2 motion-reduce:transform-none motion-reduce:transition-none">
                            <Image
                                src={book.coverImage}
                                alt={`Bìa sách ${book.title}`}
                                fill
                                priority={index < 5}
                                sizes="(max-width: 1024px) 45vw, 280px"
                                className="object-cover"
                            />

                            {/* Đường sáng nhẹ ở gáy sách */}
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 left-0 w-2 border-r border-black/5 bg-linear-to-r from-white/25 to-transparent"
                            />
                        </div>
                    </div>

                    <h2 className="mt-5 line-clamp-2 min-h-12 text-sm font-bold leading-6 text-slate-900 group-hover:text-emerald-800 sm:min-h-14 sm:text-lg sm:leading-7">
                        {book.title}
                    </h2>
                </Link>
            </div>

            {position &&
                createPortal(
                    <div
                        ref={popupRef}
                        id={popupId}
                        role="region"
                        aria-label={`Thông tin sách ${book.title}`}
                        onPointerEnter={cancelClose}
                        onPointerLeave={(event) => {
                            if (event.pointerType === "mouse") scheduleClose();
                        }}
                        onFocus={cancelClose}
                        onBlur={(event) => handleBlur(event.relatedTarget)}
                        style={{
                            left: position.left,
                            top: position.top,
                            width: position.width,
                            maxHeight: "calc(100dvh - 32px)",
                        }}
                        className="
              fixed z-[150] overflow-y-auto overscroll-contain
              rounded-3xl border border-white/15
              bg-[#eeece5] p-5 text-slate-900
              shadow-[0_24px_70px_rgba(0,0,0,0.35)]
              sm:p-6
            "
                    >
                        <button
                            type="button"
                            aria-label="Đóng thông tin sách"
                            onClick={closePreview}
                            className="
                absolute right-3 top-3 z-10
                rounded-full bg-white/10 p-2 text-slate-900
                transition hover:bg-white/20 hover:text-white
                focus-visible:outline-2
               
              "
                        >
                            <X aria-hidden="true" className="size-4" />
                        </button>

                        <div className="grid gap-5 sm:grid-cols-[190px_minmax(0,1fr)]">
                            {/* Bìa bên trái */}
                            <div
                                className="
                  relative mx-auto aspect-2/3 w-32
                  overflow-hidden rounded-2xl bg-white/5
                  sm:w-full
                "
                            >
                                <Image
                                    src={book.coverImage}
                                    alt={`Bìa sách ${book.title}`}
                                    fill
                                    sizes="(max-width: 640px) 128px, 190px"
                                    className="object-cover"
                                />
                            </div>

                            {/* Thông tin bên phải */}
                            <div className="flex min-w-0 flex-col">
                                <h3 className="pr-6 text-xl font-bold leading-8 sm:text-2xl">
                                    {book.title}
                                </h3>

                                <p className="mt-2 text-sm text-slate-900">
                                    {book.author || "Chưa có thông tin tác giả"}
                                </p>

                                {!!book.categories?.length && (
                                    <div className="mt-4 flex flex-wrap gap-2">
                                        {book.categories.slice(0, 3).map((category) => (
                                            <span
                                                key={category}
                                                className="
                          rounded-full bg-emerald-400/10
                          px-3 py-1 text-xs font-medium
                          text-slate-900
                        "
                                            >
                                                {category}
                                            </span>
                                        ))}
                                    </div>
                                )}

                                {book.language && (
                                    <p className="mt-3 text-xs text-slate-900">
                                        Ngôn ngữ: {book.language}
                                    </p>
                                )}

                                <p className="mt-4 line-clamp-4 text-sm leading-6 text-slate-900">
                                    {book.description ||
                                        "Khám phá nội dung và thông tin chi tiết của cuốn sách."}
                                </p>

                                <div className="mt-auto pt-5">
                                    <Link
                                        href={`/books/${book.slug}`}
                                        className="
                      inline-flex items-center justify-center gap-2
                      rounded-full bg-emerald-500 px-5 py-3
                      text-sm font-semibold text-white
                      transition
                      focus-visible:outline-2
                      focus-visible:outline-offset-4
                    
                    "
                                    >
                                        <BookOpen aria-hidden="true" className="size-5" />
                                        Xem chi tiết
                                    </Link>
                                </div>
                            </div>
                        </div>
                    </div>,
                    document.body,
                )}
        </article>
    );
}
export default function BookPages() {
    const [books, setBooks] = useState<Book[]>([]);
    const [searchValue, setSearchValue] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("Tất cả");
    const [sortOption, setSortOption] = useState<SortOption>("newest");

    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");

    useEffect(() => {
        async function loadBooks() {
            try { //thực hiện tải dữ liệu
                setIsLoading(true)
                setErrorMessage("");

                const response = await fetch("api/books") //gửi yêu cầu đến GET

                const result = await response.json() //đọc nội dung responded và chuyển json thành gt javaScript

                if (!response.ok || !result.success) {
                    throw new Error(
                        result.message || "không thể tải danh sách.",
                    );
                }
                setBooks(result.data);

            } catch (error) {
                console.error("Load books:", error);

                setErrorMessage(
                    error instanceof Error
                        ? error.message
                        : "Đã xảy ra lỗi khi tải danh sách"
                );
            } finally {
                setIsLoading(false);
            }
        }
        loadBooks();
    }, []);

    const categories = useMemo(() => {
        const categorySet = new Set<string>(); //tạo Set chưa chuỗi và từ loại các giá trị trùng

        books.forEach((book) => { //duyệt từng cuốn sách
            book.categories?.forEach((category) => {
                categorySet.add(category);
            });
        });
        return ["Tất cả", ...Array.from(categorySet).sort()];
    }, [books]);

    const filteredBooks = useMemo(() => {
        const normalizedSearch = searchValue.trim().toLocaleLowerCase("vi");

        const result = books.filter((book) => {
            const title = book.title.toLocaleLowerCase("vi");
            const author = (book.author ?? "").toLocaleLowerCase("vi");

            const matchesSearch =
                normalizedSearch.length === 0 ||
                title.includes(normalizedSearch) ||
                author.includes(normalizedSearch);

            const matchesCategory =
                selectedCategory === "Tất cả" ||
                book.categories?.includes(selectedCategory);

            return matchesSearch && matchesCategory;
        });

        return [...result].sort((firstBook, secondBook) => {
            if (sortOption === "title-asc") {
                return firstBook.title.localeCompare(secondBook.title, "vi");
            }

            if (sortOption === "title-desc") {
                return secondBook.title.localeCompare(firstBook.title, "vi");
            }

            return 0;
        });
    }, [books, searchValue, selectedCategory, sortOption]);

    function clearFilters() {
        setSearchValue("");
        setSelectedCategory("Tất cả");
        setSortOption("newest");
    }

    if (isLoading) {
        return (
            <main className="min-h-screen bg-[#eeece5] px-4 pt-4 pb-16 sm:px-6 lg:px-8">
                <div className="mx-auto max-w-7xl">
                    <div className="mb-12 text-center">
                        <div className="mx-auto h-10 w-72 animate-pulse rounded-xl bg-slate-200" />

                        <div className="mx-auto mt-4 h-5 w-96 max-w-full animate-pulse rounded-lg bg-slate-200" />
                    </div>

                    <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                        {Array.from({ length: 10 }).map((_, index) => (
                            <div
                                key={index}
                                className="animate-pulse"
                            >
                                <div className="aspect-2/3 rounded-3xl bg-slate-200" />
                                <div className="mt-4 h-5 rounded bg-slate-200" />
                                <div className="mt-2 h-4 w-2/3 rounded bg-slate-200" />
                            </div>
                        ))}
                    </div>
                </div>
            </main>
        );
    }

    return (
        <main className="min-h-screen bg-[#eeece5] px-4 pt-4 pb-12 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-7xl">
                <div className="mx-auto grid max-w-full grid-cols-1 items-center gap-8 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-10">
                    {/* Nội dung bên trái */}
                    <header className="min-w-0 text-left">
                        <p className="mt-4 md:mt-4 text-xs font-bold uppercase tracking-[0.2em] text-emerald-700 sm:text-sm sm:tracking-[0.25em]">
                            Thư viện BookEase
                        </p>

                        <h1 className="mt-4 bg-linear-to-r from-emerald-950 via-emerald-700 to-teal-600 bg-clip-text text-3xl font-bold leading-tight tracking-tight text-transparent sm:text-4xl lg:text-5xl">
                            Mỗi cuốn sách là một thế giới thu nhỏ
                        </h1>

                        <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
                            Khám phá những câu chuyện hấp dẫn, lựa chọn cuốn sách phù hợp
                            và bắt đầu hành trình đọc của bạn.
                        </p>
                    </header>

                    {/* Ảnh bên phải */}
                    <div className="relative aspect-[6/3] w-full overflow-hidden">
                        <Image
                            src="/kho-sach.jpg"
                            alt="Góc đọc sách của BookEase"
                            fill
                            sizes="(max-width: 1024px) 100vw, 50vw"
                            className="object-cover"
                        />
                        {/* mờ dần theo trên-dưới */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0"
                            style={{
                                background: `
        linear-gradient(to right, #eeece5, transparent 18%, transparent 82%, #eeece5),
        linear-gradient(to bottom, #eeece5, transparent 18%, transparent 82%, #eeece5)
      `,
                            }}
                        />
                        {/* Mờ dần ở mép trái */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-linear-to-r from-[#eeece5] to-transparent sm:w-24"
                        />

                        {/* Mờ dần ở mép phải */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-linear-to-l from-[#eeece5] to-transparent sm:w-24"
                        />
                    </div>
                </div>

                {/* Tìm kiếm và bộ lọc */}
                <section
                    aria-label="Tìm kiếm và lọc sách"
                    className="mt-6"
                >
                    <div className="mx-auto w-full max-w-4xl rounded-2xl  px-4 py-3 sm:px-5">
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                            <div className="w-full min-w-0 lg:max-w-sm lg:flex-1">
                                <label
                                    htmlFor="book-search"
                                    className="mb-2 block cursor-pointer text-sm font-semibold text-slate-700"
                                >

                                </label>

                                <div className="relative">
                                    <svg
                                        aria-hidden="true"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        className="
                    absolute left-4 top-1/2 size-5
                    -translate-y-1/2 text-slate-400
                  "
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth="2"
                                            d="m21 21-4.35-4.35m2.1-5.4a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z"
                                        />
                                    </svg>

                                    <input
                                        id="book-search"
                                        type="search"
                                        value={searchValue}
                                        onChange={(event) =>
                                            setSearchValue(event.target.value)
                                        }
                                        placeholder="Nhập tên sách hoặc tác giả..."
                                        className="
                    h-10 py-2 w-full cursor-pointer rounded-2xl
                    border border-slate-200 bg-white
                     pl-12 pr-4 text-base text-slate-800
                    outline-none transition
                    placeholder:text-slate-400
                  "
                                    />
                                </div>
                            </div>
                            <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:w-auto lg:grid-cols-[180px_200px]">
                                <div>
                                    <label
                                        htmlFor="book-category"
                                        className="mb-2 block text-sm font-semibold text-slate-700"
                                    >

                                    </label>

                                    <select
                                        id="book-category"
                                        value={selectedCategory}
                                        onChange={(event) =>
                                            setSelectedCategory(event.target.value)
                                        }
                                        className="
                  min-h-10 w-full cursor-pointer rounded-2xl
                  border border-slate-200 bg-white
                  px-4 py-2 text-base text-slate-700
                  outline-none transition
          
                "
                                    >
                                        {categories.map((category) => (
                                            <option
                                                key={category}
                                                value={category}
                                            >
                                                {category}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label
                                        htmlFor="book-sort"
                                        className="mb-2 block text-sm font-semibold text-slate-700"
                                    >

                                    </label>

                                    <select
                                        id="book-sort"
                                        value={sortOption}
                                        onChange={(event) =>
                                            setSortOption(
                                                event.target.value as SortOption,
                                            )
                                        }
                                        className="
                  min-h-10 cursor-pointer w-full rounded-2xl
                  border border-slate-200 bg-white
                  px-4 py-2 text-base text-slate-700
                  outline-none transition
             
                "
                                    >

                                        <option className="text-sm" value="newest">
                                            Mặc định
                                        </option>
                                        <option className="text-sm" value="title-asc">
                                            Tên sách: A đến Z
                                        </option>
                                        <option className="text-sm" value="title-desc">
                                            Tên sách: Z đến A
                                        </option>

                                    </select>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Thông tin kết quả
                <div className="flex flex-wrap items-end justify-end gap-4">


                    {(searchValue.trim() !== "" ||
                        selectedCategory !== "Tất cả" ||
                        sortOption !== "newest") && (
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="min-h-11 rounded-full  bg-white px-5 py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                            >
                            </button>
                        )}
                </div> */}

                {/* Thông báo lỗi */}
                {errorMessage && (
                    <div
                        role="alert"
                        className="
              mt-8 rounded-2xl border border-red-200
              bg-red-50 p-5 text-center text-red-700
            "
                    >
                        <p className="font-semibold">
                            Không thể tải kho sách
                        </p>

                        <p className="mt-1 text-sm">
                            {errorMessage}
                        </p>
                    </div>
                )}

                {/* Danh sách sách */}
                {!errorMessage && filteredBooks.length > 0 && (
                    <section
                        aria-label="Danh sách sách"
                        className="relative isolate mt-8"
                    >
                        {/* Nền kem chuyển nhẹ sang nền trang */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-60 rounded-t-[32px] bg-linear-to-b from-white to-transparent sm:h-80"
                        />

                        <div className="grid grid-cols-2 gap-x-5 gap-y-10 px-4 py-6 sm:gap-x-8 sm:px-6 sm:py-8 lg:grid-cols-4 lg:gap-x-10">
                            {filteredBooks.map((book, index) => (
                                <BookPreviewCard
                                    key={book._id || book.slug}
                                    book={book}
                                    index={index}
                                />
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </main>
    );
}
