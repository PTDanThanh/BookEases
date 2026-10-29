
"use client";

import axios from "axios";
import { useState } from "react";

// [SỬA] Chỉ giữ 10 câu đánh giá để tính điểm SUS.
// Câu hỏi độ tuổi được hiển thị riêng.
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
    "Tôi cần học nhiều điều trước khi có thể sử dụng phiên bản này.",
];

// [MỚI] Nhóm tuổi người tham gia.
export type AgeGroup =
    | "under18"
    | "18-24"
    | "25-34"
    | "35-44"
    | "45+";

// [MỚI] Các lựa chọn độ tuổi.
const ageOptions: {
    value: AgeGroup;
    label: string;
}[] = [
        { value: "under18", label: "Dưới 18 tuổi" },
        { value: "18-24", label: "18–24 tuổi" },
        { value: "25-34", label: "25–34 tuổi" },
        { value: "35-44", label: "35–44 tuổi" },
        { value: "45+", label: "Từ 45 tuổi trở lên" },
    ];

// [MỚI] Payload gồm nhóm tuổi và 10 câu SUS.
export interface SurveyPayload {
    ageGroup: AgeGroup;
    answers: number[];
}

interface UsabilitySurveyProps {
    uiVersion: "V1" | "V2";
    busy: boolean;
    initialAnswers?: number[];
    initialAgeGroup?: AgeGroup | null;
    onAnswersChange?: (answers: number[]) => void;
    presentation?: "inline" | "floating";
    onSubmit: (payload: SurveyPayload) => Promise<void>;
}

function submissionErrorMessage(error: unknown) {
    if (
        axios.isAxiosError<{
            code?: string;
            message?: string;
        }>(error)
    ) {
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

export function UsabilitySurvey({
    uiVersion,
    busy,
    initialAnswers,
    initialAgeGroup,
    onAnswersChange,
    presentation = "inline",
    onSubmit,
}: UsabilitySurveyProps) {
    // [GIỮ] Mảng chỉ chứa 10 câu SUS.
    const [answers, setAnswers] = useState<number[]>(
        () =>
            initialAnswers?.length === 10
                ? [...initialAnswers]
                : Array(10).fill(0),
    );

    // [SỬA] Kiểu dữ liệu nhóm tuổi rõ ràng.
    const [ageGroup, setAgeGroup] =
        useState<AgeGroup | "">(
            initialAgeGroup ?? "",
        );

    const [error, setError] = useState("");

    function updateAnswer(
        questionIndex: number,
        value: number,
    ) {
        const nextAnswers = answers.map(
            (answer, answerIndex) =>
                answerIndex === questionIndex
                    ? value
                    : answer,
        );

        setAnswers(nextAnswers);
        setError("");

        try {
            onAnswersChange?.(nextAnswers);
        } catch {
            setError(
                "Không lưu được bản nháp trên thiết bị. Hãy giữ trang này mở.",
            );
        }
    }

    // [SỬA] Kiểm tra toàn bộ dữ liệu trước khi gửi.
    async function submit() {
        if (busy) return;

        // Kiểm tra nhóm tuổi trước.
        if (!ageGroup) {
            setError(
                "Vui lòng chọn nhóm tuổi của bạn.",
            );
            return;
        }

        // Không cho người dưới 18 tuổi gửi khảo sát.
        if (ageGroup === "under18") {
            setError(
                "Bạn chưa đủ 18 tuổi để tham gia nghiên cứu.",
            );
            return;
        }

        // Chỉ kiểm tra đúng 10 câu SUS.
        if (
            answers.length !== 10 ||
            answers.some(
                (answer) =>
                    !Number.isInteger(answer) ||
                    answer < 1 ||
                    answer > 5,
            )
        ) {
            setError(
                "Vui lòng trả lời đủ 10 câu hỏi đánh giá.",
            );
            return;
        }

        setError("");

        try {
            // [SỬA] Gửi nhóm tuổi riêng, không tính vào SUS.
            await onSubmit({
                ageGroup,
                answers,
            });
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
            {/* <h2
                id="usability-title"
                className={
                    presentation === "floating"
                        ? "text-base font-bold text-emerald-950"
                        : "text-xl font-bold text-emerald-950"
                }
            >
                Đánh giá trải nghiệm {uiVersion}
            </h2> */}

            {/* [GIỮ] Hướng dẫn đánh giá */}
            {/* <p className="mt-2 text-xs leading-5 text-slate-700">
        Chọn mức từ 1 (hoàn toàn không đồng ý)
        đến 5 (hoàn toàn đồng ý).
      </p> */}

            {/* [MỚI] Câu 1: Nhóm tuổi */}
            <div className="mt-3 rounded-lg bg-white p-3">
                <p className="text-[13px] font-bold text-slate-800">
                    1. Tôi thuộc nhóm tuổi:
                </p>

                <div className="mt-3 space-y-2">
                    {ageOptions.map((option) => (
                        <label
                            key={option.value}
                            className="flex items-center gap-2 text-sm text-slate-700"
                        >
                            <input
                                type="radio"
                                name="age-group"
                                value={option.value}
                                checked={ageGroup === option.value}
                                disabled={busy}
                                onChange={() => {
                                    setAgeGroup(option.value);
                                    setError("");
                                }}
                                className="accent-emerald-700"
                            />

                            {option.label}
                        </label>
                    ))}
                </div>

                {ageGroup === "under18" && (
                    <p
                        role="alert"
                        className="mt-3 text-xs text-rose-700"
                    >
                        Bạn chưa đủ 18 tuổi để tham gia nghiên cứu.
                    </p>
                )}
            </div>

            {/* [GIỮ] 10 câu đánh giá SUS */}
            <div className="mt-2 max-h-[50dvh] space-y-3 overflow-y-auto pr-1">
                {questions.map((question, index) => (
                    <div
                        key={question}
                        className="w-full min-w-0 rounded-lg bg-white py-1"
                    >
                        <div className="ms-2 text-[13px] font-bold leading-5 text-slate-800">
                            {index + 2}. {question}
                        </div>

                        <div className="ms-2 mt-2 flex justify-between gap-2">
                            {[1, 2, 3, 4, 5].map((value) => (
                                <label
                                    key={value}
                                    className="inline-flex items-center gap-1 text-xs text-slate-700"
                                >
                                    <input
                                        type="radio"
                                        name={`usability-${index}`}
                                        value={value}
                                        checked={answers[index] === value}
                                        disabled={busy}
                                        onChange={() =>
                                            updateAnswer(index, value)
                                        }
                                        className="accent-emerald-700"
                                    />

                                    {value}
                                </label>
                            ))}
                        </div>
                    </div>
                ))}
            </div>

            {error && (
                <p
                    role="alert"
                    className="mt-3 text-sm text-rose-700"
                >
                    {error}
                </p>
            )}

            <button
                type="button"
                disabled={busy || ageGroup === "under18"}
                onClick={() => void submit()}
                className="mt-3 min-h-10 w-full rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
                {busy ? "Đang lưu…" : "Gửi đánh giá"}
            </button>
        </section>
    );
}
