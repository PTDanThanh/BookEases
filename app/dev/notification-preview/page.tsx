
"use client";

import { useState } from "react";
import NotificationToast from "@/components/ui/notification-toast";

type ToastType = "recommendation" | "explore";

export default function NotificationPreviewPage() {
    const [previewId, setPreviewId] = useState(0);
    const [toastType, setToastType] =
        useState<ToastType>("recommendation");

    function showToast(type: ToastType) {
        setToastType(type);
        setPreviewId((id) => id + 1);
    }

    return (
        <main className="min-h-screen bg-slate-100 p-6">
            <div className="mx-auto max-w-xl rounded-2xl bg-white p-6 shadow">
                <h1 className="text-2xl font-bold text-slate-900">
                    BookEase Notification Preview
                </h1>

                <p className="mt-3 text-slate-600">
                    Kiểm tra giao diện thông báo V2 mà không cần
                    đăng nhập hoặc tạo tài khoản.
                </p>

                <div className="mt-6 flex flex-wrap gap-3">
                    <button
                        type="button"
                        onClick={() => showToast("recommendation")}
                        className="rounded-xl bg-emerald-700 px-4 py-3 font-semibold text-white hover:bg-emerald-800"
                    >
                        Thông báo 1: Gợi ý sách
                    </button>

                    <button
                        type="button"
                        onClick={() => showToast("explore")}
                        className="rounded-xl bg-teal-700 px-4 py-3 font-semibold text-white hover:bg-teal-800"
                    >
                        Thông báo 2: Khám phá tiếp
                    </button>
                </div>

                <p className="mt-4 text-sm text-slate-500">
                    Số lần thử: {previewId}
                </p>

                <p className="mt-2 text-sm text-slate-500">
                    Mỗi lần nhấn sẽ hiển thị lại thông báo.
                    Chế độ preview không ảnh hưởng đến nghiên cứu.
                </p>
            </div>

            {previewId > 0 && (
                <NotificationToast
                    key={previewId}
                    open={true}
                    preview={true}
                    storageKey="bookease-notification-preview"
                    title={
                        toastType === "recommendation"
                            ? "Những cuốn sách bạn có thể thích"
                            : "Hãy kéo xuống để khám phá những điều bất ngờ!"
                    }
                    message={
                        toastType === "recommendation"
                            ? "Chúng mình đã tìm thấy những cuốn sách phù hợp với thể loại bạn vừa chọn. Hãy khám phá nhé!"
                            : "Khám phá thêm những nội dung thú vị đang chờ bạn ở phía dưới."
                    }
                />
            )}
        </main>
    );
}
