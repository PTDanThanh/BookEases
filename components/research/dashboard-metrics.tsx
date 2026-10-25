
"use client";

import type { ReactNode } from "react";

import {
    Activity,
    AlertTriangle,
    CheckCircle2,
    Clock3,
    Gauge,
    HeartHandshake,
    Hourglass,
    MousePointerClick,
    RotateCcw,
    Timer,
    Users,
    XCircle,
} from "lucide-react";

import type { Report } from "./dashboard";

// ============================================================
// TYPES
// ============================================================

type Props = {
    report: Report;
};

type MetricTone =
    | "slate"
    | "blue"
    | "green"
    | "amber"
    | "red"
    | "violet";

type MetricCardProps = {
    title: string;
    value: string;
    description: string;
    icon: ReactNode;
    tone?: MetricTone;
};

// ============================================================
// STYLES
// ============================================================

// [MỚI] Màu sắc được dùng nhất quán giữa các thẻ.
const toneStyles: Record<
    MetricTone,
    {
        icon: string;
        value: string;
    }
> = {
    slate: {
        icon: "bg-slate-100 text-slate-600",
        value: "text-slate-900",
    },

    blue: {
        icon: "bg-blue-50 text-blue-600",
        value: "text-blue-700",
    },

    green: {
        icon: "bg-emerald-50 text-emerald-600",
        value: "text-emerald-700",
    },

    amber: {
        icon: "bg-amber-50 text-amber-600",
        value: "text-amber-700",
    },

    red: {
        icon: "bg-rose-50 text-rose-600",
        value: "text-rose-700",
    },

    violet: {
        icon: "bg-violet-50 text-violet-600",
        value: "text-violet-700",
    },
};

// ============================================================
// FORMAT HELPERS
// ============================================================

// [MỚI] Định dạng số nguyên theo tiếng Việt.
function formatNumber(
    value: number | null | undefined
): string {
    if (value == null || !Number.isFinite(value)) {
        return "—";
    }

    return value.toLocaleString("vi-VN", {
        maximumFractionDigits: 0,
    });
}

// [GIỮ] Định dạng tỷ lệ phần trăm.
// Không tự tính lại tỷ lệ từ số lượt thực hiện.
function formatPercent(
    value: number | null | undefined
): string {
    if (value == null || !Number.isFinite(value)) {
        return "—";
    }

    return `${value.toLocaleString("vi-VN", {
        maximumFractionDigits: 1,
    })}%`;
}

// [GIỮ] Định dạng thời gian trung bình.
function formatSeconds(
    value: number | null | undefined
): string {
    if (value == null || !Number.isFinite(value)) {
        return "—";
    }

    return `${value.toLocaleString("vi-VN", {
        maximumFractionDigits: 1,
    })} giây`;
}

// [GIỮ] Định dạng điểm SUS.
function formatSus(
    value: number | null | undefined
): string {
    if (value == null || !Number.isFinite(value)) {
        return "—";
    }

    return value.toLocaleString("vi-VN", {
        maximumFractionDigits: 1,
    });
}

// ============================================================
// SHARED COMPONENTS
// ============================================================

// [MỚI] Component thống nhất giao diện các thẻ thống kê.
function MetricCard({
    title,
    value,
    description,
    icon,
    tone = "slate",
}: MetricCardProps) {
    const styles = toneStyles[tone];

    return (
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-500">
                        {title}
                    </p>

                    <p
                        className={`mt-3 break-words text-2xl font-bold tracking-tight tabular-nums sm:text-3xl ${styles.value}`}
                    >
                        {value}
                    </p>
                </div>

                <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${styles.icon}`}
                >
                    {icon}
                </div>
            </div>

            <p className="mt-3 text-xs leading-5 text-slate-500">
                {description}
            </p>
        </article>
    );
}

// [MỚI] Tiêu đề nhóm thống kê.
function SectionHeading({
    title,
    description,
}: {
    title: string;
    description: string;
}) {
    return (
        <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900">
                {title}
            </h3>

            <p className="mt-1 text-xs leading-5 text-slate-500">
                {description}
            </p>
        </div>
    );
}

// ============================================================
// MAIN COMPONENT
// ============================================================

export function DashboardMetrics({ report }: Props) {
    // [GIỮ] Toàn bộ số liệu lấy trực tiếp từ backend.
    const metrics = report.metrics;

    // [SỬA] Không sử dụng eligibleAttempts hoặc
    // reviewCounts để quyết định dữ liệu thống kê.
    //
    // Backend hiện tính metrics từ tất cả attempts
    // phù hợp với bộ lọc báo cáo.

    return (
        <div className="space-y-7">
            {/* ================================================= */}
            {/* SECTION 1: TASK PERFORMANCE */}
            {/* ================================================= */}

            <section>
                <SectionHeading
                    title="Kết quả thực hiện nhiệm vụ"
                    description="Tổng hợp trạng thái và kết quả các lượt thực hiện trong phạm vi bộ lọc hiện tại."
                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                    {/* [MỚI] Tổng lượt thực hiện */}
                    <MetricCard
                        title="Tổng lượt thực hiện"
                        value={formatNumber(metrics.started)}
                        description="Tổng số lượt bắt đầu nhiệm vụ."
                        icon={<Users className="h-5 w-5" />}
                        tone="slate"
                    />

                    {/* [MỚI] Hoàn thành */}
                    <MetricCard
                        title="Hoàn thành"
                        value={formatNumber(metrics.successful)}
                        description="Số lượt hoàn thành nhiệm vụ thành công."
                        icon={<CheckCircle2 className="h-5 w-5" />}
                        tone="green"
                    />

                    {/* [MỚI] Đang thực hiện */}
                    <MetricCard
                        title="Đang thực hiện"
                        value={formatNumber(metrics.ongoing)}
                        description="Số lượt đang trong quá trình thực hiện."
                        icon={<Activity className="h-5 w-5" />}
                        tone="blue"
                    />

                    {/* [MỚI] Hết giờ */}
                    <MetricCard
                        title="Hết giờ"
                        value={formatNumber(metrics.timedOut)}
                        description="Số lượt vượt quá thời gian quy định."
                        icon={<Hourglass className="h-5 w-5" />}
                        tone="amber"
                    />

                    {/* [MỚI] Bỏ dở */}
                    <MetricCard
                        title="Bỏ dở"
                        value={formatNumber(metrics.abandoned)}
                        description="Số lượt kết thúc khi chưa hoàn thành."
                        icon={<XCircle className="h-5 w-5" />}
                        tone="red"
                    />
                </div>
            </section>

            {/* ================================================= */}
            {/* SECTION 2: PERFORMANCE METRICS */}
            {/* ================================================= */}

            <section>
                <SectionHeading
                    title="Hiệu quả thực hiện"
                    description="Các chỉ số đánh giá khả năng hoàn thành nhiệm vụ và thời gian thực hiện."
                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {/* [GIỮ] Completion rate */}
                    <MetricCard
                        title="Tỷ lệ hoàn thành"
                        value={formatPercent(
                            metrics.completionRatePercent
                        )}
                        description="Tỷ lệ hoàn thành nhiệm vụ theo công thức của hệ thống."
                        icon={<Gauge className="h-5 w-5" />}
                        tone="green"
                    />

                    {/* [GIỮ] Mean completion time */}
                    <MetricCard
                        title="Thời gian hoàn thành TB"
                        value={formatSeconds(
                            metrics.meanSuccessfulTimeSeconds
                        )}
                        description="Thời gian trung bình của các lượt hoàn thành thành công."
                        icon={<Timer className="h-5 w-5" />}
                        tone="blue"
                    />

                    {/* [GIỮ] Error rate */}
                    <MetricCard
                        title="Tỷ lệ lỗi"
                        value={formatPercent(
                            metrics.errorRatePercent
                        )}
                        description="Tỷ lệ lỗi được tính theo quy tắc phân tích hiện tại."
                        icon={<AlertTriangle className="h-5 w-5" />}
                        tone="red"
                    />
                </div>
            </section>

            {/* ================================================= */}
            {/* SECTION 3: USABILITY */}
            {/* ================================================= */}

            <section>
                <SectionHeading
                    title="Chất lượng trải nghiệm"
                    description="Các chỉ số phản ánh khả năng phục hồi sau lỗi, mức độ dễ sử dụng và hỗ trợ trong nghiên cứu."
                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {/* [GIỮ] Recovery rate */}
                    <MetricCard
                        title="Tỷ lệ phục hồi"
                        value={formatPercent(
                            metrics.recoveryRatePercent
                        )}
                        description="Tỷ lệ phục hồi sau lỗi theo dữ liệu sự kiện nghiên cứu."
                        icon={<RotateCcw className="h-5 w-5" />}
                        tone="green"
                    />

                    {/* [GIỮ] Mean recovery time */}
                    <MetricCard
                        title="Thời gian phục hồi TB"
                        value={formatSeconds(
                            metrics.meanRecoveryTimeSeconds
                        )}
                        description="Thời gian trung bình để phục hồi sau lỗi."
                        icon={<Clock3 className="h-5 w-5" />}
                        tone="amber"
                    />

                    {/* [GIỮ] SUS score */}
                    <MetricCard
                        title="Điểm SUS trung bình"
                        value={
                            metrics.meanUsabilityScore == null
                                ? "—"
                                : `${formatSus(
                                    metrics.meanUsabilityScore
                                )} / 100`
                        }
                        description={`Dựa trên ${formatNumber(
                            metrics.usabilityResponses
                        )} phản hồi SUS.`}
                        icon={<Gauge className="h-5 w-5" />}
                        tone="violet"
                    />

                    {/* [GIỮ] Counted errors */}
                    <MetricCard
                        title="Tổng số lỗi"
                        value={formatNumber(metrics.countedErrors)}
                        description="Tổng số lỗi được hệ thống ghi nhận để phân tích."
                        icon={<MousePointerClick className="h-5 w-5" />}
                        tone="red"
                    />

                    {/* [GIỮ] Assisted attempts */}
                    <MetricCard
                        title="Lượt có hỗ trợ"
                        value={formatNumber(
                            metrics.assistedAttempts
                        )}
                        description="Số lượt được ghi nhận có hỗ trợ từ Moderator."
                        icon={<HeartHandshake className="h-5 w-5" />}
                        tone="blue"
                    />
                </div>
            </section>

            {/* ================================================= */}
            {/* FOOTER NOTE */}
            {/* ================================================= */}

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <p className="text-xs leading-5 text-slate-600">
                    <strong>Phạm vi thống kê:</strong>{" "}
                    Các chỉ số được lấy từ báo cáo của backend
                    theo bộ lọc đang chọn. Không áp dụng quy
                    trình xét duyệt mẫu thủ công.
                </p>
            </div>
        </div>
    );
}
