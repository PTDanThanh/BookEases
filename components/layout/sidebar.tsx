import Link from "next/link";

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
}

const items = [
  { label: "Trang chủ", href: "/", icon: "⌂" },
  { label: "Kho sách", href: "/warehouse", icon: "▤" },
  { label: "Lưu trữ yêu thích", href: "/save", icon: "♡" },
];

export default function Sidebar({ isOpen, setIsOpen }: SidebarProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        className="fixed inset-0 z-40 bg-black/40"
        onClick={() => setIsOpen(false)}
        aria-label="Đóng menu"
      />
      <aside
        className="
        fixed left-0 top-16 bottom-0 z-50
        w-60 overflow-y-auto
        bg-white p-6 shadow-xl rounded-2xl
    "
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[18px] font-bold text-emerald-700">Menu BookEase</h2>

          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="rounded-md hover:bg-gray-100"
            aria-label="Đóng menu"
          >
            ×
          </button>
        </div>

        <nav aria-label="Điều hướng chính" className="">
          <ul className="space-y-2">
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-4 py-3 font-medium text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                >
                  <span aria-hidden="true" className="text-xl">{item.icon}</span>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
    </>
  );
}