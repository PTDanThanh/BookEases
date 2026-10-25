import type { ErrorCode } from "@/lib/research/metrics";
// [TÁCH] Types và CSS giữ nguyên.
export type AuthMode = "login" | "register";
export type Values = {
    fullName: string;
    email: string;
    password: string;
    confirmPassword: string;
};
export type ApiFailure = {
    code?: string;
    message?: string;
    fields?: Record<string, string>;
    researchRecorded?: boolean | null;
    researchErrorId?: string | null;
};
export const EMPTY_VALUES: Values = {
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
};
export const ERROR_CODES: Record<string, ErrorCode> = {
    fullName: "NAME_INVALID",
    email: "EMAIL_INVALID",
    password: "PASSWORD_INVALID",
    confirmPassword: "CONFIRM_MISMATCH",
};

export const primaryClass =
    "mt-5 flex min-h-12 w-full items-center justify-center gap-2 " +
    "rounded-2xl bg-emerald-700 px-5 py-3 font-semibold text-white " +
    "transition hover:bg-emerald-800 focus-visible:outline-2 " +
    "focus-visible:outline-offset-4 focus-visible:outline-emerald-600 " +
    "disabled:cursor-not-allowed disabled:opacity-60";
export const inputClass =
    "mt-2 min-h-12 w-full rounded-2xl border border-slate-200 " +
    "bg-white px-4 py-3 text-[12px] md:text-sm text-slate-900 outline-none " +
    "transition placeholder:text-slate-400 focus:border-emerald-600 " +
    "focus:ring-4 focus:ring-emerald-50 disabled:bg-slate-50 " +
    "disabled:opacity-70";

