import { loginSchema, registerSchema } from "@/schemas/auth.schema";
import {
    login,
    register,
    refresh,
    logout,
    publicUser,
} from "@/services/auth.service";

import { setAuthCookies, clearAuthCookies } from "./cookies";
import { json, route, readJSON, ApiError } from "./http";
import { requireSameOrigin } from "./csrf";
import { clientBucket, limit } from "./rate-limit";
import { requireAuth } from "./require-auth";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { mutateAttempt } from "@/lib/research/server";
import { recordAuthOutcome } from "@/lib/research/server";
// [MỚI] Model lượt nghiên cứu
import TaskAttempt from "@/models/TaskAttempt";

// [MỚI] Hash token để xác định đúng lượt nghiên cứu
import { tokenHash } from "@/lib/auth/tokens";
export function authSubmit(
    request: Request,
    kind: "login" | "register",
    adminOnly = false,
) {
    return route(async () => {
        try {
            requireSameOrigin(request);
            await limit(
                `${kind}:ip:${clientBucket(request)}`,
                kind === "login" ? 40 : 10,
            );
            const body = await readJSON(request);
            const parsed = (kind === "login" ? loginSchema : registerSchema).safeParse(
                body,
            );
            if (!parsed.success) {
                const fields: Record<string, string> = {};
                for (const issue of parsed.error.issues) {
                    const key = String(issue.path[0] ?? "form");
                    fields[key] ??= issue.message;
                }
                throw new ApiError(
                    422,
                    "VALIDATION_ERROR",
                    "Vui lòng kiểm tra thông tin.",
                    fields,
                );
            }
            const data = parsed.data;
            await limit(`${kind}:account:${data.email}`, kind === "login" ? 20 : 5);
            try {
                const researchActive = Boolean(data.research) && process.env.RESEARCH_ENABLED === "true";
            
                await connectDB();
                const perform = async (session?: mongoose.ClientSession) => {
                    // [GIỮ] Xử lý đăng nhập hoặc đăng ký
                    const result = kind === "login"
                        ? await login(
                            data,
                            session,
                            adminOnly ? "admin" : undefined
                        )
                        : await register(
                            registerSchema.parse(body),
                            session
                        );

                    if (researchActive) {
                        // [MỚI] Lấy ID tài khoản vừa xác thực.
                        const researchUserId = String(result.user.id);

                        // [SỬA] Hoàn thành nhiệm vụ và liên kết tài khoản
                        // bằng một thao tác MongoDB trong transaction.
                        const recorded = await mutateAttempt(
                            data.research!,
                            kind,
                            "success",
                            undefined,
                            session,
                            researchUserId
                        );

                        if (!recorded) {
                            throw new ApiError(
                                409,
                                "RESEARCH_NOT_ACTIVE",
                                "Tác vụ đã kết thúc hoặc hết hạn."
                            );
                        }


                        // [MỚI] Không xác nhận thành công nếu userId chưa được lưu.
                        if (recorded.userId !== researchUserId) {
                            throw new ApiError(
                                409,
                                "RESEARCH_USER_LINK_FAILED",
                                "Không thể liên kết tài khoản với lượt nghiên cứu."
                            );
                        }
                    }

                    return result;
                };
                // A committed research success and its auth session are atomic.
                // MongoDB replica set / Atlas is required only for active research attempts.
                const result = researchActive
                    ? await mongoose.connection.transaction(session => perform(session))
                    : await perform();
                const researchRecorded = researchActive ? true : null;
                const response = json(
                    { user: result.user, researchRecorded },
                    kind === "register" ? 201 : 200,
                );
                setAuthCookies(response, result.access, result.refresh);
                return response;
            } catch (error) {
                console.error("[auth/register] failed:", error);
                if (error instanceof ApiError) {
                    if (error.code === "INVALID_CREDENTIALS" || error.code === "EMAIL_TAKEN") {
                        const research = await recordAuthOutcome(
                            data.research,
                            kind,
                            error.code === "INVALID_CREDENTIALS"
                                ? "CREDENTIALS_REJECTED"
                                : "EMAIL_UNAVAILABLE",
                        );

                        return json(
                            {
                                code: error.code,
                                message:
                                    error.code === "INVALID_CREDENTIALS"
                                        ? "Email hoặc mật khẩu chưa chính xác. Vui lòng thử lại."
                                        : "Email này đã được sử dụng. Vui lòng chọn email khác.",
                                fields:
                                    error.code === "EMAIL_TAKEN"
                                        ? {
                                            email:
                                                "Email này đã được sử dụng. Vui lòng chọn email khác.",
                                        }
                                        : undefined,
                                researchRecorded: research.researchRecorded,
                                researchErrorId: research.researchErrorId,
                            },
                            error.status,
                        );
                    }
                }
                throw error;

            }
        } catch (error) {
            console.error(`[auth/${kind}] request failed:`, error);
            throw error;
        }
    });
}
export function refreshHandler(request: Request) {
    return route(async () => {
        requireSameOrigin(request);
        await limit(`refresh:${clientBucket(request)}`, 120, 60);
        const result = await refresh();
        const response = json({ user: result.user });
        setAuthCookies(response, result.access, result.refresh);
        return response;
    });
}
export function logoutHandler(request: Request) {
    return route(async () => {
        requireSameOrigin(request);
        await logout();
        const response = json({ ok: true });
        clearAuthCookies(response);
        return response;
    });
}
export function meHandler() {
    return route(async () => {
        const { user } = await requireAuth();
        return json({ user: publicUser(user) });
    });
}
