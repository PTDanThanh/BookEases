"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function StudyWelcome() {
  const router = useRouter();

  // Trạng thái đồng ý tham gia nghiên cứu
  const [consent, setConsent] = useState(false);

  // Trạng thái xử lý yêu cầu
  const [busy, setBusy] = useState(false);

  // Thông báo lỗi
  const [error, setError] = useState("");

  // Xử lý khi người tham gia nhấn Bắt đầu trải nghiệm
  async function begin() {
    // Không xử lý nếu chưa đồng ý hoặc đang gửi yêu cầu
    if (!consent || busy) return;

    setBusy(true);
    setError("");

    try {
      // Gửi yêu cầu ghi nhận đồng ý đến server
      const response = await fetch("/api/study/consent", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
      });

      // Nếu API trả về lỗi, hiển thị mã HTTP để kiểm tra
      if (!response.ok) {
        throw new Error(
          `Không thể lưu xác nhận tham gia (HTTP ${response.status}).`
        );
      }

      // Chỉ chuyển trang sau khi server xác nhận thành công
      router.push("/register");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Có lỗi xảy ra. Vui lòng thử lại."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <section className="w-full max-w-lg rounded-2xl bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold">
          Cùng cải thiện BookEase
        </h1>

        <p className="mt-3 text-slate-600">
          Bạn sẽ thực hiện các nhiệm vụ trên website và đánh giá
          trải nghiệm. Bạn có thể dừng tham gia bất kỳ lúc nào.
        </p>

        {/* Checkbox xác nhận đồng ý */}
        <label className="mt-6 flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={consent}
            disabled={busy}
            onChange={(e) => {
              setConsent(e.target.checked);
              setError("");
            }}
            className="mt-1 h-4 w-4"
          />

          <span>
            Tôi đã đọc hướng dẫn nghiên cứu và đồng ý tham gia.
          </span>
        </label>

        {/* Hiển thị lỗi từ API */}
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-600">
            {error}
          </p>
        )}

        {/* Nút bắt đầu trải nghiệm */}
        <button
          type="button"
          disabled={!consent || busy}
          onClick={() => void begin()}
          className="mt-5 w-full rounded-xl bg-emerald-700 p-3 font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Đang xử lý…" : "Bắt đầu trải nghiệm"}
        </button>
      </section>
    </main>
  );
}