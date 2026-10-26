import { notFound } from "next/navigation";

import { connectMongoDB } from "@/lib/mongodb";
import Book from "@/models/book";

// [GIỮ] Component lựa chọn giao diện V1/V2
import VersionedBookReader from "@/components/v1/versioned-book-reader";

// [GIỮ] Kiểu dữ liệu chương sách
interface Chapter {
  title: string;
  slug: string;
  order: number;
  content: string;
}

// [GIỮ] Kiểu dữ liệu sách
interface ReaderBook {
  title: string;
  slug: string;
  author: string;
  chapters: Chapter[];
}

// [GIỮ] Next.js 16 sử dụng Promise cho params và searchParams
interface ReaderPageProps {
  params: Promise<{
    slug: string;
    chapter: string;
  }>;

  searchParams: Promise<{
    page?: string;
    offset?: string;
  }>;
}

export default async function ReaderPage({
  params,
  searchParams,
}: ReaderPageProps) {
  // [GIỮ] Lấy tham số URL
  const { slug, chapter } = await params;
  const { page, offset } = await searchParams;

  // [GIỮ] Kết nối MongoDB
  await connectMongoDB();

  // [SỬA] Chỉ lấy các trường cần thiết cho trang đọc sách
  const book = (await Book.findOne({ slug })
    .select("title slug author chapters")
    .lean()) as ReaderBook | null;

  if (!book) {
    notFound();
  }

  // [SỬA] Kiểm tra danh sách chương trước khi sử dụng
  const chapters = Array.isArray(book.chapters)
    ? [...book.chapters].sort((a, b) => a.order - b.order)
    : [];

  // [GIỮ] Kiểm tra chương đang được yêu cầu
  const chapterExists = chapters.some(
    (item) => item.slug === chapter
  );

  if (!chapterExists) {
    notFound();
  }

  // [GIỮ] Xử lý số trang từ URL
  const requestedPage = Number(page ?? "1");

  const initialPage =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  // [GIỮ] Xử lý vị trí đọc từ URL
  const requestedOffset =
    offset === undefined ? undefined : Number(offset);

  const initialOffset =
    requestedOffset !== undefined &&
      Number.isSafeInteger(requestedOffset) &&
      requestedOffset >= 0
      ? requestedOffset
      : undefined;

  return (
    // [SỬA] Container responsive, không gây tràn ngang
    <main className="min-h-screen min-w-0 w-full overflow-x-clip bg-[#eeece5]">
      <div
        className="
          mx-auto
          w-full
          min-w-0
          max-w-[1440px]
          px-3
          py-4
          sm:px-5
          sm:py-6
          lg:px-8
          xl:px-10
        "
      >
        {/* [GIỮ] Trình đọc sách theo phiên bản V1/V2 */}
        <VersionedBookReader
          key={book.slug}
          title={book.title}
          author={book.author}
          bookHref={`/books/${book.slug}`}
          chapters={chapters}
          initialChapter={chapter}
          initialPage={initialPage}
          initialOffset={initialOffset}
        />
      </div>
    </main>
  );
}