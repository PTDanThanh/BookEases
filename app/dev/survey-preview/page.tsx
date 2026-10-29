
"use client";

import { useState } from "react";

// [SỬA] Thay đường dẫn này bằng vị trí thực tế của UsabilitySurvey.
import { UsabilitySurvey } from "@/components/research/usability-survey";

export default function SurveyPreviewPage() {
    const [busy, setBusy] = useState(false);

    return (
        <main className="min-h-dvh bg-slate-100 px-4 py-8">
            <div className="mx-auto max-w-2xl">
                <h1 className="mb-2 text-2xl font-bold text-slate-900">
                    BookEase — Survey Preview
                </h1>

                <p className="mb-6 text-sm text-slate-600">
                    Trang xem trước giao diện khảo sát.
                    Dữ liệu thử nghiệm sẽ không được gửi lên hệ thống.
                </p>

                <UsabilitySurvey
                    uiVersion="V1"
                    busy={busy}
                    presentation="inline"
                    onSubmit={async ({ ageGroup, answers }) => {
                        setBusy(true);

                        try {
                            // [MỚI] Chỉ kiểm tra dữ liệu trên trình duyệt.
                            console.log("Nhóm tuổi:", ageGroup);
                            console.log("10 câu SUS:", answers);

                            alert("Gửi thử thành công! Không lưu vào database.");
                        } finally {
                            setBusy(false);
                        }
                    }}
                />
            </div>
        </main>
    );
}
