import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { connectMongoDB } from "@/lib/mongodb";
import Book from "@/models/book";
// [SỬA] Chọn giao diện V1/V2 mà không đổi logic dữ liệu.
import VersionedBookReader from "@/components/v1/versioned-book-reader";


interface Chapter {
  title: string;
  slug: string;
  order: number;
  content: string;
}

interface ReaderBook {
  title: string;
  slug: string;
  author: string;
  chapters: Chapter[];
}

interface ReaderPageProps {
  params: Promise<{ slug: string; chapter: string }>;
  searchParams: Promise<{ page?: string; offset?: string }>;
}

export default async function ReaderPage({
  params,
  searchParams,
}: ReaderPageProps) {
  const { slug, chapter } = await params;
  const { page, offset } = await searchParams;

  await connectMongoDB();

  const book = (await Book.findOne({ slug }).lean()) as ReaderBook | null;

  if (!book) notFound();

  const chapters = [...book.chapters].sort((a, b) => a.order - b.order);

  // [DEBUG] Kiểm tra nội dung chương lấy trực tiếp từ MongoDB.
  console.log(
    "[SERVER BOOK CONTENT]",
    chapters.map((chapter) => ({
      slug: chapter.slug,
      contentLength: chapter.content?.length ?? 0,
    }))
  );
  if (!chapters.some((item) => item.slug === chapter)) {
    notFound();
  }

  const requestedPage = Number(page ?? "1");
  const requestedOffset = offset === undefined ? undefined : Number(offset);

  return (
    <main className="min-h-screen bg-[#eeece5] px-3 py-3 sm:px-6">
      <div className="mx-auto max-w-7xl">

        <VersionedBookReader
          key={book.slug}
          title={book.title}
          author={book.author}
          bookHref={`/books/${book.slug}`}
          chapters={chapters}
          initialChapter={chapter}
          initialPage={
            Number.isInteger(requestedPage) && requestedPage > 0
              ? requestedPage
              : 1
          }
          initialOffset={
            requestedOffset !== undefined &&
              Number.isInteger(requestedOffset) &&
              requestedOffset >= 0
              ? requestedOffset
              : undefined
          }
        />
      </div>
    </main>
  );
}