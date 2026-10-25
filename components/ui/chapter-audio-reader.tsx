"use client";

import { useEffect, useState } from "react";

interface ReadingChapter {
  title: string;
  slug: string;
  order: number;
  content: string;
  audioUrl?: string | null;
}

interface ChapterAudioReaderProps {
  bookHref: string;
  chapter: ReadingChapter;

  // Giữ tương thích với nơi gọi component hiện tại.
  cache?: Map<string, string>;
}

function htmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");

  doc.querySelectorAll("script, style, noscript").forEach((node) => {
    node.remove();
  });

  doc.querySelectorAll("br").forEach((node) => {
    node.replaceWith(doc.createTextNode("\n"));
  });

  doc
    .querySelectorAll("p, div, h1, h2, h3, h4, h5, h6, li, blockquote")
    .forEach((node) => {
      node.appendChild(doc.createTextNode("\n\n"));
    });

  return (doc.body.textContent ?? "")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function ChapterContent({
  chapter,
  audioUrl,
}: {
  chapter: ReadingChapter;
  audioUrl: string | null;
}) {
  const [text, setText] = useState<string | null>(null);
  const [audioError, setAudioError] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setText(htmlToText(chapter.content));
    });

    return () => window.cancelAnimationFrame(frame);
  }, [chapter.content]);

  return (
    <section className="rounded-2xl border border-[#ded7c7] bg-[#eeece5] p-4 shadow-sm sm:p-6">
      <h2 className="ms-2 text-2xl font-semibold text-slate-900">
        {chapter.title}
      </h2>
      <div className="mt-5 rounded-xl bg-white/60 p-4">
        {audioUrl ? (
          <>
            <audio
              controls
              preload="none"
              src={audioUrl}
              aria-label={`Nghe ${chapter.title}`}
              className="w-full"
              onCanPlay={() => setAudioError(false)}
              onError={() => setAudioError(true)}
            >
              Trình duyệt của bạn không hỗ trợ phát audio.
            </audio>

            {audioError && (

              <p role="alert" className="mt-3 text-sm text-red-700">
                Không tải được audio. Hãy kiểm tra đường dẫn MP3
                và kết nối mạng.
              </p>
            )}
          </>
        ) : (
          <p role="status" className="text-sm text-slate-600">
            Chương này chưa có audio.
          </p>
        )}
      </div>

      <article className="mt-6">
        <h3 className="font-semibold text-slate-900">
          Nội dung chương
        </h3>

        <div
          tabIndex={0}
          aria-label={`Nội dung ${chapter.title}`}
          className="mt-4 max-h-[55dvh] overflow-y-auto whitespace-pre-wrap rounded-lg pr-3 font-serif text-lg leading-8 text-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
        >
          {text === null
            ? "Đang chuẩn bị nội dung…"
            : text || "Chương này chưa có nội dung."}
        </div>
      </article>
    </section>
  );
}

export default function ChapterAudioReader({
  bookHref,
  chapter,
}: ChapterAudioReaderProps) {
  // Tạm nối file chương 1 bạn đã chép vào public/audio.
  const localAudioUrl =
    bookHref === "/books/co-gai-den-tu-hom-qua" &&
      /^chuong-(?:[1-9]|10)$/.test(chapter.slug)
      ? `/audio/co-gai-den-tu-hom-qua/${chapter.slug}.mp3`
      : null;

  // Sau này ưu tiên URL cloud được lưu trong dữ liệu chương.
  const audioUrl = chapter.audioUrl?.trim() || localAudioUrl;

  return (
    <ChapterContent
      key={JSON.stringify([
        bookHref,
        chapter.slug,
        chapter.content,
        audioUrl,
      ])}
      chapter={chapter}
      audioUrl={audioUrl}
    />
  );
}