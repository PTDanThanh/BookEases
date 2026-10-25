"use client";

import axios from "axios";
import { useState } from "react";

const questions = [
    "Tôi sẵn sàng sử dụng phiên bản này thường xuyên.",
    "Phiên bản này phức tạp hơn mức cần thiết.",
    "Tôi thấy phiên bản này dễ sử dụng.",
    "Tôi cần người có chuyên môn hỗ trợ để sử dụng phiên bản này.",
    "Các chức năng của phiên bản này được tích hợp hợp lý.",
    "Phiên bản này có nhiều điểm không nhất quán.",
    "Tôi nghĩ đa số mọi người có thể nhanh chóng học cách sử dụng phiên bản này.",
    "Tôi thấy phiên bản này khó sử dụng.",
    "Tôi cảm thấy tự tin khi sử dụng phiên bản này.",
    "Tôi khám phá được nhiều điều mới khi sử dụng phiên bản này.",
];

function submissionErrorMessage(error: unknown) {
    if (axios.isAxiosError<{ code?: string; message?: string }>(error)) {
        const response = error.response?.data;
        if (response?.message) {
            return response.code
                ? `${response.message} (Mã lỗi: ${response.code})`
                : response.message;
        }
        return "Không kết nối được máy chủ để xác nhận. Câu trả lời vẫn được giữ; hãy thử gửi lại đúng các lựa chọn này.";
    }

    return error instanceof Error && error.message
        ? error.message
        : "Chưa lưu được câu trả lời. Vui lòng thử lại.";
}

interface UsabilitySurveyProps {
    uiVersion: "V1" | "V2";
    busy: boolean;
    initialAnswers?: number[];
    onAnswersChange?: (answers: number[]) => void;
    presentation?: "inline" | "floating";
    onSubmit: (answers: number[]) => Promise<void>;
}

export function UsabilitySurvey({
    uiVersion,
    busy,
    initialAnswers,
    onAnswersChange,
    presentation = "inline",
    onSubmit,
}: UsabilitySurveyProps) {
    const [answers, setAnswers] = useState<number[]>(
        () => initialAnswers ?? Array(10).fill(0),
    );
    const [error, setError] = useState("");

    function updateAnswer(questionIndex: number, value: number) {
        const nextAnswers = answers.map((answer, answerIndex) =>
            answerIndex === questionIndex ? value : answer,
        );
        setAnswers(nextAnswers);
        try {
            onAnswersChange?.(nextAnswers);
        } catch {
            setError("Không lưu được bản nháp trên thiết bị. Hãy giữ trang này mở.");
        }
    }

    async function submit() {
        if (answers.some((answer) => answer === 0)) {
            setError("Vui lòng trả lời đủ 10 câu hỏi.");
            return;
        }
        setError("");
        try {
            await onSubmit(answers);
        } catch (error) {
            setError(submissionErrorMessage(error));
        }
    }

    return (
        <section
            aria-labelledby="usability-title"
            className={
                presentation === "floating"
                    ? "w-full min-w-0 rounded-xl bg-emerald-50 p-2"
                    : "mt-6 w-full rounded-2xl border border-emerald-200 bg-emerald-50 p-5"
            }
        >
            <h2
                id="usability-title"
                className={
                    presentation === "floating"
                        ? "text-base font-bold text-emerald-950"
                        : "text-xl font-bold text-emerald-950"
                }
            >

            </h2>
            {/* <p className="mt-2 text-xs leading-5 text-slate-700">
                Chọn mức từ 1 (hoàn toàn không đồng ý) đến 5 (hoàn toàn đồng ý).

            </p> */}
            <div className="mt-2 max-h-[50vh] space-y-3 overflow-y-auto pr-1">
                {questions.map((question, index) => (
                    <div key={question} className="w-full min-w-0 rounded-lg bg-white py-1">
                        <div className="ms-2 text-[13px] font-bold leading-5 text-slate-800">
                            {index + 1}. {question}
                        </div>
                        <div className="ms-2 mt-2 flex justify-between gap-2">
                            {[1, 2, 3, 4, 5].map((value) => (
                                <label key={value} className="inline-flex items-center gap-1 text-xs text-slate-700">
                                    <input
                                        type="radio"
                                        name={`usability-${index}`}
                                        value={value}
                                        checked={answers[index] === value}
                                        disabled={busy}
                                        onChange={() => updateAnswer(index, value)}
                                        className="accent-emerald-700"
                                    />
                                    {value}
                                </label>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
            {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
            <button
                type="button"
                disabled={busy}
                onClick={() => void submit()}
                className="mt-3 min-h-10 w-full rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
                {busy ? "Đang lưu…" : "Gửi đánh giá"}
            </button>
        </section>
    );
}
