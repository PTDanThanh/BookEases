import Image from "next/image";
import Link from "next/link";

export default function Hero() {
  return (
    <section className="relative -mt-[84px] min-h-[360px] overflow-hidden sm:min-h-[500px] lg:min-h-[420px]">
      {/* Ảnh nền */}
      <Image
        src="/anh-hero.png"
        alt="ảnh banner"
        fill
        priority
        sizes="100vw"
        className="object-cover object-center"
      />

      {/* Lớp phủ tối để chữ dễ đọc */}
      <div
        className="absolute inset-0 bg-linear-to-r from-black/75 via-black/45 to-black/20"
        aria-hidden="true"
      />

      {/* Nội dung Hero */}
      <div className="relative z-10 mx-auto flex min-h-[360px] max-w-[1600px] items-center px-6 pb-16 pt-28 sm:min-h-[500px] lg:min-h-[420px] lg:px-12 lg:pt-32">
        <div className="max-w-3xl">


          <h1 className="text-4xl font-bold leading-tight text-white sm:text-5xl lg:text-6xl">
            Mỗi trang sách là một kho tàng tri thức
          </h1>

          <p className="mt-6 max-w-2xl text[11px] sm:text-lg leading-8 text-white/85">
            BookEase là người bạn đồng hành cùng độc giả khám phá tri thức qua kho sách đa dạng thể loại, mang đến trải nghiệm đọc thoải mái và dễ dàng cho độc giả.
          </p>

          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              href="/warehouse"
              className="rounded-full bg-emerald-600 px-6 py-3 font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              Khám phá sách
            </Link>

            <Link
              href="/about"
              className="rounded-full border border-white/70 bg-white/10 px-6 py-3 font-semibold text-white backdrop-blur-sm transition-all hover:bg-white hover:text-emerald-800"
            >
              Tìm hiểu thêm
            </Link>
          </div>
        </div>
      </div>

    </section>
  );
}