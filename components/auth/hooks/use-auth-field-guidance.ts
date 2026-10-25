"use client";

import { useState } from "react";
import { loginSchema, registerSchema } from "@/schemas/auth.schema";
import type { AuthMode, Values } from "../lib/auth-form-config";

type Field = keyof Values;

type Guidance = {
    text: string;
    valid: boolean;
} | null;

// [MỚI] Hướng dẫn nhập liệu sớm chỉ dành cho V2.
// Không gọi study.recordWithId() ở đây.
export function useAuthFieldGuidance(
    mode: AuthMode,
    enabled: boolean,
    values: Values,
) {
    const [focused, setFocused] = useState<Field | null>(null);

    const [visited, setVisited] = useState<
        Partial<Record<Field, boolean>>
    >({});

    function guidanceFor(field: Field): Guidance {
        // [GIỮ] V1 và người dùng thông thường không có hướng dẫn sớm.
        if (!enabled) return null;

        const value = values[field];
        const active = focused === field;
        const shouldShow = active || visited[field];

        if (!shouldShow) return null;

        // [MỚI] Không công khai quy tắc đăng ký khi đăng nhập.
        if (mode === "login" && field === "password") {
            return null;
        }

        // [MỚI] Chưa nhập dữ liệu.
        if (!value) {
            if (
                active &&
                mode === "register" &&
                field === "password"
            ) {
                return {
                    text: "Nhập mật khẩu để xem yêu cầu cần đáp ứng.",
                    valid: false,
                };
            }

            return visited[field]
                ? {
                    text: "Vui lòng nhập thông tin bắt buộc.",
                    valid: false,
                }
                : null;
        }

        // [GIỮ] Sử dụng chung schema với Submit.
        const schema =
            mode === "login" ? loginSchema : registerSchema;

        const result = schema.safeParse(values);

        const issue = result.success
            ? undefined
            : result.error.issues.find(
                (item) => item.path[0] === field,
            );

        if (issue) {
            return {
                text: issue.message,
                valid: false,
            };
        }

        return {
            text:
                field === "confirmPassword"
                    ? "Mật khẩu xác nhận đã khớp."
                    : "Thông tin đã được xác nhận.",
            valid: true,
        };
    }

    return {
        guidanceFor,

        // [MỚI] Bắt đầu hiển thị hướng dẫn khi focus.
        onFocus: (field: Field) => {
            setFocused(field);
        },

        // [MỚI] Đánh dấu đã tương tác khi blur.
        onBlur: (field: Field) => {
            setFocused((current) =>
                current === field ? null : current,
            );

            setVisited((previous) => ({
                ...previous,
                [field]: true,
            }));
        },
    };
}