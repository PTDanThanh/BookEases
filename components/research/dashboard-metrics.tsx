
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

    return value.toLocaleString("en-US", {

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

    return `${value.toLocaleString("en-US", {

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

    return `${value.toLocaleString("en-US", {

        maximumFractionDigits: 1,

    })} sec`;

}

// [GIỮ] Định dạng điểm SUS.

function formatSus(

    value: number | null | undefined

): string {

    if (value == null || !Number.isFinite(value)) {

        return "—";

    }

    return value.toLocaleString("en-US", {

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

                    title="Task Performance"

                    description="Summary of task statuses and outcomes for the currently selected filters."

                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">

                    {/* [MỚI] Tổng lượt thực hiện */}

                    <MetricCard

                        title="Total Attempts"

                        value={formatNumber(metrics.started)}

                        description="Total number of task attempts started."

                        icon={<Users className="h-5 w-5" />}

                        tone="slate"

                    />

                    {/* [MỚI] Hoàn thành */}

                    <MetricCard

                        title="Completed"

                        value={formatNumber(metrics.successful)}

                        description="Number of successfully completed task attempts."

                        icon={<CheckCircle2 className="h-5 w-5" />}

                        tone="green"

                    />

                    {/* [MỚI] Đang thực hiện */}

                    <MetricCard

                        title="In Progress"

                        value={formatNumber(metrics.ongoing)}

                        description="Number of task attempts currently in progress."

                        icon={<Activity className="h-5 w-5" />}

                        tone="blue"

                    />

                    {/* [MỚI] Hết giờ */}

                    <MetricCard

                        title="Timed Out"

                        value={formatNumber(metrics.timedOut)}

                        description="Number of task attempts that exceeded the time limit."

                        icon={<Hourglass className="h-5 w-5" />}

                        tone="amber"

                    />

                    {/* [MỚI] Bỏ dở */}

                    <MetricCard

                        title="Abandoned"

                        value={formatNumber(metrics.abandoned)}

                        description="Number of task attempts ended before completion."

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

                    title="Performance Metrics"

                    description="Metrics evaluating task completion and execution time."

                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

                    {/* [GIỮ] Completion rate */}

                    <MetricCard

                        title="Completion Rate"

                        value={formatPercent(

                            metrics.completionRatePercent

                        )}

                        description="Task completion rate calculated using the system formula."

                        icon={<Gauge className="h-5 w-5" />}

                        tone="green"

                    />

                    {/* [GIỮ] Mean completion time */}

                    <MetricCard

                        title="Average Completion Time"

                        value={formatSeconds(

                            metrics.meanSuccessfulTimeSeconds

                        )}

                        description="Average time for successfully completed task attempts."

                        icon={<Timer className="h-5 w-5" />}

                        tone="blue"

                    />

                    {/* [GIỮ] Error rate */}

                    <MetricCard

                        title="Error Rate"

                        value={formatPercent(

                            metrics.errorRatePercent

                        )}

                        description="Error rate calculated using the current analysis rules."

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

                    title="Usability"

                    description="Metrics reflecting error recovery, ease of use, and research assistance."

                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

                    {/* [GIỮ] Recovery rate */}

                    <MetricCard

                        title="Recovery Rate"

                        value={formatPercent(

                            metrics.recoveryRatePercent

                        )}

                        description="Error recovery rate based on research event data."

                        icon={<RotateCcw className="h-5 w-5" />}

                        tone="green"

                    />

                    {/* [GIỮ] Mean recovery time */}

                    <MetricCard

                        title="Average Recovery Time"

                        value={formatSeconds(

                            metrics.meanRecoveryTimeSeconds

                        )}

                        description="Average time required to recover from errors."

                        icon={<Clock3 className="h-5 w-5" />}

                        tone="amber"

                    />

                    {/* [GIỮ] SUS score */}

                    <MetricCard

                        title="Average SUS Score"

                        value={

                            metrics.meanUsabilityScore == null

                                ? "—"

                                : `${formatSus(

                                    metrics.meanUsabilityScore

                                )} / 100`

                        }

                        description={`Based on ${formatNumber(

                            metrics.usabilityResponses

                        )} SUS responses.`}

                        icon={<Gauge className="h-5 w-5" />}

                        tone="violet"

                    />

                    {/* [GIỮ] Counted errors */}

                    <MetricCard

                        title="Total Errors"

                        value={formatNumber(metrics.countedErrors)}

                        description="Total number of errors recorded by the system for analysis."

                        icon={<MousePointerClick className="h-5 w-5" />}

                        tone="red"

                    />

                    {/* [GIỮ] Assisted attempts */}

                    <MetricCard

                        title="Assisted Attempts"

                        value={formatNumber(

                            metrics.assistedAttempts

                        )}

                        description="Number of attempts recorded as assisted by a moderator."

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

                    <strong>Statistics Scope:</strong>{" "}

                    Metrics are taken from the backend report

                    using the selected filters. No manual sample

                    review process is applied.

                </p>

            </div>

        </div>

    );

}
