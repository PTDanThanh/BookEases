"use client";

import type { RefObject } from "react";
import { Eye, EyeOff } from "lucide-react";

import {
    inputClass,
    type AuthMode as Mode,
    type Values,
} from "./lib/auth-form-config";

type Field = keyof Values;

type FieldGuidance = {
    text: string;
    valid: boolean;
} | null;

interface AuthFieldsProps {
    mode: Mode;
    values: Values;
    fields: Record<string, string>;
    authError: string;

    showPassword: boolean;
    setShowPassword: (
        updater: (previous: boolean) => boolean,
    ) => void;

    fieldRefs: RefObject<
        Partial<Record<Field, HTMLInputElement | null>>
    >;

    handleChange: (field: Field, value: string) => void;
    onFirstFocus: (field: Field) => void;

    // [MỚI] Hỗ trợ nhập liệu V2.
    guidanceFor?: (field: Field) => FieldGuidance;
    onGuidanceFocus?: (field: Field) => void;
    onGuidanceBlur?: (field: Field) => void;
}

export function AuthFields({
    mode,
    values,
    fields,
    authError,
    showPassword,
    setShowPassword,
    fieldRefs,
    handleChange,
    onFirstFocus,
    guidanceFor,
    onGuidanceFocus,
    onGuidanceBlur,
}: AuthFieldsProps) {
    const keys: Field[] =
        mode === "register"
            ? ["fullName", "email", "password", "confirmPassword"]
            : ["email", "password"];

    const labels: Record<Field, string> = {
        fullName: "Họ và tên",
        email: "Email",
        password: "Mật khẩu",
        confirmPassword: "Xác nhận mật khẩu",
    };

    const placeholders: Record<Field, string> = {
        fullName: "Tên của bạn",
        email: "user@gmail.com",
        password:
            mode === "login"
                ? "Nhập mật khẩu"
                : "Tạo mật khẩu của bạn",
        confirmPassword: "Nhập lại mật khẩu",
    };

    return (
        <>
            {keys.map((key) => {
                const isPassword =
                    key === "password" ||
                    key === "confirmPassword";

                const inputId = `${mode}-${key}`;
                const errorId = `${inputId}-error`;
                const guidanceId = `${inputId}-guidance`;

                const hasAuthError =
                    mode === "login" &&
                    key === "password" &&
                    Boolean(authError);

                // [MỚI] Không hiện hướng dẫn nếu có lỗi Submit.
                const guidance =
                    !fields[key] && !hasAuthError
                        ? guidanceFor?.(key)
                        : null;

                const describedBy = fields[key]
                    ? errorId
                    : hasAuthError
                        ? `${inputId}-auth-error`
                        : guidance
                            ? guidanceId
                            : undefined;

                return (
                    <div key={key}>
                        <label
                            htmlFor={inputId}
                            className="text-[12px] md:text-sm font-semibold text-slate-700"
                        >
                            {labels[key]}
                        </label>

                        <div className="relative">
                            <input
                                ref={(node) => {
                                    fieldRefs.current[key] = node;
                                }}
                                id={inputId}
                                name={key}
                                required
                                type={
                                    isPassword
                                        ? showPassword
                                            ? "text"
                                            : "password"
                                        : key === "email"
                                            ? "email"
                                            : "text"
                                }
                                autoComplete={
                                    key === "fullName"
                                        ? "name"
                                        : key === "email"
                                            ? "email"
                                            : key === "password" &&
                                                mode === "login"
                                                ? "current-password"
                                                : "new-password"
                                }
                                autoCapitalize={
                                    key === "email"
                                        ? "none"
                                        : undefined
                                }
                                spellCheck={
                                    key === "email"
                                        ? false
                                        : undefined
                                }
                                placeholder={placeholders[key]}
                                maxLength={
                                    key === "fullName"
                                        ? 100
                                        : key === "email"
                                            ? 254
                                            : 128
                                }
                                value={values[key]}
                                onChange={(event) => {
                                    handleChange(
                                        key,
                                        event.target.value,
                                    );
                                }}
                                onFocus={() => {
                                    // [MỚI] Hướng dẫn V2.
                                    onGuidanceFocus?.(key);

                                    // [GIỮ] Logic bắt đầu nghiên cứu.
                                    onFirstFocus(key);
                                }}
                                onBlur={() => {
                                    // [MỚI] Kiểm tra sau khi rời ô.
                                    onGuidanceBlur?.(key);
                                }}
                                aria-invalid={
                                    Boolean(fields[key]) ||
                                    hasAuthError
                                }
                                aria-describedby={describedBy}
                                className={`
                                    ${inputClass}
                                    ${isPassword ? "pr-14" : ""}
                                    ${fields[key]
                                        ? "border-red-400 focus:border-red-500 focus:ring-red-50"
                                        : ""
                                    }
                                `}
                            />

                            {isPassword && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowPassword(
                                            (previous) => !previous,
                                        );
                                    }}
                                    aria-label={
                                        showPassword
                                            ? "Ẩn mật khẩu"
                                            : "Hiện mật khẩu"
                                    }
                                    aria-pressed={showPassword}
                                    className="absolute bottom-1 right-2 flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
                                >
                                    {showPassword ? (
                                        <EyeOff
                                            aria-hidden="true"
                                            className=" h-3 w-3 md:h-5 md:w-5"
                                        />
                                    ) : (
                                        <Eye
                                            aria-hidden="true"
                                            className=" h-3 w-3 md:h-5 md:w-5"
                                        />
                                    )}
                                </button>
                            )}
                        </div>

                        {/* [GIỮ] Lỗi xác thực đăng nhập. */}
                        {hasAuthError && (
                            <p
                                id={`${inputId}-auth-error`}
                                role="alert"
                                className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm leading-6 text-amber-900"
                            >
                                {authError}
                            </p>
                        )}

                        {/* [MỚI] Hướng dẫn V2.
                            Không ghi lỗi nghiên cứu.
                            Không dùng role="alert" liên tục. */}
                        {guidance && (
                            <p
                                id={guidanceId}
                                role="status"
                                className={`mt-1 text-xs ${guidance.valid
                                    ? "text-emerald-700"
                                    : "text-slate-600"
                                    }`}
                            >
                                {guidance.text}
                            </p>
                        )}

                        {/* [GIỮ] Lỗi Submit. */}
                        {fields[key] && (
                            <p
                                id={errorId}
                                role="alert"
                                className="mt-1 text-xs text-red-600"
                            >
                                {fields[key]}
                            </p>
                        )}
                    </div>
                );
            })}
        </>
    );
}