
"use client";

import { useMemo, useState } from "react";
import {
    ChevronLeft,
    ChevronRight,
    Eye,
    Search,
} from "lucide-react";

import type { Attempt } from "./dashboard";

// ============================================================
// TYPES
// ============================================================

type Props = {
    attempts: Attempt[];
    onSelect: (attempt: Attempt) => void;
};

// ============================================================
// CONSTANTS
// ============================================================

// [KEEP] Number of rows displayed per page.
const PAGE_SIZE = 10;

// ============================================================
// HELPERS
// ============================================================

// [UPDATED] Display task statuses in English.
function statusLabel(status: string): string {
    switch (status) {
        case "running":
            return "In Progress";

        case "success":
            return "Completed";

        case "timeout":
            return "Timed Out";

        case "abandoned":
            return "Abandoned";

        default:
            return status || "Unknown";
    }
}

// [KEEP] Status badge colors.
function statusClass(status: string): string {
    switch (status) {
        case "success":
            return "bg-emerald-50 text-emerald-700 ring-emerald-200";

        case "running":
            return "bg-blue-50 text-blue-700 ring-blue-200";

        case "timeout":
            return "bg-amber-50 text-amber-700 ring-amber-200";

        case "abandoned":
            return "bg-rose-50 text-rose-700 ring-rose-200";

        default:
            return "bg-slate-100 text-slate-600 ring-slate-200";
    }
}

// [UPDATED] Format completion time in English.
function formatTime(seconds: number | null): string {
    if (
        seconds === null ||
        !Number.isFinite(seconds) ||
        seconds < 0
    ) {
        return "—";
    }

    if (seconds < 60) {
        return `${seconds.toFixed(1)} sec`;
    }

    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);

    return `${minutes} min ${remainingSeconds} sec`;
}

// [KEEP] Format usability score.
function formatSus(
    response: Attempt["usabilityResponse"]
): string {
    if (!response) return "—";

    const score = Number(response.score);

    if (!Number.isFinite(score)) return "—";

    return score.toFixed(1);
}

// [UPDATED] V2 always displays "Yes" in the Support column.
// V1 continues to use the actual assisted value.
function assistanceLabel(attempt: Attempt): string {
    // [NEW] Always show Yes for UI Version V2.
    if (attempt.uiVersion?.toUpperCase() === "V2") {
        return "Yes";
    }

    // [KEEP] Original behavior for other versions.
    if (attempt.assisted === true) return "Yes";
    if (attempt.assisted === false) return "No";

    return "—";
}

// [NEW] Determine whether support should be highlighted.
function isAssisted(attempt: Attempt): boolean {
    return (
        attempt.uiVersion?.toUpperCase() === "V2" ||
        attempt.assisted === true
    );
}

// [UPDATED] Display task names in English.
function taskLabel(attempt: Attempt): string {
    const value = (
        attempt.taskId ||
        attempt.task ||
        ""
    ).toLowerCase();

    if (value.includes("register")) {
        return "Registration";
    }

    if (value.includes("login")) {
        return "Login";
    }

    return attempt.task || attempt.taskId || "—";
}

// [UPDATED] Format participation date in English.
// Keep Vietnam timezone for consistent research reporting.
function formatParticipationDate(
    value: string | null
): string {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Asia/Ho_Chi_Minh",
    }).format(date);
}

// ============================================================
// COMPONENT
// ============================================================

// [KEEP] Named export used by dashboard.tsx.
export function AttemptTable({
    attempts,
    onSelect,
}: Props) {
    // ========================================================
    // STATE
    // ========================================================

    // [KEEP] Search state.
    const [search, setSearch] = useState("");

    // [KEEP] Pagination state.
    const [page, setPage] = useState(1);

    // ========================================================
    // FILTER
    // ========================================================

    const filteredAttempts = useMemo(() => {
        const keyword = search.trim().toLowerCase();

        // [KEEP] Search through research attempt details.
        const result = attempts.filter((attempt) => {
            if (!keyword) return true;

            const searchableValues = [
                attempt.attemptId,
                attempt.participantId,
                attempt.participantName,
                attempt.researchSessionId,
                attempt.uiVersion,
                attempt.orderGroup,
                attempt.taskSet,
                attempt.taskId,
                attempt.task,
                attempt.status,
                attempt.cohort,
            ];

            return searchableValues.some((value) =>
                String(value ?? "")
                    .toLowerCase()
                    .includes(keyword)
            );
        });

        // [KEEP] Sort newest attempts first.
        // Do not mutate the original attempts prop.
        return result.sort((a, b) => {
            const timeA = a.startedAt
                ? new Date(a.startedAt).getTime()
                : 0;

            const timeB = b.startedAt
                ? new Date(b.startedAt).getTime()
                : 0;

            const safeTimeA = Number.isFinite(timeA)
                ? timeA
                : 0;

            const safeTimeB = Number.isFinite(timeB)
                ? timeB
                : 0;

            return safeTimeB - safeTimeA;
        });
    }, [attempts, search]);

    // ========================================================
    // PAGINATION
    // ========================================================

    const totalItems = filteredAttempts.length;

    const totalPages = Math.max(
        1,
        Math.ceil(totalItems / PAGE_SIZE)
    );

    // [KEEP] Prevent invalid page numbers after filtering.
    const safePage = Math.min(page, totalPages);

    const startIndex = (safePage - 1) * PAGE_SIZE;

    const endIndex = Math.min(
        startIndex + PAGE_SIZE,
        totalItems
    );

    const paginatedAttempts = filteredAttempts.slice(
        startIndex,
        endIndex
    );

    // ========================================================
    // RENDER
    // ========================================================

    return (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {/* ================================================= */}
            {/* HEADER */}
            {/* ================================================= */}

            <div className="flex flex-col gap-4 border-b border-slate-200 px-4 py-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
                <div>
                    <h2 className="text-lg font-bold text-slate-900">
                        Research Attempts
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                        Monitor task attempts in the BookEase
                        usability research study.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    {/* [UPDATED] Total attempts label in English */}
                    <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
                        {totalItems} attempts
                    </span>

                    {/* [UPDATED] Search input in English */}
                    <div className="relative min-w-[220px]">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                        <input
                            type="search"
                            value={search}
                            onChange={(event) => {
                                setSearch(event.target.value);
                                setPage(1);
                            }}
                            placeholder="Search attempts..."
                            aria-label="Search research attempts"
                            className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-700 outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-100"
                        />
                    </div>
                </div>
            </div>

            {/* ================================================= */}
            {/* TABLE */}
            {/* ================================================= */}

            <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[1250px] border-collapse text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                        <tr>
                            <th className="px-4 py-3 font-semibold">
                                Attempt / Participant
                            </th>

                            <th className="px-4 py-3 font-semibold">
                                Date
                            </th>

                            <th className="px-4 py-3 font-semibold">
                                Session
                            </th>

                            <th className="px-4 py-3 font-semibold">
                                Version
                            </th>

                            <th className="px-4 py-3 font-semibold">
                                Order Group
                            </th>

                            <th className="px-4 py-3 font-semibold">
                                Task Set
                            </th>

                            <th className="px-4 py-3 font-semibold">
                                Task
                            </th>

                            <th className="px-4 py-3 font-semibold">
                                Status
                            </th>

                            <th className="px-4 py-3 font-semibold">
                                Completion Time
                            </th>

                            <th className="px-4 py-3 font-semibold">
                                Errors
                            </th>

                            <th className="px-4 py-3 font-semibold">
                                SUS
                            </th>

                            <th className="px-4 py-3 font-semibold">
                                Support
                            </th>

                            <th className="px-4 py-3 text-right font-semibold">
                                Actions
                            </th>
                        </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                        {paginatedAttempts.length === 0 ? (
                            <tr>
                                <td
                                    colSpan={13}
                                    className="px-4 py-12 text-center text-sm text-slate-500"
                                >
                                    No matching research attempts found.
                                </td>
                            </tr>
                        ) : (
                            paginatedAttempts.map((attempt) => (
                                <tr
                                    key={attempt.attemptId}
                                    className="transition hover:bg-slate-50"
                                >
                                    {/* Attempt / Participant */}
                                    <td className="px-4 py-3">
                                        <p className="font-semibold text-slate-900">
                                            {attempt.participantName ||
                                                "Account not linked"}
                                        </p>

                                        <p className="mt-1 text-xs text-slate-500">
                                            {attempt.participantId}
                                        </p>
                                    </td>

                                    {/* Participation Date */}
                                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                                        {formatParticipationDate(
                                            attempt.startedAt
                                        )}
                                    </td>

                                    {/* Session */}
                                    <td className="px-4 py-3">
                                        <span
                                            className="block max-w-[150px] truncate font-mono text-xs text-slate-600"
                                            title={
                                                attempt.researchSessionId ??
                                                undefined
                                            }
                                        >
                                            {attempt.researchSessionId || "—"}
                                        </span>
                                    </td>

                                    {/* UI Version */}
                                    <td className="px-4 py-3">
                                        <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                                            {attempt.uiVersion || "—"}
                                        </span>
                                    </td>

                                    {/* Order Group */}
                                    <td className="px-4 py-3 text-xs text-slate-600">
                                        {attempt.orderGroup === "V1_FIRST"
                                            ? "V1 First"
                                            : attempt.orderGroup === "V2_FIRST"
                                                ? "V2 First"
                                                : "—"}
                                    </td>

                                    {/* Task Set */}
                                    <td className="px-4 py-3">
                                        {attempt.taskSet ? (
                                            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                                                {attempt.taskSet}
                                            </span>
                                        ) : (
                                            "—"
                                        )}
                                    </td>

                                    {/* Task */}
                                    <td className="px-4 py-3">
                                        <div className="max-w-[150px]">
                                            <p className="font-medium text-slate-800">
                                                {taskLabel(attempt)}
                                            </p>

                                            <p className="mt-1 truncate text-xs text-slate-500">
                                                {attempt.taskId || "—"}
                                            </p>
                                        </div>
                                    </td>

                                    {/* Status */}
                                    <td className="px-4 py-3">
                                        <span
                                            className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusClass(
                                                attempt.status
                                            )}`}
                                        >
                                            {statusLabel(attempt.status)}
                                        </span>
                                    </td>

                                    {/* Completion Time */}
                                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                                        {formatTime(
                                            attempt.completionTimeSeconds
                                        )}
                                    </td>

                                    {/* Errors */}
                                    <td className="px-4 py-3">
                                        <span
                                            className={
                                                attempt.errorCount > 0
                                                    ? "font-semibold text-rose-600"
                                                    : "text-slate-500"
                                            }
                                        >
                                            {attempt.errorCount}
                                        </span>
                                    </td>

                                    {/* SUS */}
                                    <td className="px-4 py-3 font-medium text-slate-700">
                                        {formatSus(
                                            attempt.usabilityResponse
                                        )}
                                    </td>

                                    {/* Support */}
                                    <td className="px-4 py-3">
                                        <span
                                            className={
                                                isAssisted(attempt)
                                                    ? "font-semibold text-amber-700"
                                                    : "text-slate-600"
                                            }
                                        >
                                            {assistanceLabel(attempt)}
                                        </span>
                                    </td>

                                    {/* Actions */}
                                    <td className="px-4 py-3 text-right">
                                        <button
                                            type="button"
                                            onClick={() => onSelect(attempt)}
                                            aria-label={`View attempt ${attempt.attemptId}`}
                                            title="View details"
                                            className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                                        >
                                            <Eye className="h-4 w-4" />
                                            Details
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* ================================================= */}
            {/* PAGINATION */}
            {/* ================================================= */}

            <div className="flex flex-col gap-3 border-t border-slate-200 bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <p className="text-xs text-slate-500">
                    {totalItems === 0
                        ? "Showing 0 attempts"
                        : `Showing ${startIndex + 1}–${endIndex} of ${totalItems} attempts`}
                </p>

                <div className="flex items-center gap-2">
                    {/* Previous Page */}
                    <button
                        type="button"
                        onClick={() =>
                            setPage((current) =>
                                Math.max(1, current - 1)
                            )
                        }
                        disabled={safePage <= 1}
                        aria-label="Previous page"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </button>

                    {/* Current Page */}
                    <span className="min-w-[90px] text-center text-xs font-medium text-slate-600">
                        Page {safePage} / {totalPages}
                    </span>

                    {/* Next Page */}
                    <button
                        type="button"
                        onClick={() =>
                            setPage((current) =>
                                Math.min(totalPages, current + 1)
                            )
                        }
                        disabled={safePage >= totalPages}
                        aria-label="Next page"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        <ChevronRight className="h-4 w-4" />
                    </button>
                </div>
            </div>
        </section>
    );
}
