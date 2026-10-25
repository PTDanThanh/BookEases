"use client";

import {
    useId,
    useRef,
    useState,
    useMemo,
    type ComponentProps,
} from "react";
import {
    BookOpen,
    ChevronDown,
    ChevronRight,
    Headphones,
    ChevronLeft,
} from "lucide-react";

import PageFlipReader from "./page-flip-reader";
import ChapterAudioReader from "./chapter-audio-reader";
import Link from "next/link"

type Props = ComponentProps<typeof PageFlipReader>;
type ReaderTab = "read" | "audio";

interface ReadPosition {
    chapter: string;
    page: number;
    offset?: number;
}

const tabs: Array<{
    value: ReaderTab;
    label: string;
    icon: typeof BookOpen;
}> = [
        {
            value: "read",
            label: "Đọc sách",
            icon: BookOpen,
        },
        {
            value: "audio",
            label: "Nghe sách",
            icon: Headphones,
        },
    ];

export default function BookReader(props: Props) {
    // 1. Trạng thái giao diện.
    const [activeTab, setActiveTab] = useState<ReaderTab>("read");
    const [chapterListOpen, setChapterListOpen] = useState(true);

    const [selectedChapter, setSelectedChapter] = useState(
        props.initialChapter,
    );

    // 2. Vị trí đọc để phục hồi khi chuyển tab.
    const [readPosition, setReadPosition] = useState<ReadPosition>({
        chapter: props.initialChapter,
        page: props.initialPage,
        offset: props.initialOffset,
    });

    const readingChapters = useMemo(
        () =>
            props.chapters.filter(
                (chapter) => chapter.slug === readPosition.chapter,
            ),
        [props.chapters, readPosition.chapter],
    );

    // Chỉ tăng khi người dùng chủ động chọn chương khác.
    const [readRevision, setReadRevision] = useState(0);

    const tabButtons = useRef<Array<HTMLButtonElement | null>>([]);
    const chapterListToggle = useRef<HTMLButtonElement | null>(null);
    const id = useId();

    const currentChapter = props.chapters.find(
        (chapter) => chapter.slug === selectedChapter,
    );
    // 4. Các thao tác.
    function selectChapter(slug: string) {
        if (
            slug === selectedChapter ||
            !props.chapters.some((chapter) => chapter.slug === slug)
        ) {
            return;
        }

        setSelectedChapter(slug);

        setReadPosition({
            chapter: slug,
            page: 1,
            offset: 0,
        });

        setReadRevision((previous) => previous + 1);
    }

    function handlePositionChange(position: {
        chapter: string;
        page: number;
        offset: number;
    }) {
        setSelectedChapter(position.chapter);

        setReadPosition((previous) => {
            if (
                previous.chapter === position.chapter &&
                previous.page === position.page &&
                previous.offset === position.offset
            ) {
                return previous;
            }

            return position;
        });

        props.onPositionChange?.(position);
    }

    function focusTab(index: number) {
        setActiveTab(tabs[index].value);
        tabButtons.current[index]?.focus();
    }

    function toggleChapterList(open: boolean) {
        setChapterListOpen(open);
        requestAnimationFrame(() => {
            chapterListToggle.current?.focus();
        });
    }

    // Đi đến chương tiếp theo theo thứ tự chương.
    const orderedChapters = [...props.chapters].sort(
        (a, b) => a.order - b.order,
    );

    const currentChapterIndex = orderedChapters.findIndex(
        (chapter) => chapter.slug === readPosition.chapter,
    );

    const nextChapter =
        currentChapterIndex >= 0
            ? orderedChapters[currentChapterIndex + 1]
            : undefined;

    const nextChapterHref = nextChapter
        ? `${props.bookHref}/read/${nextChapter.slug}?page=1`
        : null;

    // 5. Giao diện.
    return (
        <section
            className="mx-auto mt-4 w-full max-w-none"
            aria-label={`Đọc hoặc nghe sách ${props.title}`}
        >
            {/* Hai tab */}
            <div className="mb-5 flex items-center justify-between gap-4 px-2">
                <Link
                    href={props.bookHref}
                    className="inline-flex items-center gap-2 rounded text-sm font-semibold text-emerald-700 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
                >
                    <ChevronLeft aria-hidden="true" className="h-5 w-5 shrink-0" />
                    Quay lại thông tin sách
                </Link>

                <div
                    role="tablist"
                    aria-label="Chọn cách đọc sách"
                    className="
                    mx-auto mb-5 flex mr-3 w-fit justify-center gap-1
                    rounded-full border border-[#ded7c7]
                    bg-white/40 p-1
                "
                >
                    {tabs.map((tab, index) => {
                        const isActive = activeTab === tab.value;
                        const Icon = tab.icon;

                        return (
                            <button
                                key={tab.value}
                                ref={(element) => {
                                    tabButtons.current[index] = element;
                                }}
                                id={`${id}-${tab.value}-tab`}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                aria-controls={`${id}-${tab.value}-panel`}
                                tabIndex={isActive ? 0 : -1}
                                onClick={() => setActiveTab(tab.value)}
                                onKeyDown={(event) => {
                                    let nextIndex: number;

                                    switch (event.key) {
                                        case "ArrowRight":
                                            nextIndex = (index + 1) % tabs.length;
                                            break;

                                        case "ArrowLeft":
                                            nextIndex =
                                                (index - 1 + tabs.length) % tabs.length;
                                            break;

                                        case "Home":
                                            nextIndex = 0;
                                            break;

                                        case "End":
                                            nextIndex = tabs.length - 1;
                                            break;

                                        default:
                                            return;
                                    }

                                    event.preventDefault();
                                    focusTab(nextIndex);
                                }}
                                className={[
                                    "inline-flex cursor-pointer min-h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap",
                                    "rounded-full px-5 py-2.5 text-sm font-semibold",
                                    "transition-colors duration-200",
                                    "focus-visible:outline-2",
                                    "focus-visible:outline-offset-2",
                                    "focus-visible:outline-emerald-600",
                                    isActive
                                        ? "bg-emerald-700 text-white shadow-sm"
                                        : "text-slate-600 hover:bg-white/70 hover:text-emerald-800",
                                ].join(" ")}
                            >
                                <Icon aria-hidden="true" className="size-4" />
                                {tab.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div
                className={[
                    "relative mx-auto grid w-full items-start gap-3 px-2",
                    chapterListOpen
                        ? "grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)]"
                        : "grid-cols-1",
                ].join(" ")}
            >
                <aside
                    id={`${id}-chapter-list`}
                    className={[
                        "z-10 w-full",
                        chapterListOpen
                            ? "rounded-2xl border border-[#ded7c7] bg-[#fffdf5] p-4"
                            : "lg:absolute lg:left-4 lg:top-0 lg:w-auto",
                    ].join(" ")}
                >
                    <div className={chapterListOpen ? "mb-3" : ""}>
                        <button
                            ref={chapterListToggle}
                            type="button"
                            aria-expanded={chapterListOpen}
                            aria-controls={`${id}-chapter-list-items`}
                            onClick={() => toggleChapterList(!chapterListOpen)}
                            className="
                                inline-flex min-h-8  shrink-0 items-center gap-2
                                rounded-full border border-[#ded7c7]
                                bg-[#fffdf5] px-4 text-sm font-semibold
                                text-emerald-900 shadow-sm transition
                                hover:bg-slate-50 focus-visible:outline-2
                                focus-visible:outline-offset-2
                                focus-visible:outline-slate-300
                            "
                        >
                            {chapterListOpen ? (
                                <ChevronDown aria-hidden="true" className="size-4" />
                            ) : (
                                <ChevronRight aria-hidden="true" className="size-4" />
                            )}

                        </button>
                    </div>

                    <nav
                        id={`${id}-chapter-list-items`}
                        aria-label="Chọn chương sách"
                        hidden={!chapterListOpen}
                        className="
                            max-h-[25dvh] space-y-1 overflow-y-auto
                            overscroll-contain pr-1 lg:max-h-[57dvh]
                        "
                    >
                        {props.chapters.map((chapter) => {
                            const isSelected =
                                selectedChapter === chapter.slug;

                            return (
                                <button
                                    key={chapter.slug}
                                    type="button"
                                    aria-current={isSelected ? "true" : undefined}
                                    onClick={() => selectChapter(chapter.slug)}
                                    className={[
                                        "block min-h-11 w-full rounded-xl px-3 py-3",
                                        "text-left text-sm leading-6 transition-colors",
                                        "focus-visible:outline-2 focus-visible:outline-slate-300",
                                        isSelected
                                            ? "bg-emerald-100 font-semibold text-emerald-900"
                                            : "text-slate-600 hover:bg-black/5 hover:text-emerald-800",
                                    ].join(" ")}
                                >
                                    Chương {chapter.order}: {chapter.title}
                                </button>
                            );
                        })}
                    </nav>
                </aside>

                <div
                    className={[
                        "min-w-0 transition-transform duration-300 ease-out",
                        "motion-reduce:transition-none",
                        chapterListOpen
                            ? "lg:translate-x-6"
                            : "lg:translate-x-0",
                    ].join(" ")}
                >
                    {/* Tab Đọc: chỉ mount flipbook khi tab này được mở */}
                    <div
                        id={`${id}-read-panel`}
                        role="tabpanel"
                        aria-labelledby={`${id}-read-tab`}
                        hidden={activeTab !== "read"}
                        className="min-w-0"
                    >
                        {activeTab === "read" && (
                            <PageFlipReader
                                {...props}
                                key={readRevision}
                                chapters={readingChapters}
                                initialChapter={readPosition.chapter}
                                initialPage={readPosition.page}
                                initialOffset={readPosition.offset}
                                onPositionChange={handlePositionChange}
                                expanded={!chapterListOpen}
                                nextChapterHref={nextChapterHref}
                            />
                        )}
                    </div>

                    {/* Tab Nghe: unmount khi đổi tab để dừng audio */}
                    <div
                        id={`${id}-audio-panel`}
                        role="tabpanel"
                        aria-labelledby={`${id}-audio-tab`}
                        hidden={activeTab !== "audio"}
                        className="min-w-0"
                    >
                        {activeTab === "audio" &&
                            (currentChapter ? (
                                <ChapterAudioReader
                                    key={currentChapter.slug}
                                    bookHref={props.bookHref}
                                    chapter={currentChapter}
                                />
                            ) : (
                                <p
                                    role="status"
                                    className="rounded-2xl bg-[#fffdf5] p-6 text-center text-slate-500"
                                >
                                    Hãy chọn một chương để nghe.
                                </p>
                            ))}
                    </div>
                </div>
            </div>
        </section>
    );
}