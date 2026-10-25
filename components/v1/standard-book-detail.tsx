"use client";

import Link from "next/link";
import Image from "next/image";
import { ChevronLeft } from "lucide-react";

import FavoriteBookButton from "@/components/ui/favorite-book-button";

export interface StandardChapter {
    title: string;
    slug: string;
    order: number;
}

export interface StandardBookDetailData {
    id: string;
    title: string;
    slug: string;
    author: string;
    illustrator?: string;
    description: string;
    coverImage: string;
    language: string;
    categories: string[];
    publishedYear?: number;
    chapters: StandardChapter[];
    copyright?: {
        license?: string;
        sourceName: string;
        sourceUrl: string;
    };
}

// [MỚI] Trang chi tiết sách dành riêng cho V1.
// [GIỮ] Đường dẫn đọc sách và chức năng lưu sách.
export default function StandardBookDetail({
    book,
}: {
    book: StandardBookDetailData;
}) {
    const firstChapter = book.chapters[0];

    return (
        <main className="min-h-screen bg-[#f7fafc] px-3 py-8 sm:px-6">
            <div className="mx-auto max-w-5xl">
                <Link
                    href="/home"
                    className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-emerald-800 hover:underline"
                >
                    <ChevronLeft className="h-4 w-4" />
                    Quay lại danh sách sách
                </Link>

                <section className="mt-6  p-5 sm:p-8">
                    <div className="grid gap-8 sm:grid-cols-[180px_1fr]">
                        <div>
                            <div className="relative aspect-[2/3] w-full max-w-[180px] overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                                {book.coverImage ? (
                                    <Image
                                        src={book.coverImage}
                                        alt={`Bìa sách ${book.title}`}
                                        fill
                                        sizes="180px"
                                        className="object-cover"
                                    />
                                ) : (
                                    <div className="flex h-full items-center justify-center text-sm text-slate-500">
                                        Chưa có bìa
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="min-w-0">
                            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                                {book.title}
                            </h1>

                            <p className="mt-3 text-slate-600">
                                Tác giả:{" "}
                                <span className="font-medium text-slate-900">
                                    {book.author}
                                </span>
                            </p>

                            <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-600">
                                <span>
                                    Ngôn ngữ:{" "}
                                    {book.language === "en"
                                        ? "Tiếng Anh"
                                        : "Tiếng Việt"}
                                </span>

                                {book.publishedYear && (
                                    <span>
                                        Xuất bản: {book.publishedYear}
                                    </span>
                                )}

                                <span>{book.chapters.length} chương</span>
                            </div>

                            {book.illustrator && (
                                <p className="mt-2 text-sm text-slate-600">
                                    Minh họa: {book.illustrator}
                                </p>
                            )}

                            <div className="mt-4 flex flex-wrap gap-2">
                                {book.categories.map((category) => (
                                    <span
                                        key={category}
                                        className="rounded-4xl border border-slate-200 bg-slate-50 px-3 py-1 text-sm text-slate-700"
                                    >
                                        {category}
                                    </span>
                                ))}
                            </div>

                            <div className="mt-5 flex flex-wrap gap-3">
                                {firstChapter && (
                                    <Link
                                        href={`/books/${encodeURIComponent(book.slug)}/read/${encodeURIComponent(firstChapter.slug)}`}
                                        className="inline-flex min-h-12 items-center rounded-4xl bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800"
                                    >
                                        Bắt đầu đọc
                                    </Link>
                                )}

                                <FavoriteBookButton bookId={book.id} />
                            </div>
                        </div>
                    </div>

                    <div className="mt-8 border-t border-slate-200 pt-6">
                        <h2 className="text-xl font-bold text-slate-900">
                            Giới thiệu sách
                        </h2>

                        <p className="mt-3 whitespace-pre-line break-words text-base leading-7 text-slate-700">
                            {book.description || "Chưa có mô tả."}
                        </p>

                    </div>
                </section>

                <section className="">
                    <h2 className="text-xl font-bold text-slate-900">
                        Danh sách chương
                    </h2>

                    <div className="mt-4 space-y-3">
                        {book.chapters.map((chapter) => (
                            <Link
                                key={chapter.slug}
                                href={`/books/${encodeURIComponent(book.slug)}/read/${encodeURIComponent(chapter.slug)}`}
                                className="block rounded-lg border border-slate-200 bg-white px-5 py-4 hover:border-emerald-500 hover:bg-emerald-50"
                            >
                                <span className="text-sm text-slate-500">
                                    Chương {chapter.order}
                                </span>

                                <p className="mt-1 font-medium text-slate-900">
                                    {chapter.title}
                                </p>
                            </Link>
                        ))}
                    </div>
                </section>
                {/* 
                <footer className="mt-8 border-t border-slate-200 pt-5 text-sm text-slate-600">
                    <p>
                        Nguồn:{" "}
                        {book.copyright?.sourceUrl ? (
                            <a
                                href={book.copyright.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-emerald-800 hover:underline"
                            >
                                {book.copyright.sourceName || "Xem nguồn"}
                            </a>
                        ) : (
                            book.copyright?.sourceName ||
                            "Chưa cập nhật nguồn"
                        )}
                    </p>

                    {book.copyright?.license && (
                        <p className="mt-2">
                            Trạng thái bản quyền:{" "}
                            {book.copyright.license}
                        </p>
                    )}
                </footer> */}
            </div>
        </main>
    );
}