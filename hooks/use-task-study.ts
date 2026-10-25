"use client";

import axios from "axios";
import { useCallback, useEffect, useRef, useState } from "react";
import { rawApi } from "@/lib/axios";
import type { ResearchCapability } from "@/types/auth";
import type { ErrorCode, TaskStatus } from "@/lib/research/metrics";
import { isDefinitiveStartRejection } from "@/lib/research/participation-flow";

const enabled = process.env.NEXT_PUBLIC_RESEARCH_ENABLED === "true";

const PARTICIPANT_KEY = "bookease-study-participant-v2";
const SESSION_KEY = "bookease-study-session-v2";

import {
    useStudySessionContext,
} from "@/components/research/study-provider";

// [MỚI] Hàm sinh mã ngắn gọn, thân thiện với báo cáo (chỉ dùng chữ IN HOA và số)
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
function generateShortId(prefix: string, size = 6): string {
    const bytes = crypto.getRandomValues(new Uint8Array(size));
    let id = "";
    for (let i = 0; i < size; i++) {
        id += ALPHABET[bytes[i] % ALPHABET.length];
    }
    return `${prefix}-${id}`;
}

export type BehaviorEventType =
    | "validation_failed"
    | "wrong_action"
    | "navigation_back"
    | "error_detected"
    | "error_recovered"
    | "retry_action"
    | "moderator_help";

export interface StudyAssignment {
    uiVersion: "V1" | "V2" | null;
    orderGroup: "V1_FIRST" | "V2_FIRST" | null;
    taskSet: "A" | "B" | null;
}

interface ResearchMetadata {
    researchSessionId?: string | null;
    uiVersion?: "V1" | "V2" | null;
    orderGroup?: StudyAssignment["orderGroup"];
    taskSet?: StudyAssignment["taskSet"];
    taskId?: string | null;
    assisted?: boolean | null;
}

interface Stored extends ResearchMetadata {
    capability: ResearchCapability;
    deadlineAt: string;
    studyId: string;
    cohort: string;
    queue: {
        eventId: string;
        code: ErrorCode;
    }[];
    status?: TaskStatus;
    usabilitySubmitted?: boolean;
    uncertain?: boolean;
}

type StartResponse = Omit<Stored, "queue" | "uncertain"> & {
    status: TaskStatus;
};

type StatusResponse = ResearchMetadata & {
    status: TaskStatus;
    usabilitySubmitted: boolean;
};

interface CheckResult {
    status: TaskStatus;
    synced: boolean;
}

function getResearchSessionId() {
    const existing = sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;

    const id = generateShortId("S"); // Ví dụ: S-3X7A9B
    sessionStorage.setItem(SESSION_KEY, id);
    return id;
}

function getErrorMessage(error: unknown, fallback: string) {
    if (axios.isAxiosError<{ message?: string }>(error)) {
        return error.response?.data?.message || fallback;
    }

    return fallback;
}

function mergeMetadata(
    stored: Stored,
    data: ResearchMetadata,
): ResearchMetadata {
    return {
        researchSessionId:
            data.researchSessionId === undefined
                ? stored.researchSessionId ?? null
                : data.researchSessionId,
        uiVersion:
            data.uiVersion === undefined
                ? stored.uiVersion ?? null
                : data.uiVersion,
        orderGroup:
            data.orderGroup === undefined
                ? stored.orderGroup ?? null
                : data.orderGroup,
        taskSet:
            data.taskSet === undefined
                ? stored.taskSet ?? null
                : data.taskSet,
        taskId:
            data.taskId === undefined
                ? stored.taskId ?? null
                : data.taskId,
        assisted:
            data.assisted === undefined
                ? stored.assisted ?? null
                : data.assisted,
    };
}

export function useTaskStudy(
    task: "login" | "register",
    assignment: StudyAssignment = {
        uiVersion: null,
        orderGroup: null,
        taskSet: null,
    },
) {
    const [active, setActive] = useState<Stored | null>(null);
    const [notice, setNotice] = useState("");
    const [busy, setBusy] = useState(false);
    const [participant, setParticipant] = useState("");
    const [ready, setReady] = useState(!enabled);
    const [pendingStart, setPendingStart] = useState(false);

    const studySession = useStudySessionContext();

    const currentAssignment: StudyAssignment = studySession
        ? {
            uiVersion: studySession.uiVersion,
            orderGroup: studySession.orderGroup,
            taskSet: studySession.taskSet,
        }
        : assignment;

    // Giữ API cũ để tránh lỗi TypeScript ở những component
    // chưa được chuyển đổi. Không cho client đổi phân công.
    const setCurrentAssignment = (
        _value: StudyAssignment
    ) => {
        console.warn(
            "[research] Assignment is controlled by the study session."
        );
    };

    const current = useRef<Stored | null>(null);
    const flushing = useRef<Promise<boolean> | null>(null);
    const operation = useRef(false);
    const storageFault = useRef(false);

    const storageKey = studySession
        ? `bookease-study-v2-${studySession.linkId}-${task}`
        : `bookease-study-v2-${task}`;

    const save = useCallback(
        (value: Stored) => {
            try {
                sessionStorage.setItem(storageKey, JSON.stringify(value));
            } catch (error) {
                storageFault.current = true;
                throw error;
            }

            current.current = value;
            setActive(value);
        },
        [storageKey],
    );

    const clearLocalAttempt = useCallback(() => {
        try {
            sessionStorage.removeItem(storageKey);
        } catch {
            storageFault.current = true;
            setNotice(
                "Không xóa được dữ liệu cục bộ. Giữ tab và báo người nghiên cứu.",
            );
            return false;
        }

        current.current = null;
        setActive(null);
        return true;
    }, [storageKey]);

    const recordBehavior = useCallback(
        async (
            type: BehaviorEventType,
            options?: {
                code?: string;
                relatedErrorId?: string;
                field?: "fullName" | "email" | "password" | "confirmPassword" | null;
            }
        ) => {
            if (!enabled || !current.current || storageFault.current) return false;

            const capability = current.current.capability;
            if (!capability) return false;

            try {
                const { data } = await rawApi.post<{ accepted: boolean }>(
                    "/research/tasks",
                    {
                        action: "event",
                        capability,
                        eventId: generateShortId("EV", 8), // Dùng mã ngắn thay cho randomUUID
                        type,
                        occurredAt: new Date().toISOString(),
                        code: options?.code ?? null,
                        relatedErrorId: options?.relatedErrorId ?? null,
                        field: options?.field ?? null,
                    }
                );

                return data.accepted;
            } catch (error) {
                console.error(`Failed to record behavior event: ${type}`, error);
                return false;
            }
        },
        []
    );

    useEffect(() => {
        if (!enabled) return;

        let cancelled = false;

        queueMicrotask(() => {
            if (cancelled) return;

            try {
                setParticipant(sessionStorage.getItem(PARTICIPANT_KEY) || "");
                setPendingStart(
                    Boolean(sessionStorage.getItem(`${storageKey}-start`)),
                );

                const raw = sessionStorage.getItem(storageKey);

                if (raw) {
                    const value = JSON.parse(raw) as Stored;

                    if (
                        !value ||
                        !value.capability?.attemptId ||
                        !value.capability?.token ||
                        !Array.isArray(value.queue) ||
                        value.queue.some(
                            (event) =>
                                !event ||
                                typeof event.eventId !== "string" ||
                                typeof event.code !== "string",
                        )
                    ) {
                        throw new Error("Invalid stored attempt");
                    }

                    current.current = { ...value, uncertain: true };
                    setActive(current.current);
                    setNotice(
                        "Đã khôi phục tác vụ. Bấm Kiểm tra/đồng bộ trước khi tiếp tục.",
                    );
                } else {
                    current.current = null;
                    setActive(null);
                }
            } catch {
                storageFault.current = true;
                setNotice(
                    "Không đọc được dữ liệu lưu tạm. Báo người nghiên cứu, không bắt đầu mẫu mới.",
                );
            }

            setReady(true);
        });

        return () => {
            cancelled = true;
        };
    }, [storageKey]);

    // [SỬA] Cho phép truyền kết quả consent đã được server xác nhận.
    async function start(
        options?: { consentConfirmed?: boolean }
    ): Promise<ResearchCapability | null> {
        if (
            !enabled ||
            !ready ||
            operation.current ||
            current.current ||
            storageFault.current
        ) {
            return null;
        }
        // [SỬA] Không cho phép bắt đầu khi chưa xác nhận consent.
        // consentConfirmed chỉ được truyền sau khi API consent thành công.
        if (
            studySession &&
            (
                (!studySession.consented && !options?.consentConfirmed) ||
                studySession.finished ||
                !currentAssignment.uiVersion ||
                !currentAssignment.orderGroup ||
                !currentAssignment.taskSet
            )
        ) {
            setNotice(
                "Phiên nghiên cứu chưa hợp lệ hoặc chưa được xác nhận đồng ý."
            );
            return null;
        }

        operation.current = true;
        setBusy(true);

        const key = `${storageKey}-start`;

        try {
            let request: string | null;
            let id: string;

            try {
                const storedId = sessionStorage.getItem(PARTICIPANT_KEY);
                id = storedId || generateShortId("P"); // Ví dụ: P-8F9K2M

                if (!storedId) {
                    sessionStorage.setItem(PARTICIPANT_KEY, id);
                }

                request = sessionStorage.getItem(key);

                if (!request) {
                    const researchSessionId = getResearchSessionId();

                    const token = Array.from(
                        crypto.getRandomValues(new Uint8Array(32)),
                        (value) => value.toString(16).padStart(2, "0"),
                    ).join("");

                    request = JSON.stringify({
                        action: "start",
                        task,
                        participantId: id,
                        consent: true,
                        startRequestId: generateShortId("REQ", 8), // Ví dụ: REQ-9B4L2W
                        token,
                        researchSessionId,
                        uiVersion: currentAssignment.uiVersion,
                        orderGroup: currentAssignment.orderGroup,
                        taskSet: currentAssignment.taskSet,
                    });

                    sessionStorage.setItem(key, request);
                }
            } catch {
                storageFault.current = true;
                throw new Error("Không lưu được yêu cầu bắt đầu.");
            }

            setParticipant(id);
            setPendingStart(true);

            let payload: unknown;

            try {
                payload = JSON.parse(request);
            } catch {
                storageFault.current = true;
                throw new Error("Yêu cầu bắt đầu lưu tạm không hợp lệ.");
            }

            const { data } = await rawApi.post<StartResponse>(
                "/research/tasks",
                payload,
            );

            save({
                ...data,
                queue: [],
                uncertain: data.status !== "running",
            });

            try {
                sessionStorage.removeItem(key);
            } catch {
                storageFault.current = true;
                throw new Error("Không xóa được yêu cầu bắt đầu đã xác nhận.");
            }

            setPendingStart(false);

            // setNotice(
            //     `Đợt ${data.studyId}. Mã lượt thử ${data.capability.attemptId}. ` +
            //     (data.status !== "running"
            //         ? "Tác vụ đã kết thúc; hãy kiểm tra trạng thái."
            //         : task === "login"
            //             ? "Yêu cầu: đăng nhập tài khoản được cung cấp."
            //             : "Yêu cầu: tạo tài khoản đọc sách."),
            // );
            // [MỚI] Không cho phép tiếp tục nếu nhiệm vụ đã kết thúc
            // if (data.status !== "running") {
            //     return null;
            // }

            // [MỚI] Trả capability vừa được server cấp
            return data.capability;
        } catch (error) {
            const code = axios.isAxiosError<{ code?: string }>(error)
                ? error.response?.data?.code
                : undefined;

            if (isDefinitiveStartRejection(code)) {
                try {
                    sessionStorage.removeItem(key);
                    setPendingStart(false);
                } catch {
                    storageFault.current = true;
                }
            }

            setNotice(
                storageFault.current
                    ? "Storage gặp lỗi. Dừng thử nghiệm, giữ tab và báo người nghiên cứu."
                    : getErrorMessage(
                        error,
                        "Chưa xác nhận được bắt đầu. Bấm lại để khôi phục cùng tác vụ, không tạo mẫu mới.",
                    ),
            );

        } finally {
            operation.current = false;
            setBusy(false);
        }
        // [SỬA] Không gửi yêu cầu đăng ký khi start thất bại
        return null;
    }

    const flush = useCallback(async (): Promise<boolean> => {
        if (storageFault.current) {
            setNotice(
                "Storage gặp lỗi: dừng nghiên cứu và ghi mẫu thiếu dữ liệu vào phiếu.",
            );
            return false;
        }

        if (flushing.current) return flushing.current;

        flushing.current = (async () => {
            try {
                while (current.current?.queue.length) {
                    const stored = current.current;
                    const event = stored.queue[0];

                    const { data } = await rawApi.post<{ accepted: boolean }>(
                        "/research/tasks",
                        {
                            action: "error",
                            capability: stored.capability,
                            ...event,
                        },
                    );

                    if (!data.accepted) {
                        setNotice(
                            "Sự kiện chưa được nhận: có thể hết hạn, đã kết thúc hoặc đủ 200 lỗi. Giữ dữ liệu để đối chiếu.",
                        );
                        return false;
                    }

                    const latest = current.current;

                    if (
                        latest &&
                        latest.capability.attemptId === stored.capability.attemptId
                    ) {
                        save({
                            ...latest,
                            queue: latest.queue.filter(
                                (item) => item.eventId !== event.eventId,
                            ),
                        });
                    }
                }

                return true;
            } catch {
                setNotice(
                    "Chưa đồng bộ được lỗi. Dữ liệu còn trong tab này; giữ tab và thử lại.",
                );
                return false;
            }
        })().finally(() => {
            flushing.current = null;
        });

        return flushing.current;
    }, [save]);

    async function recordWithId(code: ErrorCode): Promise<string | null> {
        if (!enabled || !current.current) return null;
        if (storageFault.current) return null;

        const eventId = generateShortId("EV", 8); // Dùng mã ngắn thay cho randomUUID
        try {
            save({
                ...current.current,
                queue: [
                    ...current.current.queue,
                    { eventId, code },
                ],
            });

            return (await flush()) ? eventId : null;
        } catch {
            setNotice(
                "Không lưu được sự kiện. Dừng thử nghiệm và đánh dấu mẫu thiếu dữ liệu.",
            );
            return null;
        }
    }

    async function record(code: ErrorCode) {
        if (!enabled || !current.current) return true;
        return Boolean(await recordWithId(code));
    }

    async function submitUsability(answers: number[]): Promise<boolean> {
        const stored = current.current;
        if (!enabled || !stored || stored.usabilitySubmitted) return false;

        const { data } = await rawApi.post<{ accepted: boolean }>(
            "/research/usability",
            { capability: stored.capability, answers },
        );
        if (!data.accepted) return false;

        save({ ...stored, usabilitySubmitted: true });
        return true;
    }

    function markUncertain() {
        const stored = current.current;

        if (stored) {
            try {
                save({ ...stored, uncertain: true });
            } catch {
                current.current = { ...stored, uncertain: true };
                setActive(current.current);
            }
        }

        setNotice(
            "Chưa rõ kết quả request. Bấm Kiểm tra/đồng bộ; không gửi xác thực lại ngay.",
        );
    }

    async function reconcile(): Promise<CheckResult | null> {
        const stored = current.current;
        if (!stored) return null;

        try {
            const { data } = await rawApi.post<StatusResponse>(
                "/research/tasks",
                {
                    action: "status",
                    capability: stored.capability,
                },
            );

            const synced = await flush();
            const latest = current.current;

            if (
                latest &&
                latest.capability.attemptId === stored.capability.attemptId &&
                !storageFault.current
            ) {
                save({
                    ...latest,
                    ...mergeMetadata(latest, data),
                    status: data.status,
                    usabilitySubmitted: data.usabilitySubmitted,
                    uncertain: data.status !== "running" || !synced,
                });
            }

            setNotice(
                `Trạng thái server: ${data.status}. ` +
                (synced
                    ? "Đã đồng bộ các lỗi đang chờ."
                    : "Còn lỗi chưa đồng bộ; cần đối chiếu.") +
                (data.status === "success"
                    ? " Tác vụ đã thành công; không thực hiện lại để thay kết quả."
                    : ""),
            );

            return { status: data.status, synced };
        } catch {
            setNotice(
                "Chưa kiểm tra được trạng thái. Giữ tab và thử lại; báo người nghiên cứu.",
            );
            return null;
        }
    }

    async function check(): Promise<CheckResult | null> {
        if (!current.current || operation.current) return null;

        operation.current = true;
        setBusy(true);

        try {
            const result = await reconcile();
            return result;
        } finally {
            operation.current = false;
            setBusy(false);
        }
    }

    function complete() {
        if (
            storageFault.current ||
            operation.current ||
            flushing.current ||
            current.current?.queue.length
        ) {
            return;
        }

        clearLocalAttempt();
    }

    async function abandon() {
        if (
            !current.current ||
            operation.current ||
            storageFault.current
        ) {
            return;
        }

        operation.current = true;
        setBusy(true);

        try {
            if (!(await flush())) return;

            const stored = current.current;
            if (!stored) return;

            const { data } = await rawApi.post<{ accepted: boolean }>(
                "/research/tasks",
                {
                    action: "abandon",
                    capability: stored.capability,
                },
            );

            if (!data.accepted) {
                await reconcile();
                return;
            }

            save({ ...stored, status: "abandoned", uncertain: true });
            setNotice(
                "Đã ghi nhận dừng. Ghi mã lượt thử vào phiếu trước khi đóng dữ liệu cục bộ.",
            );
        } catch (error) {
            markUncertain();
            setNotice(
                getErrorMessage(
                    error,
                    "Chưa xác nhận được bỏ cuộc. Giữ dữ liệu và bấm Kiểm tra/đồng bộ.",
                ),
            );
        } finally {
            operation.current = false;
            setBusy(false);
        }
    }

    async function closeReviewed() {
        if (!current.current || operation.current) return;

        operation.current = true;
        setBusy(true);

        try {
            const result = await reconcile();

            if (
                !result ||
                result.status === "running" ||
                !result.synced ||
                storageFault.current ||
                current.current?.queue.length
            ) {
                return;
            }

            const attemptId = current.current?.capability.attemptId;

            try {
                sessionStorage.removeItem(`${storageKey}-start`);
            } catch {
                storageFault.current = true;
                setNotice("Không đóng được dữ liệu cục bộ. Báo người nghiên cứu.");
                return;
            }

            setPendingStart(false);

            if (clearLocalAttempt()) {
                setNotice(
                    `Đã đóng dữ liệu cục bộ của lượt ${attemptId ?? ""}. ` +
                    "Quyết định tính mẫu do người nghiên cứu thực hiện riêng.",
                );
            }
        } finally {
            operation.current = false;
            setBusy(false);
        }
    }

    function newParticipant() {
        if (!enabled || !ready || operation.current || flushing.current) {
            return;
        }

        if (storageFault.current) {
            setNotice("Storage gặp lỗi. Báo người nghiên cứu trước khi đổi người.");
            return;
        }

        try {
            const keys = [
                "bookease-study-v2-login",
                "bookease-study-v2-register",
                "bookease-study-v2-start",
                "bookease-study-v2-register-start",
            ];

            if (
                current.current ||
                keys.some((key) => sessionStorage.getItem(key) !== null)
            ) {
                setNotice(
                    "Cần đối chiếu và đóng mọi tác vụ trước khi đổi người tham gia.",
                );
                return;
            }

            const id = generateShortId("P"); // Ví dụ: P-8F9K2M

            sessionStorage.setItem(PARTICIPANT_KEY, id);
            sessionStorage.removeItem(SESSION_KEY);

            setParticipant(id);
            setNotice(
                "Đã đổi người tham gia. Lượt thử mới sẽ dùng phiên nghiên cứu mới; kiểm tra lại phân công nhóm và Task Set.",
            );
        } catch {
            storageFault.current = true;
            setNotice(
                "Không lưu được mã người tham gia. Dừng thử nghiệm và kiểm tra storage.",
            );
        }
    }

    useEffect(() => {
        if (!enabled) return;

        const online = () => {
            if (current.current?.queue.length) void flush();
        };

        window.addEventListener("online", online);

        const timer = window.setInterval(() => {
            if (current.current?.queue.length) void flush();
        }, 10000);

        return () => {
            window.removeEventListener("online", online);
            window.clearInterval(timer);
        };
    }, [flush]);

    return {
        ready,
        enabled,
        active,
        notice,
        busy,
        participant,
        pendingStart,
        assignment: currentAssignment,
        setAssignment: setCurrentAssignment,
        start,
        record,
        recordWithId,
        recordBehavior,
        submitUsability,
        flush,
        complete,
        abandon,
        check,
        closeReviewed,
        newParticipant,
        markUncertain,
        capability: active?.capability,
    };
}