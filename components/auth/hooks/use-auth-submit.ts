"use client";
import type { FormEvent, Dispatch, SetStateAction, RefObject } from "react";
import axios from "axios";
import { loginSchema, registerSchema } from "@/schemas/auth.schema";
import type { ErrorCode } from "@/lib/research/metrics";
import { savePendingUsabilitySurvey } from "@/lib/research/usability-pending";
import { ERROR_CODES, type Values, type AuthMode, type ApiFailure } from "../lib/auth-form-config";
import { useTaskStudy } from "@/hooks/use-task-study";
import { useAuth } from "@/hooks/use-auth";
import { useStudySessionContext } from "@/components/research/study-provider";

// [MỚI] Chỉ gọi khi xử lý sự kiện, không gọi trong JSX.
function isStudyExpired(deadlineAt: string): boolean {
    return Date.now() >= new Date(deadlineAt).getTime();
}

// [MỚI] Submit giữ nguyên kiểm tra capability, retry_action và đồng bộ dữ liệu.
interface SubmitArgs {
 mode: AuthMode;
 study: ReturnType<typeof useTaskStudy>;
 auth: ReturnType<typeof useAuth>;
 studySession: ReturnType<typeof useStudySessionContext>;
 values: Values;
 combinedResearchForm: boolean;
 consentConfirmed: boolean;
 startingOnFocus: boolean;
 researchActive: boolean;
 submitBlocked: boolean;
 done: boolean;
 adminLogin: boolean;
 actionLock: RefObject<boolean>;
 checkingPromise: RefObject<Promise<void> | null>;
 firstFocusStartLock: RefObject<boolean>;
 lastErrorId: RefObject<string | null>;
 fieldRefs: RefObject<Partial<Record<keyof Values, HTMLInputElement | null>>>;
 setMessage: Dispatch<SetStateAction<string>>;
 setFields: Dispatch<SetStateAction<Record<string, string>>>;
 setAuthError: Dispatch<SetStateAction<string>>;
 setSubmitting: Dispatch<SetStateAction<boolean>>;
 setDone: Dispatch<SetStateAction<boolean>>;
 focusFirstInvalid: (errors: Record<string,string>) => void;
 synchronize: () => Promise<void>;
}
export function useAuthSubmit(args: SubmitArgs) {
 const { mode, study, auth, studySession, values, combinedResearchForm, consentConfirmed,
 startingOnFocus, researchActive, submitBlocked, done, adminLogin, actionLock,
 checkingPromise, firstFocusStartLock, lastErrorId, fieldRefs, setMessage, setFields,
 setAuthError, setSubmitting, setDone, focusFirstInvalid, synchronize } = args;
    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        // [SỬA] Không gửi Login/Register nghiên cứu nếu chưa có lượt thử hợp lệ.
        if (combinedResearchForm && (
            !consentConfirmed || !studySession?.consented ||
            startingOnFocus || firstFocusStartLock.current ||
            !study.active || study.active.status !== "running" ||
            study.active.uncertain
        )) {
            setMessage("Lượt nghiên cứu chưa sẵn sàng. Hãy xác nhận đồng ý và chọn ô nhập để bắt đầu.");
            return;
        }
        if (
            actionLock.current ||
            checkingPromise.current ||
            submitBlocked ||
            done
        ) {
            return;
        }
        // Kiểm tra hết hạn trước khi gửi, tránh gửi capability đã hết hạn.
        // [SỬA] Kiểm tra hết hạn tại thời điểm submit.
        if (
            researchActive &&
            study.active &&
            isStudyExpired(study.active.deadlineAt)
        ) {
            await synchronize();
            return;
        }
        actionLock.current = true;
        setSubmitting(true);
        setMessage("");
        setFields({});
        setAuthError("");
        const withResearch = researchActive;
        const capability = withResearch ? study.capability : undefined;
        let authSucceeded = false;
        try {
            if (withResearch && !(await study.flush())) {
                setMessage(
                    "Chưa đồng bộ được lượt trải nghiệm. Vui lòng giữ trang và thử lại khi có kết nối.",
                );
                return;
            }
            const parsed = (
                mode === "login" ? loginSchema : registerSchema
            ).safeParse(values);
            if (!parsed.success) {
                const errors: Record<string, string> = {};
                for (const issue of parsed.error.issues) {
                    errors[String(issue.path[0] ?? "form")] ??= issue.message;
                }
                setFields(errors);
                focusFirstInvalid(errors);
                if (withResearch) {
                    for (const key of Object.keys(errors)) {
                        const code = ERROR_CODES[key];
                        if (code) {
                            const eventId = await study.recordWithId(code);
                            if (!eventId) {
                                setMessage(
                                    "Có dữ liệu đang chờ kết nối. Vui lòng giữ trang.",
                                );
                            } else {
                                lastErrorId.current = eventId;
                            }
                        }
                    }
                }
                return;
            }
            if (withResearch && lastErrorId.current) {
                // Gửi trực tiếp và chờ Backend xác nhận trước request auth.
                // Không phụ thuộc callback của hook (có thể dùng state cũ).
                const retryEventId = `EV-${crypto.randomUUID()}`;
                let retryRecorded = false;
                try {
                    if (!capability) throw new Error("Missing research capability");
                    const response = await fetch("/api/research/tasks", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "x-bookease-request": "1",
                        },
                        credentials: "same-origin",
                        cache: "no-store",
                        body: JSON.stringify({
                            action: "event",
                            capability,
                            eventId: retryEventId,
                            type: "retry_action",
                            occurredAt: new Date().toISOString(),
                            code: "AUTH_RETRY",
                            relatedErrorId: lastErrorId.current,
                        }),
                    });
                    const result: { accepted?: boolean } = await response.json();
                    retryRecorded = response.ok && result.accepted === true;
                    if (!retryRecorded) {
                        console.warn("[research] retry_action rejected", response.status, result);
                    }
                } catch (error) {
                    console.error("[research] retry_action failed", error);
                }
                if (!retryRecorded) {
                    setMessage(
                        "Chưa ghi nhận được lần thử lại. Vui lòng kiểm tra kết nối và thử lại.",
                    );
                    return;
                }
            }
            let recorded: boolean | null | undefined;
            // Chỉ bắt lỗi xác thực trong khối này:
            // lỗi dọn dữ liệu sau thành công không bị hiểu nhầm là lỗi đăng ký.
            try {
                recorded =
                    mode === "login"
                        ? await auth.login(parsed.data, capability, adminLogin)
                        : await auth.register(
                            registerSchema.parse(values),
                            capability,
                        );
            } catch (error) {
                const failure = axios.isAxiosError<ApiFailure>(error)
                    ? error.response?.data
                    : undefined;
                const code = failure?.code;
                const networkError =
                    axios.isAxiosError(error) && !error.response;
                setMessage(
                    (code === "INVALID_CREDENTIALS" && mode === "login") ||
                        (code === "EMAIL_TAKEN" && mode === "register")
                        ? ""
                        : failure?.message || "Chưa kết nối được máy chủ. Vui lòng thử lại.",
                );
                const serverFields = failure?.fields ?? {};
                if (Object.keys(serverFields).length > 0) {
                    setFields(serverFields);
                    focusFirstInvalid(serverFields);
                } else if (code === "INVALID_CREDENTIALS" && mode === "login") {
                    setAuthError("Email hoặc mật khẩu chưa chính xác. Hãy kiểm tra lại và thử đăng nhập.");
                    requestAnimationFrame(() => fieldRefs.current.password?.focus());
                } else if (code === "EMAIL_TAKEN" && mode === "register") {
                    const emailError = { email: "Email này đã được sử dụng. Hãy dùng email khác hoặc đăng nhập." };
                    setFields(emailError);
                    focusFirstInvalid(emailError);
                }
                if (withResearch) {
                    if (
                        !failure ||
                        code === "SERVER_ERROR" ||
                        code === "RESEARCH_NOT_ACTIVE"
                    ) {
                        study.markUncertain();
                    }
                    if (
                        code === "EMAIL_TAKEN" ||
                        code === "INVALID_CREDENTIALS"
                    ) {
                        // Backend ghi lỗi xác thực: dùng đúng eventId để liên kết retry.
                        if (failure?.researchRecorded === true && failure.researchErrorId) {
                            lastErrorId.current = failure.researchErrorId;
                        } else if (failure?.researchRecorded === false) {
                            study.markUncertain();
                            lastErrorId.current = await study.recordWithId("SERVER_ERROR");
                        }
                    } else if (code !== "RESEARCH_NOT_ACTIVE") {
                        const researchError: ErrorCode = networkError
                            ? "NETWORK_ERROR"
                            : code === "RATE_LIMITED"
                                ? "RATE_LIMITED"
                                : code === "SERVER_ERROR" || !failure
                                    ? "SERVER_ERROR"
                                    : "REQUEST_REJECTED";
                        lastErrorId.current = await study.recordWithId(researchError);
                    }
                }
                return;
            }
            authSucceeded = true;
            setMessage(
                mode === "login"
                    ? "Đăng nhập thành công!"
                    : "Tạo tài khoản thành công!",
            );
            if (withResearch) {
                try {
                    if (recorded === true) {
                        const completedAttempt = study.active;
                        if (
                            completedAttempt?.capability &&
                            completedAttempt.uiVersion
                        ) {
                            try {
                                savePendingUsabilitySurvey({
                                    capability: completedAttempt.capability,
                                    uiVersion: completedAttempt.uiVersion,
                                });
                            } catch {
                                setMessage(
                                    "Đăng nhập thành công. Không lưu được lời mời khảo sát trên thiết bị này.",
                                );
                            }
                        }
                        const synced = await study.flush();
                        if (synced) {
                            study.complete();
                        } else {
                            setMessage(
                                "Đăng nhập thành công. Dữ liệu nghiên cứu đang chờ đồng bộ; vui lòng giữ trang mở.",
                            );
                        }
                    } else {
                        study.markUncertain();
                    }
                } catch {
                    // Giữ thành công xác thực; dữ liệu nghiên cứu xử lý riêng.
                    setMessage(
                        "Bạn đã xác thực thành công. Một phần dữ liệu trải nghiệm đang chờ đồng bộ.",
                    );
                }
            }
            setDone(true);
        } catch {
            setMessage(
                "Chưa hoàn tất xử lý dữ liệu. Vui lòng giữ trang và thử lại.",
            );
        } finally {
            actionLock.current = false;
            setSubmitting(false);
            if (authSucceeded && !adminLogin) void synchronize();
        }
    }

 return { submit };
}
