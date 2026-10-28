
"use client";

import { useEffect, useState } from "react";
import axios from "axios";

import {
    Activity,
    AlertTriangle,
    ArrowLeft,
    CheckCircle2,
    Clock3,
    HelpCircle,
    MousePointerClick,
    Save,
    XCircle,
} from "lucide-react";

import { api } from "@/lib/axios";
import type { Attempt } from "./dashboard";

// ============================================================
// TYPES
// ============================================================

type Props = {
    selected: Attempt;
    busy: boolean;
    setBusy: (value: boolean) => void;
    queryParams: () => URLSearchParams;
    loadReport: (params: URLSearchParams) => Promise<void>;
    setMessage: (value: string) => void;
};

// [SỬA] Bỏ tab history vì không còn xét duyệt mẫu.
type Tab = "events" | "errors" | "sus";

type Assistance = "" | "yes" | "no";

// ============================================================
// CONSTANTS
// ============================================================

const statusLabels: Record<string, string> = {
    running: "Đang thực hiện",
    success: "Hoàn thành",
    timeout: "Hết thời gian",
    abandoned: "Bỏ dở",
};

const statusClasses: Record<string, string> = {
    running: "bg-amber-50 text-amber-700 ring-amber-200",
    success: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    timeout: "bg-rose-50 text-rose-700 ring-rose-200",
    abandoned: "bg-slate-100 text-slate-700 ring-slate-200",
};

// ============================================================
// HELPERS
// ============================================================

// [GIỮ] Định dạng ngày giờ theo tiếng Việt.
function formatDate(value?: string | null) {
    if (!value) return "—";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
        ? "—"
        : date.toLocaleString("vi-VN");
}

// [GIỮ] Chuyển boolean thành giá trị cho select.
function assistanceValue(
    value: boolean | null | undefined
): Assistance {
    if (value == null) return "";
    return value ? "yes" : "no";
}

// [MỚI] Hiển thị tên nhiệm vụ thân thiện hơn.
function taskLabel(task: string) {
    switch (task) {
        case "register":
            return "Register";
        case "login":
            return "Login";
        default:
            return task || "—";
    }
}

// [MỚI] Hiển thị số giây với định dạng dễ đọc.
function formatSeconds(value: number | null | undefined) {
    if (value == null || !Number.isFinite(value)) {
        return "—";
    }

    return `${value.toLocaleString("vi-VN", {
        maximumFractionDigits: 1,
    })} giây`;
}

// [GIỮ] Component hiển thị một thông tin.
function Info({
    label,
    value,
}: {
    label: string;
    value: React.ReactNode;
}) {
    return (
        <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
            <dt className="text-xs text-slate-500">
                {label}
            </dt>

            <dd className="mt-1 break-words text-sm font-semibold text-slate-800">
                {value}
            </dd>
        </div>
    );
}

// ============================================================
// MAIN COMPONENT
// ============================================================

export function AttemptReview({
    selected,
    busy,
    setBusy,
    queryParams,
    loadReport,
    setMessage,
}: Props) {
    // [GIỮ] Thông tin hỗ trợ của người tham gia.
    const [assisted, setAssisted] = useState<Assistance>(
        () => assistanceValue(selected.assisted)
    );

    const [savedAssisted, setSavedAssisted] =
        useState<Assistance>(
            () => assistanceValue(selected.assisted)
        );

    // [SỬA] Chỉ còn ba tab dữ liệu nghiên cứu.
    const [tab, setTab] = useState<Tab>("events");

    const [localMessage, setLocalMessage] = useState("");
    const [messageType, setMessageType] =
        useState<"success" | "error" | null>(null);

    // // [MỚI] Đồng bộ dữ liệu nếu Admin chọn lượt khác.
    // useEffect(() => {
    //     const value = assistanceValue(selected.assisted);

    //     setAssisted(value);
    //     setSavedAssisted(value);
    //     setLocalMessage("");
    //     setMessageType(null);
    //     setTab("events");
    // }, [selected.attemptId]);


    const isChanged = assisted !== savedAssisted;

    const events = selected.events ?? [];
    const errors = selected.errors ?? [];

    // [SỬA] Sử dụng errorCount từ báo cáo để phản ánh
    // tổng số lỗi đã ghi nhận, kể cả khi danh sách chi tiết
    // không đầy đủ.
    const errorCount = Math.max(
        selected.errorCount ?? 0,
        errors.length
    );

    // ========================================================
    // ACTION HELPERS
    // ========================================================

    // [GIỮ] Thực hiện API, tải lại báo cáo và xử lý lỗi.
    async function execute(
        action: () => Promise<void>,
        successMessage: string
    ) {
        if (busy) return;

        setBusy(true);
        setLocalMessage("");
        setMessageType(null);

        try {
            await action();

            // [GIỮ] Tải lại dữ liệu sau khi cập nhật.
            await loadReport(queryParams());

            setLocalMessage(successMessage);
            setMessageType("success");
            setMessage(successMessage);
        } catch (error) {
            const errorMessage = axios.isAxiosError(error)
                ? error.response?.data?.message ||
                "The operation was unsuccessful."
                : "The operation was unsuccessful.";

            setLocalMessage(errorMessage);
            setMessageType("error");
            setMessage(errorMessage);
        } finally {
            setBusy(false);
        }
    }

    // ========================================================
    // SAVE ASSISTANCE
    // ========================================================

    // [SỬA] Lưu hỗ trợ độc lập với xét duyệt mẫu.
    // API không còn yêu cầu decision/note/expectedAt.
    async function saveAssistance() {
        await execute(async () => {
            await api.post("/research/review", {
                attemptId: selected.attemptId,
                assisted:
                    assisted === ""
                        ? null
                        : assisted === "yes",
            });

            // [MỚI] Đồng bộ giá trị đã lưu thành công.
            setSavedAssisted(assisted);
        },
            "Support information has been saved.");
    }

    // ========================================================
    // LOG OBSERVATION EVENTS
    // ========================================================

    // [GIỮ] Ghi nhận thao tác quan sát của Moderator.
    async function logEvent(
        type:
            | "wrong_action"
            | "navigation_back"
            | "moderator_help"
    ) {
        const codes = {
            wrong_action: "MODERATOR_OBSERVED",
            navigation_back: "BROWSER_BACK",
            moderator_help: "MODERATOR_ASSISTED",
        } as const;

        await execute(
            async () => {
                await api.post("/research/events", {
                    attemptId: selected.attemptId,
                    type,
                    code: codes[type],
                });
            },
            "Event recorded."
        );
    }

    // ========================================================
    // TABS
    // ========================================================

    const tabs: {
        id: Tab;
        label: string;
        count?: number;
    }[] = [
            {
                id: "events",
                label: "Sự kiện",
                count: selected.eventCount ?? events.length,
            },
            {
                id: "errors",
                label: "Lỗi",
                count: errorCount,
            },
            {
                id: "sus",
                label: "SUS",
            },
        ];

    // ========================================================
    // RENDER
    // ========================================================

    return (
        <section className="space-y-5 text-slate-800">
            {/* ============================================= */}
            {/* THÔNG TIN LƯỢT THỰC HIỆN */}
            {/* ============================================= */}

            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Execution details
                        </p>

                        <h3 className="mt-1 break-all font-mono text-sm font-semibold text-slate-900 sm:text-base">
                            {selected.attemptId}
                        </h3>
                    </div>

                    {/* [SỬA] Chỉ hiển thị trạng thái nhiệm vụ.
                        Không còn nhãn "Đủ điều kiện". */}
                    <span
                        className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${statusClasses[selected.status] ??
                            "bg-slate-100 text-slate-700 ring-slate-200"
                            }`}
                    >
                        {statusLabels[selected.status] ??
                            selected.status}
                    </span>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                    <Info
                        label="Participant"
                        value={selected.participantId || "—"}
                    />

                    <Info
                        label="Research session"
                        value={
                            selected.researchSessionId || "—"
                        }
                    />

                    <Info
                        label="Interface version"
                        value={selected.uiVersion || "—"}
                    />

                    <Info
                        label="Ordered group"
                        value={selected.orderGroup || "—"}
                    />

                    <Info
                        label="Set of tasks"
                        value={
                            selected.taskSet
                                ? `Set ${selected.taskSet}`
                                : "—"
                        }
                    />

                    <Info
                        label="Task"
                        value={taskLabel(selected.task)}
                    />

                    <Info
                        label="Task code"
                        value={selected.taskId || "—"}
                    />

                    <Info
                        label="Completion time"
                        value={formatSeconds(
                            selected.completionTimeSeconds
                        )}
                    />

                    <Info
                        label="Number of errors"
                        value={errorCount}
                    />

                    <Info
                        label="Number of events"
                        value={
                            selected.eventCount ??
                            events.length
                        }
                    />

                    <Info
                        label="Assistance"
                        value={
                            selected.assisted === true
                                ? "Assisted"
                                : selected.assisted === false
                                    ? "Not assisted"
                                    : "Not recorded"
                        }
                    />

                    <Info
                        label="Điểm SUS"
                        value={
                            selected.usabilityResponse?.score !=
                                null
                                ? `${selected.usabilityResponse.score.toFixed(
                                    1
                                )} / 100`
                                : "—"
                        }
                    />
                </dl>
            </div>

            {/* ============================================= */}
            {/* THÔNG TIN HỖ TRỢ VÀ QUAN SÁT */}
            {/* ============================================= */}

            <div className="grid gap-4 lg:grid-cols-2">
                {/* [GIỮ] Ghi nhận hỗ trợ */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                    <div className="mb-3 flex items-center gap-2">
                        <HelpCircle className="h-4 w-4 text-slate-500" />

                        <h4 className="text-sm font-semibold">
                            Support information
                        </h4>
                    </div>

                    <label
                        htmlFor="attempt-assisted"
                        className="mb-2 block text-xs text-slate-600"
                    >
                        Người tham gia có nhận hỗ trợ không?
                    </label>

                    <div className="flex flex-col gap-2 sm:flex-row">
                        <select
                            id="attempt-assisted"
                            value={assisted}
                            disabled={busy}
                            onChange={(event) =>
                                setAssisted(
                                    event.target.value as Assistance
                                )
                            }
                            className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100 disabled:opacity-50"
                        >
                            <option value="">
                                Not recorded
                            </option>

                            <option value="yes">
                                Support required
                            </option>

                            <option value="no">
                                Not support required
                            </option>
                        </select>

                        <button
                            type="button"
                            disabled={busy || !isChanged}
                            onClick={() =>
                                void saveAssistance()
                            }
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            <Save className="h-4 w-4" />
                            Support save
                        </button>
                    </div>
                </div>

                {/* [GIỮ] Ghi nhận sự kiện quan sát */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                    <div className="mb-3 flex items-center gap-2">
                        <MousePointerClick className="h-4 w-4 text-slate-500" />

                        <h4 className="text-sm font-semibold">
                            Log observations
                        </h4>
                    </div>

                    <p className="mb-3 text-xs text-slate-500">
                        Record observations made during
                        the execution of the task.
                    </p>

                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                                void logEvent("wrong_action")
                            }
                            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-40"
                        >
                            Incorrect action
                        </button>

                        <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                                void logEvent("navigation_back")
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
                        >
                            <ArrowLeft className="h-3.5 w-3.5" />
                            Back
                        </button>

                        <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                                void logEvent("moderator_help")
                            }
                            className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-40"
                        >
                            Moderator support
                        </button>
                    </div>
                </div>
            </div>

            {/* ============================================= */}
            {/* THÔNG BÁO */}
            {/* ============================================= */}

            {localMessage && (
                <div
                    role="status"
                    className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${messageType === "success"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-rose-200 bg-rose-50 text-rose-800"
                        }`}
                >
                    {messageType === "success" ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                        <XCircle className="h-4 w-4 shrink-0" />
                    )}

                    {localMessage}
                </div>
            )}

            {/* ============================================= */}
            {/* TABS DỮ LIỆU NGHIÊN CỨU */}
            {/* ============================================= */}

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div
                    className="flex gap-1 overflow-x-auto border-b border-slate-200 p-2"
                    role="tablist"
                    aria-label="Dữ liệu lượt thực hiện"
                >
                    {tabs.map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            role="tab"
                            aria-selected={tab === item.id}
                            onClick={() => setTab(item.id)}
                            className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${tab === item.id
                                ? "bg-slate-900 text-white"
                                : "text-slate-600 hover:bg-slate-100"
                                }`}
                        >
                            {item.label}
                            {item.count !== undefined
                                ? ` (${item.count})`
                                : ""}
                        </button>
                    ))}
                </div>

                <div
                    className="max-h-[42vh] min-h-40 overflow-y-auto p-4 sm:p-5"
                    role="tabpanel"
                >
                    {/* ================================= */}
                    {/* TAB SỰ KIỆN */}
                    {/* ================================= */}

                    {tab === "events" &&
                        (events.length > 0 ? (
                            <ol className="space-y-2">
                                {events.map((event) => (
                                    <li
                                        key={event.eventId}
                                        className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="inline-flex items-center gap-2 break-all text-sm font-semibold">
                                                <Activity className="h-4 w-4 shrink-0 text-slate-400" />
                                                {event.type}
                                            </span>

                                            <time
                                                className="text-xs text-slate-500"
                                                dateTime={event.at}
                                            >
                                                {formatDate(
                                                    event.at
                                                )}
                                            </time>
                                        </div>

                                        <p className="mt-1 break-all text-xs text-slate-500">
                                            {event.source}
                                            {event.code
                                                ? ` · ${event.code}`
                                                : ""}
                                            {event.field
                                                ? ` · ${event.field}`
                                                : ""}
                                            {event.relatedErrorId
                                                ? ` · lỗi ${event.relatedErrorId}`
                                                : ""}
                                        </p>
                                    </li>
                                ))}
                            </ol>
                        ) : (
                            <p className="text-sm text-slate-500">
                                Chưa có sự kiện được ghi nhận.
                            </p>
                        ))}

                    {/* ================================= */}
                    {/* TAB LỖI */}
                    {/* ================================= */}

                    {tab === "errors" &&
                        (errors.length > 0 ? (
                            <ul className="space-y-2">
                                {errors.map((error, index) => (
                                    <li
                                        key={`${error.code}-${error.at}-${index}`}
                                        className="rounded-xl border border-rose-100 bg-rose-50/50 p-3"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="inline-flex items-center gap-2 break-all text-sm font-semibold text-rose-700">
                                                <AlertTriangle className="h-4 w-4 shrink-0" />
                                                {error.code}
                                            </span>

                                            <time
                                                className="text-xs text-slate-500"
                                                dateTime={error.at}
                                            >
                                                {formatDate(
                                                    error.at
                                                )}
                                            </time>
                                        </div>

                                        <p className="mt-1 text-xs text-slate-500">
                                            Nguồn: {error.source}
                                        </p>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-sm text-slate-500">
                                {errorCount > 0
                                    ? `Hệ thống ghi nhận ${errorCount} lỗi nhưng không có đầy đủ chi tiết.`
                                    : "Không có lỗi được ghi nhận."}
                            </p>
                        ))}

                    {/* ================================= */}
                    {/* TAB SUS */}
                    {/* ================================= */}

                    {tab === "sus" &&
                        (selected.usabilityResponse ? (
                            <div className="space-y-4">
                                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                                    <p className="text-xs font-medium text-emerald-700">
                                        SUS Score
                                    </p>

                                    <p className="mt-1 text-3xl font-bold tabular-nums text-emerald-800">
                                        {selected.usabilityResponse.score.toFixed(
                                            1
                                        )}
                                        <span className="text-base font-medium">
                                            {" "}
                                            / 100
                                        </span>
                                    </p>

                                    <p className="mt-1 text-xs text-emerald-700">
                                        Sent at:{" "}
                                        {formatDate(
                                            selected
                                                .usabilityResponse
                                                .submittedAt
                                        )}
                                    </p>
                                </div>

                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                                    {selected.usabilityResponse.answers.map(
                                        (answer, index) => (
                                            <div
                                                key={index}
                                                className="rounded-lg border border-slate-200 p-3 text-center"
                                            >
                                                <p className="text-xs text-slate-500">

                                                    Sentence {index + 1}
                                                </p>

                                                <p className="mt-1 text-lg font-semibold tabular-nums">
                                                    {answer}
                                                </p>
                                            </div>
                                        )
                                    )}
                                </div>
                            </div>
                        ) : (
                            <p className="text-sm text-slate-500">
                              There is no SUS response for this round yet.
                            </p>
                        ))}
                </div>
            </div>
        </section>
    );
}
