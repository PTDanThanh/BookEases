"use client";

import { useState, type FormEvent } from "react";
import { MessageSquare, Send } from "lucide-react";
import Image from "next/image"

export default function Infor() {
  const [feedbackType, setFeedbackType] = useState("book-request");
  const [status, setStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const [message, setMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    const data = new FormData(form);

    setStatus("loading");
    setMessage("");

    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          type: feedbackType,
          name: String(data.get("name") ?? "").trim(),
          email: String(data.get("email") ?? "").trim(),
          bookTitle:
            feedbackType === "book-request"
              ? String(data.get("bookTitle") ?? "").trim()
              : "",
          author:
            feedbackType === "book-request"
              ? String(data.get("author") ?? "").trim()
              : "",
          content: String(data.get("content") ?? "").trim(),
        }),
      });

      if (!response.ok) {
        throw new Error("Không thể gửi lời nhắn");
      }

      form.reset();
      setStatus("success");
      setMessage("Cảm ơn bạn! BookEase đã nhận được lời nhắn của bạn.");
    } catch {
      setStatus("error");
      setMessage(
        "Chưa gửi được lời nhắn. Bạn hãy thử lại nhé; nội dung vẫn được giữ nguyên.",
      );
    }
  }

  const inputClassName =
    "mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15";

  return (
    <section
      aria-labelledby="contact-title"
      className="bg-[#eeece5] px-4 py-16 sm:px-6 lg:px-8"
    >
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        {/* Giới thiệu */}
        <div className="lg:pt-8">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-4 py-2 text-sm font-semibold text-emerald-700">
            <MessageSquare aria-hidden="true" className="h-4 w-4" />
            Lắng nghe bạn
          </span>

          <h2
            id="contact-title"
            className="mt-5 text-3xl font-bold leading-tight text-slate-900 sm:text-4xl"
          >
            Cùng BookEase tạo nên
            <span className="mt-2 block text-emerald-700">
              một góc đọc dành cho bạn
            </span>
          </h2>

          <p className="mt-5 max-w-lg text-base leading-8 text-slate-600">
            Bạn muốn tìm một cuốn sách yêu thích hay có ý tưởng giúp
            BookEase dễ sử dụng hơn? Hãy gửi lời nhắn cho chúng mình.
            Mỗi góp ý đều giúp không gian đọc này trở nên gần gũi hơn
            với bạn.
          </p>
          <div className="relative mt-6 aspect-[5/3] w-full max-w-[3xl] overflow-hidden sm-mt-8">
            <Image
              src="/infor.jpg"
              alt="Góc đọc sách BookEase"
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 512px, 45vw"
              className="object-cover"
            />
          </div>


        </div>

        {/* Form liên hệ */}
        <form
          onSubmit={handleSubmit}
          aria-label="Góp ý và đề xuất sách"
          className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
        >
          <fieldset disabled={status === "loading"}>
            <legend className="text-lg font-semibold text-slate-900">
              Bạn muốn nhắn gửi điều gì?
            </legend>

            <div className="mt-4 grid grid-cols-2 gap-3">
              {[
                { value: "feedback", label: "Góp ý website" },
                { value: "book-request", label: "Đề xuất sách" },
              ].map((option) => (
                <label
                  key={option.value}
                  className={`flex cursor-pointer items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-medium transition-colors ${feedbackType === option.value
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                >
                  <input
                    type="radio"
                    name="type"
                    value={option.value}
                    checked={feedbackType === option.value}
                    onChange={() => {
                      setFeedbackType(option.value);
                      setStatus("idle");
                      setMessage("");
                    }}
                    className="h-4 w-4 accent-emerald-700"
                  />
                  {option.label}
                </label>
              ))}
            </div>

            <div className="mt-2 grid gap-5 sm:grid-cols-2">
              {feedbackType === "book-request" && (
                <div className="mt-6 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-5 lg:col-span-2 lg:row-start-1">
                  <p className="font-semibold text-emerald-900">
                    Bạn đang mong chờ cuốn sách nào?
                  </p>

                  <p className="text-sm leading-7 text-slate-600">
                    Cho chúng mình biết tên sách và tác giả nếu bạn nhớ nhé.
                    BookEase sẽ xem xét đề xuất và khả năng bổ sung sách
                    từ nguồn được phép chia sẻ.
                  </p>

                </div>
              )}
              <div
                className={
                  feedbackType === "book-request"
                    ? "lg:col-start-1 lg:row-start-2"
                    : ""
                }
              >
                <label
                  htmlFor="contact-name"
                  className="text-sm font-medium text-slate-700"
                >
                  Tên của bạn{" "}
                  <span className="font-normal text-slate-400">
                    (không bắt buộc)
                  </span>
                </label>

                <input
                  id="contact-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  maxLength={100}
                  placeholder={
                    feedbackType === "book-request"
                      ? "Bạn đang mong chờ cuốn sách nào?"
                      : "Bạn muốn được gọi là gì?"
                  }
                  className={inputClassName}
                />
              </div>

              <div
                className={
                  feedbackType === "book-request"
                    ? "lg:col-start-2 lg:row-start-2"
                    : ""
                }
              >
                <label
                  htmlFor="contact-email"
                  className="text-sm font-medium text-slate-700"
                >
                  Email{" "}
                  <span className="font-normal text-slate-400">
                    (không bắt buộc)
                  </span>
                </label>

                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  placeholder="abc@gmail.com"
                  aria-describedby="contact-email-help"
                  className={inputClassName}
                />
              </div>
            </div>

            {/* <p
              id="contact-email-help"
              className={`mt-3 ms-78 text-[12px] leading-6 text-slate-500 ${feedbackType === "book-request" ? "lg:max-w-sm" : ""
                }`}
            >
              Để lại email nếu bạn muốn nhận phản hồi.
            </p> */}

            {feedbackType === "book-request" && (
              <div className="mt-5 grid gap-5 sm:grid-cols-2">

                <div>
                  <label
                    htmlFor="contact-book"
                    className="text-sm font-medium text-slate-700"
                  >
                    Tên sách{" "}
                    <span aria-hidden="true" className="text-rose-600">
                      *
                    </span>
                  </label>

                  <input
                    id="contact-book"
                    name="bookTitle"
                    type="text"
                    required
                    pattern=".*\S.*"
                    title="Vui lòng nhập tên sách."
                    maxLength={200}
                    placeholder="Cuốn sách bạn muốn đọc"
                    className={inputClassName}
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-author"
                    className="text-sm font-medium text-slate-700"
                  >
                    Tác giả{" "}
                    <span className="font-normal text-slate-400">
                      (nếu bạn biết)
                    </span>
                  </label>

                  <input
                    id="contact-author"
                    name="author"
                    type="text"
                    maxLength={150}
                    placeholder="Tên tác giả"
                    className={inputClassName}
                  />
                </div>
              </div>
            )}

            <div className="mt-5">
              <label
                htmlFor="contact-content"
                className="text-sm font-medium text-slate-700"
              >
                Lời nhắn của bạn
                {feedbackType === "feedback" && (
                  <span aria-hidden="true" className="ml-1 text-rose-600">
                    *
                  </span>
                )}
              </label>

              <textarea
                id="contact-content"
                name="content"
                rows={5}
                required={feedbackType === "feedback"}
                maxLength={2000}
                placeholder={
                  feedbackType === "book-request"
                    ? "Bạn có thể chia sẻ thêm lý do yêu thích cuốn sách này..."
                    : "Chia sẻ góp ý hoặc điều bạn muốn BookEase cải thiện..."
                }
                className={`${inputClassName} resize-y`}
              />
            </div>

            <button
              type="submit"
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-6 py-3.5 font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700 disabled:cursor-wait disabled:opacity-60"
              disabled={status === "loading"}
            >
              <Send aria-hidden="true" className="h-4 w-4" />
              {status === "loading" ? "Đang gửi..." : "Gửi lời nhắn"}
            </button>
          </fieldset>

          {message && (
            <p
              role={status === "error" ? "alert" : "status"}
              className={`mt-4 text-sm leading-6 ${status === "error" ? "text-rose-600" : "text-emerald-700"
                }`}
            >
              {message}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}