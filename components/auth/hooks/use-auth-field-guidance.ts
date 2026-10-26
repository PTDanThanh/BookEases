"use client";

import { useState } from "react";
import { loginSchema, registerSchema } from "@/schemas/auth.schema";
import type { AuthMode, Values } from "../lib/auth-form-config";

type Field = keyof Values;

type Guidance = {
    text: string;
    valid: boolean;
} | null;

// [MỚI] Email mẫu để hướng dẫn người dùng V2.
const EMAIL_EXAMPLE = "abc@gmail.com";

// [MỚI] Phân tích lỗi email cụ thể.
// Chỉ dùng để hướng dẫn nhập liệu, không thay thế schema xác thực.
function getEmailGuidance(email: string): Guidance {
    const value = email.trim();

    const example = `(Ví dụ: ${EMAIL_EXAMPLE})`;

    // [MỚI] Không cho phép khoảng trắng.
    if (/\s/.test(email)) {
        return {
            text: `Email không được chứa khoảng trắng. ${example}`,
            valid: false,
        };
    }

    // [MỚI] Kiểm tra ký tự @.
    if (!value.includes("@")) {
        return {
            text: `Email đang thiếu dấu @ ${example}`,
            valid: false,
        };
    }

    const parts = value.split("@");

    // [MỚI] Email chỉ được có một dấu @.
    if (parts.length > 2) {
        return {
            text: `Email chỉ được chứa một dấu @. ${example}`,
            valid: false,
        };
    }

    const [localPart, domain] = parts;

    // [MỚI] Kiểm tra phần trước @.
    if (!localPart) {
        return {
            text: `Email đang thiếu tên người dùng trước dấu @. ${example}`,
            valid: false,
        };
    }

    // [MỚI] Kiểm tra phần tên miền.
    if (!domain) {
        const extra =
            localPart.endsWith(".")
                ? " Phần trước @ cũng không được kết thúc bằng dấu chấm."
                : "";

        return {
            text: `Email đang thiếu tên miền sau dấu @.${extra} ${example}`,
            valid: false,
        };
    }

    // [MỚI] Kiểm tra dấu chấm ở phần trước @.
    if (
        localPart.startsWith(".") ||
        localPart.endsWith(".") ||
        localPart.includes("..")
    ) {
        return {
            text: `Phần trước @ không được bắt đầu, kết thúc bằng dấu chấm hoặc có hai dấu chấm liên tiếp. ${example}`,
            valid: false,
        };
    }

    // [MỚI] Kiểm tra ký tự không hợp lệ trong phần trước @.
    if (!/^[a-zA-Z0-9._%+-]+$/.test(localPart)) {
        return {
            text: `Phần trước @ chứa ký tự không được hỗ trợ. ${example}`,
            valid: false,
        };
    }

    // [MỚI] Kiểm tra tên miền.
    if (!domain.includes(".")) {
        return {
            text: `Tên miền cần có phần mở rộng như .com hoặc .vn. ${example}`,
            valid: false,
        };
    }

    const domainParts = domain.split(".");

    if (
        domainParts.some(
            (part) =>
                !part ||
                part.startsWith("-") ||
                part.endsWith("-") ||
                !/^[a-zA-Z0-9-]+$/.test(part)
        )
    ) {
        return {
            text: `Tên miền không đúng định dạng. ${example}`,
            valid: false,
        };
    }

    const extension = domainParts[domainParts.length - 1];

    if (extension.length < 2) {
        return {
            text: `Phần mở rộng tên miền chưa đầy đủ. ${example}`,
            valid: false,
        };
    }

    return null;
}

// [GIỮ] Hook hướng dẫn nhập liệu sớm dành cho V2.
// Không gọi study.recordWithId() tại đây.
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
        // [GIỮ] Không hiển thị hướng dẫn sớm khi chưa bật tính năng.
        if (!enabled) return null;

        const value = values[field];
        const active = focused === field;
        const shouldShow = active || visited[field];

        if (!shouldShow) return null;

        // [GIỮ] Không công khai quy tắc mật khẩu khi đăng nhập.
        if (mode === "login" && field === "password") {
            return null;
        }

        // [GIỮ] Kiểm tra trường chưa nhập.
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
                    text:
                        field === "email"
                            ? `Vui lòng nhập email. Ví dụ: ${EMAIL_EXAMPLE}`
                            : "Vui lòng nhập thông tin bắt buộc.",
                    valid: false,
                }
                : null;
        }

        // [GIỮ] Schema là nguồn xác thực chính.
        const schema =
            mode === "login" ? loginSchema : registerSchema;

        const result = schema.safeParse(values);

        const issue = result.success
            ? undefined
            : result.error.issues.find(
                (item) => item.path[0] === field,
            );

        // [MỚI] Khi email không đạt schema,
        // phân tích nguyên nhân để đưa ra hướng dẫn cụ thể.
        if (field === "email" && issue) {
            const emailGuidance = getEmailGuidance(value);

            return (
                emailGuidance ?? {
                    text: `${issue.message} Ví dụ: ${EMAIL_EXAMPLE}`,
                    valid: false,
                }
            );
        }

        // [GIỮ] Hiển thị lỗi từ schema cho các trường khác.
        if (issue) {
            return {
                text: issue.message,
                valid: false,
            };
        }

        // [GIỮ] Hiển thị khi dữ liệu hợp lệ.
        return {
            text:
                field === "confirmPassword"
                    ? "Mật khẩu xác nhận đã khớp."
                    : field === "email"
                        ? "Định dạng email hợp lệ."
                        : "Thông tin đã được xác nhận.",
            valid: true,
        };
    }

    return {
        guidanceFor,

        // [GIỮ] Bắt đầu hướng dẫn khi focus.
        onFocus: (field: Field) => {
            setFocused(field);
        },

        // [GIỮ] Đánh dấu đã tương tác khi blur.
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