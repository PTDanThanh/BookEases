"use client";

import { useEffect, useState } from "react";

type Props = {
    open: boolean;
    storageKey: string;
    preview?: boolean;
    title?: string;
    message?: string;
};

export default function NotificationToast({
    open,
    storageKey,
    preview = false,
    title = "Những cuốn sách bạn có thể thích",
    message = "Chúng mình đã tìm thấy những cuốn sách phù hợp với thể loại bạn vừa chọn.",
}: Props) {
    const [visible, setVisible] = useState(false);
    const [fading, setFading] = useState(false);

    useEffect(() => {
        if (!open) return;

        // Preview được phép hiển thị lại nhiều lần.
        if (!preview) {
            try {
                if (sessionStorage.getItem(storageKey) === "1") {
                    return;
                }
                sessionStorage.setItem(storageKey, "1");
            } catch {
                // Vẫn cho phép hiển thị nếu storage không khả dụng.
            }
        }

        const showTimer = window.setTimeout(() => {
            setFading(false);
            setVisible(true);
        }, 0);

        return () => window.clearTimeout(showTimer);
    }, [open, storageKey, preview]);

    useEffect(() => {
        if (!visible) return;

        const fadeTimer = window.setTimeout(() => {
            setFading(true);
        }, 6000);

        const hideTimer = window.setTimeout(() => {
            setVisible(false);
        }, 6400);

        return () => {
            window.clearTimeout(fadeTimer);
            window.clearTimeout(hideTimer);
        };
    }, [visible]);

    if (!visible) return null;

    return (
        <aside
            role="status"
            aria-live="polite"
            className={`
  fixed right-4 top-5 z-[150]
  w-[calc(100vw-2rem)] max-w-[360px]
  rounded-[22px]
  border border-emerald-200/70
  bg-emerald-100/60
  p-4
  shadow-[0_12px_45px_rgba(16,185,129,0.16)]
  backdrop-blur-xl
  transition-all duration-[400ms] ease-out
  ${fading
                    ? "pointer-events-none -translate-y-3 opacity-0"
                    : "translate-y-0 opacity-100"
                }
`}
        >
            <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center  text-xl text-white">
                    📚
                </div>

                <div className="min-w-0 flex-1">
                    <h3 className="mt-1 text-sm font-bold text-slate-900">
                        {title}
                    </h3>

                    <p className="mt-1 text-sm leading-relaxed text-slate-600">
                        {message}
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => setFading(true)}
                    aria-label="Đóng thông báo"
                    className="text-lg text-slate-400 hover:text-slate-700"
                >
                    ×
                </button>
            </div>
        </aside>
    );
}