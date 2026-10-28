
"use client";

import { Download, RotateCcw } from "lucide-react";
import {
    useState,
    type Dispatch,
    type SetStateAction,
} from "react";

import type {
    Cohort,
    Filters,
} from "./dashboard";

type Version = "V1" | "V2";

type Props = {
    cohort: string;
    busy: boolean;
    filters: Filters;
    queryParams: () => URLSearchParams;
    setCohort: Dispatch<SetStateAction<Cohort>>;
    setBusy: (val: boolean) => void;
    setFilters: Dispatch<SetStateAction<Filters>>;
    onReload: () => void;
};

export function DashboardControls({
    cohort,
    busy,
    filters,
    queryParams,
    setCohort,
    setBusy,
    setFilters,
    onReload,
}: Props) {
    const activeVersion: Version | "" =
        filters.uiVersion === "V2" || filters.uiVersion === "V1" ? filters.uiVersion : "";

    const changeVersion = (version: Version | "") => {
        if (busy) return;

        setBusy(true);
        setFilters((previous) => ({
            ...previous,
            uiVersion: version,
        }));
    };

    const updateFilter = (key: keyof Filters, value: string) => {
        setBusy(true);
        setFilters((previous) => ({
            ...previous,
            [key]: value,
        }));
    };

    const resetFilters = () => {
        setBusy(true);
        setFilters((previous) => ({
            ...previous,
            uiVersion: "",
            orderGroup: "",
            taskSet: "",
            from: "",
            to: "",
            participantId: "",
            researchSessionId: "",
            taskId: "",
        }));
    };

    const exportUrl = (format: "csv" | "excel") => {
        const params = new URLSearchParams(
            queryParams().toString()
        );

        const path =
            format === "excel"
                ? "/api/research/export/excel"
                : "/api/research/export";

        return `${path}?${params.toString()}`;
    };

    const inputClass =
        "mt-1 min-h-10 w-full rounded-lg border " +
        "border-slate-300 bg-white px-3 text-sm " +
        "text-slate-800 outline-none transition " +
        "focus:border-emerald-500";

    return (
        <div className="space-y-4">
            <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
                            Research dashboard
                        </p>
                        <h1 className="mt-2 text-2xl font-bold text-slate-900">
                            Track the BookEase experience
                        </h1>
                        <p className="mt-1 text-sm text-slate-600">
                            Analyze user actions by interface version.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <label className="flex items-center gap-2 text-sm text-slate-700">
                            <span>Sample group</span>
                            <select
                                value={cohort}
                                onChange={(event) => {
                                    // [SỬA] Chỉ nhận cohort hợp lệ
                                    const value = event.target.value;

                                    if (value === "pilot" || value === "main") {
                                        setCohort(value);
                                    }
                                }}

                                className="rounded-lg border border-slate-300 px-3 py-2"
                            >
                                <option value="pilot">Test sample</option>
                                <option value="main">Real sample</option>
                            </select>
                        </label>
                        {/* 
                        <button
                            type="button"
                            disabled={busy}
                            onClick={onReload}
                            className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                        >
                            {busy ? "Đang tải..." : "Tải lại"}
                        </button> */}
                    </div>
                </div>
            </header>

            <section className="overflow-hidden rounded-2xl">
                {/* Version tabs */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 pt-3">
                    <div
                        role="tablist"
                        aria-label="Phiên bản giao diện"
                        className="flex gap-2"
                    >
                        {(["", "V1", "V2"] as const).map((version) => (
                            <button
                                key={version}
                                type="button"
                                role="tab"
                                aria-selected={activeVersion === version}
                                disabled={busy}
                                onClick={() => changeVersion(version)}
                                className={`border-b-2 px-5 py-3 text-sm font-semibold transition disabled:opacity-50 ${activeVersion === version
                                    ? "border-emerald-600 text-emerald-700"
                                    : "border-transparent text-slate-500 hover:text-slate-900"
                                    }`}
                            >
                                {version ? `Set ${version}` : "Both V1 and V2"}
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-2 p-1.5">
                        <a
                            href={exportUrl("csv")}
                            download
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
                        >
                            <Download className="h-4 w-4" />
                            CSV
                        </a>

                        <a
                            href={exportUrl("excel")}
                            download
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-sm font-medium text-white hover:bg-emerald-700"
                        >
                            <Download className="h-4 w-4" />
                            Excel
                        </a>

                        <button
                            type="button"
                            onClick={resetFilters}
                            disabled={busy}
                            title="Xóa bộ lọc"
                            aria-label="Xóa bộ lọc"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                        >
                            <RotateCcw className="h-4 w-4" />
                        </button>
                    </div>

                </div>

                <div className="p-4">
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 mb-4">
                        <label className="text-sm text-slate-700">Order group
                            <select className={inputClass} value={filters.orderGroup} onChange={e => updateFilter("orderGroup", e.target.value)} disabled={busy}>
                                <option value="">All gruop</option>
                                <option value="V1_FIRST">V1 First</option>
                                <option value="V2_FIRST">V2 First</option>
                            </select>
                        </label>
                        <label className="text-sm text-slate-700">Task set
                            <select className={inputClass} value={filters.taskSet} onChange={e => updateFilter("taskSet", e.target.value)} disabled={busy}>
                                <option value="">Both A and B</option>
                                <option value="A">Set A</option>
                                <option value="B">Set B</option>
                            </select>
                        </label>
                        <label className="text-sm text-slate-700">Participant code
                            <input className={inputClass} value={filters.participantId} onChange={e => updateFilter("participantId", e.target.value)} placeholder="Ví dụ P-XXXXXX" disabled={busy} />
                        </label>
                        <label className="text-sm text-slate-700">Session code
                            <input className={inputClass} value={filters.researchSessionId} onChange={e => updateFilter("researchSessionId", e.target.value)} placeholder="Ví dụ S-XXXXXX" disabled={busy} />
                        </label>
                    </div>


                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <label className="text-sm text-slate-700">

                            <input
                                type="date"
                                value={filters.from}
                                onChange={(e) =>
                                    updateFilter("from", e.target.value)
                                }
                                className={inputClass}
                            />
                        </label>

                        <label className="text-sm text-slate-700">

                            <input
                                type="date"
                                value={filters.to}
                                onChange={(e) =>
                                    updateFilter("to", e.target.value)
                                }
                                className={inputClass}
                            />
                        </label>

                        {/* <label className="text-sm text-slate-700">
                            Participant ID
                            <input
                                value={filters.participantId}
                                onChange={(e) =>
                                    updateFilter("participantId", e.target.value)
                                }
                                className={inputClass}
                            />
                        </label>

                        <label className="text-sm text-slate-700">
                            Session ID
                            <input
                                value={filters.researchSessionId}
                                onChange={(e) =>
                                    updateFilter(
                                        "researchSessionId",
                                        e.target.value
                                    )
                                }
                                className={inputClass}
                            />
                        </label> */}

                        <label className="text-sm text-slate-700">

                            <select
                                value={filters.taskId}
                                onChange={(e) =>
                                    updateFilter("taskId", e.target.value)
                                }
                                className={inputClass}
                            >
                                <option value="">All</option>
                                <option value="register">Register</option>
                                <option value="login">Login</option>
                                <option value="preferences">Select preferences</option>
                                <option value="search_filter_save">Search/filter/save books</option>
                                <option value="reading_goal">Reading goal</option>
                            </select>
                        </label>
                    </div>


                </div>
            </section>
        </div>
    );
}
