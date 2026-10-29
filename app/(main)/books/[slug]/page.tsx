import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { connectMongoDB } from "@/lib/mongodb";
import Book from "@/models/book";
import { ChevronLeft, ChevronRight } from "lucide-react";
import BookDescription from "@/components/ui/bookdesc";
import FavoriteBookButton from "@/components/ui/favorite-book-button";
// [MỚI] Điều hướng giao diện V1/V2.
import VersionedBookDetail from "@/components/v1/versioned-book-detail";

interface Chapter {
  title: string;
  slug: string;
  order: number;
}

interface BookDetail {
  _id: { toString(): string };
  title: string;
  slug: string;
  author: string;
  illustrator?: string;
  description: string;
  coverImage: string;
  language: string;
  categories: string[];
  publishedYear?: number;
  chapters: Chapter[];

  copyright: {
    license?: string;
    sourceName: string;
    sourceUrl: string;
  };
}

interface BookDetailPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export default async function BookDetailPage({
  params,
}: BookDetailPageProps) {
  const { slug } = await params;

  await connectMongoDB();

  const book = (await Book.findOne({ slug })
    .select("-chapters.content")
    .lean()) as BookDetail | null;

  if (!book) {
    notFound();
  }

  const chapters = [...book.chapters].sort(
    (first, second) => first.order - second.order,
  );

  const firstChapter = chapters[0];
  // [MỚI] Chuyển dữ liệu Mongoose thành dữ liệu đơn giản
  // trước khi truyền xuống Client Component.
  const standardBook = {
    id: book._id.toString(),
    title: book.title,
    slug: book.slug,
    author: book.author,
    illustrator: book.illustrator,
    description: book.description,
    coverImage: book.coverImage,
    language: book.language,
    categories: book.categories,
    publishedYear: book.publishedYear,
    chapters: chapters.map((chapter) => ({
      title: chapter.title,
      slug: chapter.slug,
      order: chapter.order,
    })),
    copyright: book.copyright
      ? {
        license: book.copyright.license,
        sourceName: book.copyright.sourceName,
        sourceUrl: book.copyright.sourceUrl,
      }
      : undefined,
  };
  return (
    <VersionedBookDetail book={standardBook}>
      <main className="min-h-screen bg-[#eeece5] px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <Link
            href="/warehouse"
            className="inline-flex items-center gap-2 text-[14px] font-bold text-emerald-700 transition hover:text-emerald-900"
          >
            <ChevronLeft className="h-5 w-5 inline-flex items-center" aria-hidden="true" />
            Quay lại kho sách
          </Link>

          <section className="mt-8 grid gap-10 md:grid-cols-[280px_1fr] lg:gap-16">
            <div>
              <div className="relative mx-auto aspect-[2/3] w-full max-w-[280px] overflow-hidden rounded-[28px] bg-white shadow-xl">
                <Image
                  src={book.coverImage}
                  alt={`Bìa sách ${book.title}`}
                  fill
                  priority
                  sizes="(max-width: 768px) 280px, 280px"
                  className="object-cover"
                />
              </div>
            </div>

            <div>
              {/* <p className="font-semibold text-emerald-700">
                Thư viện BookEase
              </p> */}

              <h1 className="mt-1 text-xl md:text-4xl font-bold leading-tight text-slate-900">
                {book.title}
              </h1>

              <p className="mt-4 text-[14px] md:text-lg text-slate-600">
                Tác giả:{" "}
                <span className="font-semibold text-slate-800">
                  {book.author}
                </span>
              </p>

              {book.illustrator && (
                <p className="mt-1  text-slate-500">
                  Minh họa: {book.illustrator}
                </p>
              )}

              <div className="mt-5 text-[10px] md:text-sm flex flex-wrap gap-2">
                {book.categories.map((category) => (
                  <span
                    key={category}
                    className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-medium text-emerald-800"
                  >
                    {category}
                  </span>
                ))}
              </div>

              <BookDescription description={book.description} />

              <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[12px] md:text-sm text-slate-500">
                <span>
                  Ngôn ngữ:{" "}
                  {book.language === "en" ? "Tiếng Anh" : "Tiếng Việt"}
                </span>

                {book.publishedYear && (
                  <span>Xuất bản: {book.publishedYear}</span>
                )}

                {/* <span>{chapters.length} chương</span> */}
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                {firstChapter && (
                  <Link
                    href={`/books/${book.slug}/read/${firstChapter.slug}`}
                    className="inline-flex min-h-12 items-center rounded-full bg-emerald-600 px-7 py-3 font-semibold text-white shadow-md transition hover:bg-emerald-700 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600"
                  >
                    Bắt đầu đọc
                  </Link>
                )}
                <FavoriteBookButton bookId={book._id.toString()} />
              </div>
            </div>
          </section>

          <section className="md:mt-6 mt-4">
            {/* [SỬA] Tiêu đề danh sách chương có border và bo góc */}
            <h2
              className="
    inline-flex items-center 
    rounded-4xl
    border border-white
    bg-white
    px-4 py-3
    text-[18px] font-bold text-slate-900
    shadow-sm
    md:text-[20px]
  "
            >
              Danh sách chương ({chapters.length} chương)
            </h2>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {chapters.map((chapter) => (
                <Link
                  key={chapter.slug}
                  href={`/books/${book.slug}/read/${chapter.slug}`}
                  className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-4 transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
                >
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                      Chương {chapter.order}
                    </p>

                    <p className="mt-1 font-semibold text-slate-800">
                      {chapter.title}
                    </p>
                  </div>

                  <span className="text-xl text-slate-400 transition group-hover:translate-x-1 group-hover:text-emerald-700">
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
          {/* 
          <footer className="mt-16 border-t border-slate-200 pt-6 text-sm text-slate-500">
            <p>
              Nguồn:{" "}
              {book.copyright?.sourceUrl ? (
                <a
                  href={book.copyright?.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-emerald-700 hover:underline"
                >
                  {book.copyright?.sourceName || "Xem nguồn"}
                </a>
              ) : (
                <span>
                  {book.copyright?.sourceName || "Chưa cập nhật nguồn"}
                </span>
              )}
            </p>

            {book.copyright?.license && (
              <p className="mt-2">
                Trạng thái bản quyền: {book.copyright?.license}
              </p>
            )}
          </footer> */}
        </div>
      </main>
    </VersionedBookDetail>
  );
}