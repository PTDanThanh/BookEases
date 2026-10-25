"use client";

import { useMemo } from "react";
import type { ComponentProps } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

import BookReader from "@/components/ui/book-render";

type Props = ComponentProps<typeof BookReader>;

type Chapter = Props["chapters"][number];

// [MỚI] Xử lý dữ liệu chương bị trùng slug.
// Ưu tiên bản ghi có nội dung dài hơn.
// Không thay đổi dữ liệu trong MongoDB.
function getUniqueChapters(chapters: Props["chapters"]): Chapter[] {
    const chapterMap = new Map<string, Chapter>();

    for (const chapter of chapters) {
        const existing = chapterMap.get(chapter.slug);

        if (!existing) {
            chapterMap.set(chapter.slug, chapter);
            continue;
        }

        const existingLength = existing.content?.trim().length ?? 0;
        const currentLength = chapter.content?.trim().length ?? 0;

        // [SỬA] Thay bản ghi rỗng bằng bản ghi có nội dung.
        if (currentLength > existingLength) {
            chapterMap.set(chapter.slug, chapter);
        }
    }

    return [...chapterMap.values()].sort(
        (a, b) => a.order - b.order,
    );
}

// [MỚI] Tránh lặp "Chương 1: Chương 1: ..."
function getChapterTitle(chapter: Chapter): string {
    const title = chapter.title.trim();

    if (/^chương\s+\d+\b/i.test(title)) {
        return title;
    }

    return `Chương ${chapter.order}: ${title}`;
}
// [MỚI] Định dạng nội dung sách cho V1.
// Giữ các đoạn HTML có sẵn, bổ sung xuống dòng cho văn bản thuần.
function formatChapterContent(content: string): string {
    if (!content?.trim()) return "";

    // Nếu nội dung đã có cấu trúc HTML, giữ nguyên.
    if (/<(?:p|div|h[1-6]|ul|ol|blockquote)\b/i.test(content)) {
        return content;
    }

    // Chuyển các đoạn cách nhau bằng dòng trống thành thẻ <p>.
    return content
        .replace(/\r\n?/g, "\n")
        .split(/\n\s*\n/)
        .filter((paragraph) => paragraph.trim())
        .map((paragraph) => `<p>${paragraph.trim()}</p>`)
        .join("\n");
}
// [MỚI] V1 đọc nội dung liên tục bằng cuộn dọc.

export default function StandardBookReader(props: Props) {
    const router = useRouter();

    // [SỬA] Loại trùng trước khi xác định chương hiện tại.
    const chapters = useMemo(
        () => getUniqueChapters(props.chapters),
        [props.chapters],
    );

    // [SỬA] Lấy chương theo URL thay vì lưu state riêng.
    // Khi chuyển chương bằng Next.js, initialChapter sẽ được cập nhật.
    const currentIndex = chapters.findIndex(
        (chapter) => chapter.slug === props.initialChapter,
    );

    const currentChapter =
        currentIndex >= 0 ? chapters[currentIndex] : undefined;

    // [DEBUG] Kiểm tra định dạng nội dung chương.
    const content = currentChapter?.content ?? "";

    console.log("[V1 CONTENT FORMAT]", {
        length: content.length,
        first500: content.slice(0, 500),
        paragraphTags: (content.match(/<p\b/gi) ?? []).length,
        breakTags: (content.match(/<br\s*\/?>/gi) ?? []).length,
        newlineCount: (content.match(/\n/g) ?? []).length,
    });


    const previousChapter =
        currentIndex > 0 ? chapters[currentIndex - 1] : undefined;

    const nextChapter =
        currentIndex >= 0 ? chapters[currentIndex + 1] : undefined;

    // [MỚI] Định dạng nội dung V1 trước khi hiển thị.
    const formattedContent = useMemo(
        () => formatChapterContent(currentChapter?.content ?? ""),
        [currentChapter?.content]
    );

    function chapterHref(slug: string): string {
        return `${props.bookHref}/read/${encodeURIComponent(slug)}`;
    }


    function handleChapterChange(slug: string) {
        if (
            slug === props.initialChapter ||
            !chapters.some((chapter) => chapter.slug === slug)
        ) {
            return;
        }

        // [SỬA] Điều hướng bằng Next.js, không reload toàn bộ trang.
        router.push(chapterHref(slug));
    }

    // [MỚI] Chia đoạn nội dung dài cho giao diện đọc V1.
    // Không thay đổi dữ liệu gốc trong MongoDB.
    function formatChapterContent(content: string): string {
        if (!content.trim()) return "";

        // [GIỮ] Nội dung HTML được phân tích bằng DOMParser.
        const parser = new DOMParser();
        const document = parser.parseFromString(content, "text/html");

        const paragraphs = Array.from(
            document.body.querySelectorAll("p")
        );

        // [GIỮ] Nếu có nhiều đoạn văn, giữ nguyên cấu trúc gốc.
        if (paragraphs.length > 1) {
            return content;
        }

        const text = document.body.textContent?.trim() ?? "";

        if (!text) return "";

        // [MỚI] Tách theo dấu kết thúc câu.
        const sentences =
            text.match(/[^.!?…]+(?:[.!?…]+|$)/g) ?? [text];

        const result: string[] = [];
        let current = "";

        // [MỚI] Mỗi đoạn khoảng 350–550 ký tự.
        for (const sentence of sentences) {
            const value = sentence.trim();

            if (!value) continue;

            if (current.length >= 350) {
                result.push(current.trim());
                current = "";
            }

            current += (current ? " " : "") + value;
        }

        if (current.trim()) {
            result.push(current.trim());
        }

        // [MỚI] Tạo các thẻ p bằng DOM để escape nội dung an toàn.
        const container = document.createElement("div");

        for (const paragraph of result) {
            const element = document.createElement("p");
            element.textContent = paragraph;
            container.appendChild(element);
        }

        return container.innerHTML;
    }
    return (
        <main className="mx-auto w-full max-w-6xl">
            <Link
                href={props.bookHref}
                className="inline-flex min-h-11 items-center gap-2 text-[16px] font-medium text-emerald-800 hover:underline"
            >
                <ChevronLeft
                    className="h-4 w-4"
                    aria-hidden="true"
                />
                Quay lại thông tin sách
            </Link>

            <section className=" p-5 sm:p-7">
                <h1 className="w-fit bg-gradient-to-r from-emerald-600 via-emerald-400 to-emerald-300 bg-clip-text text-4xl font-bold text-transparent">
                    {props.title}
                </h1>

                <p className="mt-2 text-[18px] text-slate-600">
                    Tác giả: {props.author}
                </p>


                {/* <select
                    id="v1-chapter-select"
                    value={currentChapter?.slug ?? ""}
                    onChange={(event) =>
                        handleChapterChange(event.target.value)
                    }
                    className="block mx-auto mt-2 min-h-10 w-full max-w-lg rounded-3xl border border-slate-300 bg-white px-2 py-2 text-center text-slate-900"
                >
                    {!currentChapter && (
                        <option value="" disabled>
                            Không tìm thấy chương
                        </option>
                    )}

                    {chapters.map((chapter) => (
                        <option
                            key={chapter.slug}
                            value={chapter.slug}
                        >
                            {getChapterTitle(chapter)}
                        </option>
                    ))}
                </select> */}
            </section>

            {/* [MỚI] Nội dung V1 hiển thị cuộn dọc. */}
            <article
                key={props.initialChapter}
                className="rounded-xl px-5 py-8 sm:px-10 sm:py-8"
            >
                {currentChapter ? (
                    <>
                        <header className=" border-b border-slate-200 pb-6 text-center">

                            <h2 className=" text-2xl font-bold leading-snug text-slate-900">
                                {getChapterTitle(currentChapter)}
                            </h2>
                        </header>

                        {/* [SỬA] Hiển thị HTML đầy đủ của chương.
                            Không dùng PageFlipReader và không chia trang. */}
                        {currentChapter.content?.trim() ? (
                            <div
                                className={[
                                    "break-words font-serif text-[18px] leading-[2] text-slate-800",
                                    "[&_p]:mb-6",
                                    "[&_p]:indent-8",
                                    "[&_p]:text-justify",
                                    "[&_p:last-child]:mb-0",
                                    "[&_h1]:my-6 [&_h1]:text-2xl [&_h1]:font-bold",
                                    "[&_h2]:my-5 [&_h2]:text-xl [&_h2]:font-bold",
                                    "[&_blockquote]:my-5 [&_blockquote]:border-l-4",
                                    "[&_blockquote]:border-emerald-500 [&_blockquote]:pl-4",
                                ].join(" ")}
                                // [SỬA] Định dạng các đoạn văn trước khi hiển thị.
                                dangerouslySetInnerHTML={{
                                    __html: formattedContent,
                                }}
                            />
                        ) : (
                            <p className="text-slate-500">
                                Chương này chưa có nội dung.
                            </p>
                        )}

                        <footer className="mt-12 border-t border-slate-200 pt-6">
                            <p className="mb-5 text-center text-sm text-slate-500">
                                — Hết chương {currentChapter.order} —
                            </p>

                            <div className="flex flex-wrap items-center justify-between gap-3">
                                {previousChapter ? (
                                    <Link
                                        href={chapterHref(previousChapter.slug)}
                                        className="inline-flex min-h-11 items-center gap-2 rounded-4xl border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50"
                                    >
                                        <ChevronLeft
                                            className="h-4 w-4"
                                            aria-hidden="true"
                                        />
                                        Chương trước
                                    </Link>
                                ) : (
                                    <span />
                                )}

                                {nextChapter && (
                                    <Link
                                        href={chapterHref(nextChapter.slug)}
                                        className="inline-flex min-h-11 items-center gap-2 rounded-4xl bg-emerald-700 px-5 py-2 font-semibold text-white hover:bg-emerald-800"
                                    >
                                        Chương tiếp theo
                                        <ChevronRight
                                            className="h-4 w-4"
                                            aria-hidden="true"
                                        />
                                    </Link>
                                )}
                            </div>
                        </footer>
                    </>
                ) : (
                    <p className="text-slate-600">
                        Không tìm thấy chương sách.
                    </p>
                )}
            </article>
        </main >
    );
}