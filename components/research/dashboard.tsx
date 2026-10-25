
"use client";

import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type Dispatch,
    type SetStateAction,
} from "react";

import axios from "axios";

import {
    Activity,
    AlertCircle,
    BarChart3,
    ClipboardList,
    LoaderCircle,
    RefreshCcw,
} from "lucide-react";

import { api } from "@/lib/axios";

import { DashboardControls } from "./dashboard-controls";
import { DashboardMetrics } from "./dashboard-metrics";
import { PairedComparison } from "./paired-comparison";
import { AttemptTable } from "./attempt-table";
import { AttemptReview } from "./attempt-review";
import { AttemptDetailModal } from "./attempt-detail-modal";

// ============================================================
// TYPES
// ============================================================

export type Cohort = "pilot" | "main";

export type UiVersion = "V1" | "V2";

export type OrderGroup = "V1_FIRST" | "V2_FIRST";

export type TaskSet = "A" | "B";

// [GIỮ] Dữ liệu một lượt thực hiện từ API report.
export type Attempt = {
    attemptId: string;
    participantId: string;
    participantName: string | null;
    researchSessionId: string | null;

    uiVersion: UiVersion | null;
    orderGroup: OrderGroup | null;
    taskSet: TaskSet | null;

    taskId: string | null;
    task: string;
    status: string;
    cohort: string;

    completionTimeSeconds: number | null;

    eventCount: number;
    errorCount: number;

    assisted: boolean | null;
    startedAt: string | null;
    

    // [GIỮ] Trường cũ để tương thích dữ liệu backend.
    // Không dùng để xét duyệt hoặc lọc thống kê.
    requiresAttention: boolean;

    review: {
        decision: string;
        reason: string;
        at: string | null;
    };

    errors: {
        code: string;
        at: string;
        source: string;
    }[];

    events: {
        eventId: string;
        type: string;
        at: string;
        occurredAt: string | null;
        source: string;
        code: string | null;
        relatedErrorId: string | null;
        field: string | null;
    }[];

    usabilityResponse: {
        scale: string;
        answers: number[];
        score: number;
        submittedAt: string;
    } | null;

    reviewHistory: {
        decision: string;
        reason: string;
        at: string;
    }[];
};

// [GIỮ] Metrics theo cấu trúc API hiện tại.
export type Metrics = {
    started: number;
    eligibleAttempts: number;

    ongoing: number;
    successful: number;
    abandoned: number;
    timedOut: number;

    countedErrors: number;

    errorRatePercent: number | null;
    completionRatePercent: number | null;

    meanSuccessfulTimeSeconds: number | null;

    recoveryRatePercent: number | null;
    meanRecoveryTimeSeconds: number | null;

    meanUsabilityScore: number | null;
    usabilityResponses: number;

    assistedAttempts: number;
};

// [GIỮ] Dữ liệu tổng hợp trả về từ report API.
export type Report = {
    attempts: Attempt[];

    reviewCounts: Record<string, number>;

    byTask: Record<string, Metrics>;
    rawByTask: Record<string, Metrics>;

    metrics: Metrics;

    analysisPolicy: string;
};

// [GIỮ] Cấu trúc bộ lọc đang sử dụng.
export type Filters = {
    uiVersion: string;
    orderGroup: string;
    taskSet: string;

    from: string;
    to: string;

    participantId: string;
    researchSessionId: string;

    taskId: string;
    status: string;
};

type DashboardTab = "overview" | "attempts";

// ============================================================
// CONSTANTS
// ============================================================

// [GIỮ] Giá trị mặc định của bộ lọc.
const EMPTY_FILTERS: Filters = {
    uiVersion: "",
    orderGroup: "",
    taskSet: "",

    from: "",
    to: "",

    participantId: "",
    researchSessionId: "",

    taskId: "",
    status: "",
};

// [GIỮ] Mã studyId hiện tại.
// Không thay đổi để tránh mất liên kết dữ liệu cũ.
function getStudyId(cohort: Cohort): string {
    return `bookease-auth-${cohort}-v2`;
}

// ============================================================
// HELPERS
// ============================================================

// [MỚI] Lấy thông báo lỗi từ Axios hoặc Error thông thường.
function getErrorMessage(error: unknown): string {
    if (axios.isAxiosError(error)) {
        const data = error.response?.data as
            | {
                message?: string;
                error?: string;
            }
            | undefined;

        return (
            data?.message ||
            data?.error ||
            "Không thể tải báo cáo nghiên cứu."
        );
    }

    if (error instanceof Error) {
        return error.message;
    }

    return "Đã xảy ra lỗi không xác định.";
}

// [MỚI] Tạo query từ cohort và bộ lọc.
// Không có điều kiện xét duyệt mẫu.
function buildQueryParams(
    cohort: Cohort,
    filters: Filters
): URLSearchParams {
    const params = new URLSearchParams();

    params.set("studyId", getStudyId(cohort));

    (
        Object.entries(filters) as [
            keyof Filters,
            string
        ][]
    ).forEach(([key, value]) => {
        const normalized = value.trim();

        if (normalized) {
            params.set(key, normalized);
        }
    });

    return params;
}

// ============================================================
// MAIN COMPONENT
// ============================================================

export function ResearchDashboard() {
    // ========================================================
    // STATE
    // ========================================================

    // [GIỮ] Pilot là nhóm mặc định.
    const [cohort, setCohort] = useState<Cohort>("pilot");

    const [filters, setFilters] = useState<Filters>({
        ...EMPTY_FILTERS,
    });

    const [report, setReport] = useState<Report | null>(null);

    const [message, setMessage] = useState("");
    const requestIdRef = useRef(0);

    // [SỬA] busy chỉ phản ánh request hoặc thao tác
    // thực sự đang chạy, không được giữ true
    // vô thời hạn khi thay đổi input.
    const [busy, setBusy] = useState(false);

    const [activeTab, setActiveTab] =
        useState<DashboardTab>("overview");

    // [SỬA] Lưu ID thay vì giữ nguyên object Attempt.
    // Nhờ đó modal nhận dữ liệu mới sau khi refresh.
    const [selectedAttemptId, setSelectedAttemptId] =
        useState<string | null>(null);

    // [MỚI] Đếm yêu cầu để bỏ qua response cũ.
    const requestId = useRef(0);

    // [MỚI] Đếm thao tác tải lại thủ công.
    const [reloadVersion, setReloadVersion] = useState(0);

    // ========================================================
    // QUERY PARAMS
    // ========================================================

    // [GIỮ] Cùng một query được sử dụng cho
    // API report và các đường dẫn CSV/Excel.
    const queryParams = useCallback(
        (targetCohort: Cohort = cohort) => {
            return buildQueryParams(
                targetCohort,
                filters
            );
        },
        [cohort, filters]
    );

    // [MỚI] Query string thay đổi khi bộ lọc thay đổi.
    const queryString = useMemo(() => {
        return queryParams().toString();
    }, [queryParams]);

    // ========================================================
    // FETCH REPORT
    // ========================================================

    // [SỬA] Hàm lấy dữ liệu từ backend.
    // Không tự tính lại metrics tại frontend.
    const fetchReport = useCallback(
        async (
            params: URLSearchParams
        ): Promise<Report> => {
            const response = await api.get<Report>(
                `/research/report?${params.toString()}`
            );

            return response.data;
        },
        []
    );

    // [SỬA] Hàm này vẫn giữ chữ ký:
    // loadReport(params: URLSearchParams): Promise<void>
    // để tương thích với AttemptReview.
    const loadReport = useCallback(
        async (
            params: URLSearchParams
        ): Promise<void> => {
            const currentRequest = ++requestId.current;

            setBusy(true);
            setMessage("");

            try {
                const nextReport = await fetchReport(params);

                // [MỚI] Không cho response cũ
                // ghi đè response mới.
                if (currentRequest !== requestId.current) {
                    return;
                }

                setReport(nextReport);
            } catch (error) {
                if (currentRequest !== requestId.current) {
                    return;
                }

                setMessage(getErrorMessage(error));
            } finally {
                // [SỬA] Chỉ request mới nhất
                // được phép thay đổi busy.
                if (currentRequest === requestId.current) {
                    setBusy(false);
                }
            }
        },
        [fetchReport]
    );

    // ========================================================
    // AUTO RELOAD
    // ========================================================

    // [SỬA] Tự tải lại khi cohort hoặc filters thay đổi.
    // Không phụ thuộc vào busy để tránh vòng lặp.
    useEffect(() => {
        // [GIỮ] Tạo params từ bộ lọc hiện tại.
        const params = new URLSearchParams(queryString);

        // [SỬA] Chuyển lời gọi tải dữ liệu sang callback
        // bất đồng bộ để tránh setState đồng bộ trong effect.
        const controller = new AbortController();

        const run = async () => {
            if (controller.signal.aborted) return;

            await loadReport(params);
        };

        // [MỚI] Bắt đầu tải sau khi effect được thiết lập.
        // Không gọi trực tiếp loadReport() trong thân effect.
        const timeoutId = window.setTimeout(() => {
            if (!controller.signal.aborted) {
                void run();
            }
        }, 0);

        return () => {
            // [GIỮ] Vô hiệu hóa kết quả request cũ.
            controller.abort();

            window.clearTimeout(timeoutId);

            requestIdRef.current += 1;
        };
    }, [queryString, reloadVersion]);

    // [MỚI] Tải lại thủ công mà không thay đổi bộ lọc.
    const onReload = useCallback(() => {
        setReloadVersion((previous) => previous + 1);
    }, []);

    // ========================================================
    // SELECTED ATTEMPT
    // ========================================================

    // [SỬA] Luôn lấy attempt mới nhất từ report.
    // Khi lưu assisted hoặc ghi nhận event,
    // modal tự đồng bộ với dữ liệu mới.
    const selectedAttempt = useMemo(() => {
        if (!selectedAttemptId || !report) {
            return null;
        }

        return (
            report.attempts.find(
                (attempt) =>
                    attempt.attemptId === selectedAttemptId
            ) ?? null
        );
    }, [report, selectedAttemptId]);

    // [MỚI] Chọn một lượt để xem chi tiết.
    const handleSelectAttempt = useCallback(
        (attempt: Attempt) => {
            setSelectedAttemptId(attempt.attemptId);
        },
        []
    );

    // [MỚI] Đóng modal.
    const handleCloseAttempt = useCallback(() => {
        setSelectedAttemptId(null);
    }, []);

    // ========================================================
    // FILTER SETTERS
    // ========================================================

    // [SỬA] DashboardControls cũ gọi setBusy(true)
    // mỗi khi nhập bộ lọc.
    //
    // Ta cung cấp hàm tương thích nhưng không cho
    // nó tự khóa giao diện. Trạng thái busy thực tế
    // được quản lý bởi loadReport và các API actions.
    const setControlsBusy: Dispatch<
        SetStateAction<boolean>
    > = useCallback(() => {
        // Không cần thay đổi busy tại đây.
        // Effect sẽ tự gọi loadReport khi filters đổi.
    }, []);

    // ========================================================
    // RENDER
    // ========================================================

    return (
        <main className="mx-auto w-full max-w-[1600px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
            {/* ================================================= */}
            {/* PAGE HEADER */}
            {/* ================================================= */}

            <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        <Activity className="h-4 w-4" />
                        BookEase Research
                    </div>

                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                        Research Dashboard
                    </h1>

                    <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
                        Theo dõi kết quả kiểm thử khả dụng,
                        so sánh V1/V2 và phân tích dữ liệu
                        nghiên cứu BookEase.
                    </p>
                </div>

                <div className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600">
                    {busy ? (
                        <>
                            <LoaderCircle className="h-4 w-4 animate-spin text-blue-600" />
                            Đang cập nhật dữ liệu
                        </>
                    ) : (
                        <>
                            <span className="h-2 w-2 rounded-full bg-emerald-500" />
                            {report
                                ? "Dữ liệu đã tải"
                                : "Chưa có dữ liệu"}
                        </>
                    )}
                </div>
            </header>

            {/* ================================================= */}
            {/* DASHBOARD CONTROLS */}
            {/* ================================================= */}

            <DashboardControls
                cohort={cohort}
                busy={busy}
                filters={filters}
                queryParams={queryParams}
                setCohort={setCohort}
                setBusy={setControlsBusy}
                setFilters={setFilters}
                onReload={onReload}
            />

            {/* ================================================= */}
            {/* ERROR MESSAGE */}
            {/* ================================================= */}

            {message && (
                <div
                    role="alert"
                    className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
                >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />

                    <div className="min-w-0 flex-1">
                        <p className="break-words">
                            {message}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onReload}
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold underline underline-offset-2"
                    >
                        <RefreshCcw className="h-3.5 w-3.5" />
                        Thử lại
                    </button>
                </div>
            )}

            {/* ================================================= */}
            {/* LOADING STATE */}
            {/* ================================================= */}

            {!report && busy && (
                <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center">
                    <LoaderCircle className="h-8 w-8 animate-spin text-slate-500" />

                    <p className="mt-4 text-sm font-medium text-slate-600">
                        Đang tải báo cáo nghiên cứu...
                    </p>
                </div>
            )}

            {/* ================================================= */}
            {/* REPORT CONTENT */}
            {/* ================================================= */}

            {report && (
                <section className="space-y-5">
                    {/* ========================================= */}
                    {/* MAIN TABS */}
                    {/* ========================================= */}

                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
                        <div
                            className="flex gap-1"
                            role="tablist"
                            aria-label="Nội dung báo cáo nghiên cứu"
                        >
                            <button
                                type="button"
                                role="tab"
                                aria-selected={
                                    activeTab === "overview"
                                }
                                onClick={() =>
                                    setActiveTab("overview")
                                }
                                className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${activeTab === "overview"
                                    ? "border-slate-900 text-slate-900"
                                    : "border-transparent text-slate-500 hover:text-slate-800"
                                    }`}
                            >
                                <BarChart3 className="h-4 w-4" />
                                Tổng quan
                            </button>

                            <button
                                type="button"
                                role="tab"
                                aria-selected={
                                    activeTab === "attempts"
                                }
                                onClick={() =>
                                    setActiveTab("attempts")
                                }
                                className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${activeTab === "attempts"
                                    ? "border-slate-900 text-slate-900"
                                    : "border-transparent text-slate-500 hover:text-slate-800"
                                    }`}
                            >
                                <ClipboardList className="h-4 w-4" />
                                Danh sách lượt

                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                                    {report.attempts.length}
                                </span>
                            </button>
                        </div>

                        {busy && (
                            <span className="flex items-center gap-1.5 pb-2 text-xs text-slate-500">
                                <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                                Đang đồng bộ
                            </span>
                        )}
                    </div>

                    {/* ========================================= */}
                    {/* OVERVIEW TAB */}
                    {/* ========================================= */}

                    {activeTab === "overview" && (
                        <div
                            role="tabpanel"
                            className="space-y-6"
                        >
                            {/* [GIỮ] Thống kê tổng quan */}
                            <DashboardMetrics report={report} />

                            {/* [GIỮ] So sánh V1/V2 theo
                                logic hiện tại của dự án. */}
                            <PairedComparison
                                attempts={report.attempts}
                            />

                            {/* [SỬA] Bỏ giao diện xét duyệt.
                                Không hiển thị reviewCounts
                                hoặc eligibleAttempts. */}
                        </div>
                    )}

                    {/* ========================================= */}
                    {/* ATTEMPTS TAB */}
                    {/* ========================================= */}

                    {activeTab === "attempts" && (
                        <div role="tabpanel">
                            <AttemptTable
                                attempts={report.attempts}
                                onSelect={handleSelectAttempt}
                            />
                        </div>
                    )}
                </section>
            )}

            {/* ================================================= */}
            {/* EMPTY / ERROR STATE */}
            {/* ================================================= */}

            {!report && !busy && (
                <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
                    <AlertCircle className="mx-auto h-8 w-8 text-slate-400" />

                    <p className="mt-3 text-sm font-semibold text-slate-700">
                        Chưa thể hiển thị báo cáo
                    </p>

                    <button
                        type="button"
                        onClick={onReload}
                        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                    >
                        <RefreshCcw className="h-4 w-4" />
                        Tải lại
                    </button>
                </div>
            )}

            {/* ================================================= */}
            {/* ATTEMPT DETAIL MODAL */}
            {/* ================================================= */}

            <AttemptDetailModal
                open={selectedAttempt !== null}
                onClose={handleCloseAttempt}
            >
                {selectedAttempt && (
                    <AttemptReview
                        key={selectedAttempt.attemptId}
                        selected={selectedAttempt}
                        busy={busy}
                        setBusy={setBusy}
                        queryParams={queryParams}
                        loadReport={loadReport}
                        setMessage={setMessage}
                    />
                )}
            </AttemptDetailModal>
        </main>
    );
}
