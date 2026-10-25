import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, MessageSquare, Mail, Phone, } from "lucide-react";

const footerLinks = [
  { label: "Trang chủ", href: "/" },
  { label: "Kho sách", href: "/warehouse" },
  { label: "Thể loại", href: "/categories" },
  { label: "Lưu trữ", href: "/save" },
];

export default function Footer() {
  return (
    <footer className="bg-[#eeece5] px-4 pb-3  sm:px-6 lg:px-8">
      <div className="mx-auto max-w-full mt-6 sm:mt-0 overflow-hidden rounded-[32px] border border-emerald-100 bg-white/80 shadow-sm backdrop-blur-md">
        <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
          {/* Nội dung bên trái */}
          <div className="grid content-start gap-8 px-6 py-8 sm:grid-cols-2 sm:px-8 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,1.1fr)] xl:gap-6">
            {/* Thương hiệu */}
            <div className="min-w-0">
              <Link
                href="/"
                aria-label="BookEase — Trang chủ"
                className="inline-flex items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600"
              >
                <div className="relative h-14 w-14 shrink-0">
                  <Image
                    src="/logoBE.png"
                    alt=""
                    fill
                    sizes="56px"
                    className="object-contain"
                  />
                </div>

                <div>
                  <p className="text-2xl font-bold tracking-tight">
                    <span className="text-slate-900 [text-shadow:0_1px_0_rgba(255,255,255,0.8),0_3px_8px_rgba(15,23,42,0.25)]">
                      Book
                    </span>{" "}
                    <span className="bg-linear-to-r from-emerald-600 to-green-500 bg-clip-text text-transparent drop-shadow-[0_2px_2px_rgba(5,150,105,0.25)]">
                      Ease
                    </span>
                  </p>

                  <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                    Thư viện đọc sách
                  </p>
                </div>
              </Link>

              <div className="mt-5">
                <h3 className="text-base font-semibold text-emerald-900">
                  Liên hệ với BookEase
                </h3>

                <p className="mt-3 text-[16px] leading-7 text-slate-600">
                  Bạn có câu hỏi về BookEase hoặc muốn trao đổi thêm với
                  chúng mình? Kết nối qua các hình thức bên dưới nhé.
                </p>
                <div className="mt-1 flex flex-col">
                  <a
                    href="mailto:bookease@gmail.com"
                    className="mt-4 inline-flex max-w-full items-center gap-2 rounded text-[16px] font-semibold text-emerald-700 underline-offset-4 hover:text-emerald-900 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600"
                  >
                    <Mail aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <span className="min-w-0 break-all">
                      bookease@gmail.com
                    </span>
                  </a>
                  <a
                    href="tel:+84123456789"
                    className="mt-4 inline-flex max-w-full items-center gap-2 rounded text-[16px] font-semibold text-emerald-700 underline-offset-4 hover:text-emerald-900 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600"
                  >
                    <Phone aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <span className="min-w-0 break-all">
                      +84 123 456 789
                    </span>
                  </a>
                </div>
              </div>
            </div>

            {/* Điều hướng */}
            <nav aria-label="Điều hướng cuối trang" className="sm:mt-20 ms-0 sm:ms-20 min-w-0">
              <h2 className="text-base font-semibold text-emerald-900">
                Khám phá BookEase
              </h2>

              <ul className="mt-4 space-y-1">
                {footerLinks.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="group inline-flex items-center gap-2 rounded-full px-3 py-2 text-[16px] text-slate-600 transition-colors hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                    >
                      {item.label}

                      <ArrowUpRight
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            {/* Một lời nhắc dịu dàng */}
            <div className="mt-0 sm:mt-20 relative min-w-0 self-start overflow-hidden rounded-3xl border border-emerald-100 bg-linear-to-br from-emerald-50 to-amber-50/70 p-5">
              <div
                aria-hidden="true"
                className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-emerald-100/50 blur-2xl"
              />

              <div className="relative">
                <span className="text-xs font-medium uppercase tracking-[0.15em] text-emerald-700">
                  Một lời nhắc dịu dàng
                </span>

                <h2 className="mt-3 text-[16px] font-italic leading-7 text-emerald-900">
                  “Chúng ta không cần phép thuật để thay đổi thế giới, chúng ta đã có
                  sức mạnh của tri thức trong tay.”
                  <strong className="mt-2 flex justify-end block font-semibold text-emerald-800">
                    J.K. Rowling
                  </strong>
                </h2>

              </div>
            </div>
          </div>

          {/* Ảnh bên phải */}
          <div className="flex items-center px-6 pb-8 sm:px-8 lg:py-8 lg:pl-0">
            <div className="relative aspect-video w-full overflow-hidden rounded-3xl">
              <Image
                src="/footer.jpg"
                alt="Những quyển sách trên thảm cỏ trong khu vườn xanh với chiếc xích đu phía xa"
                fill
                sizes="(min-width: 1024px) 30vw, 100vw"
                className="object-cover"
              />
            </div>
          </div>
        </div>

        {/* Bản quyền */}
        <div className="flex flex-col items-center justify-between gap-3 border-t border-emerald-100 px-6 py-5 text-center sm:flex-row sm:px-8 sm:text-left">
          <p className="text-xs leading-6 text-slate-500">
            © {new Date().getFullYear()} BookEase.
          </p>

          <p className="text-xs leading-6 text-slate-500">
            Giữa nhịp sống vội vàng, một cuốn sách hay có thể trở thành khoảng bình yên dành riêng cho bạn.
          </p>
        </div>
      </div>
    </footer >
  );
}