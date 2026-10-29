import type { ResearchCapability } from "@/types/auth";

const STORAGE_KEY = "bookease-usability-pending-v1";
const CHANGE_EVENT = "bookease-usability-pending-change";
const DEEP_ACTION_EVENT = "bookease-research-deep-action";

export interface PendingUsabilitySurvey {
    capability: ResearchCapability;
    uiVersion: "V1" | "V2";
    answers?: number[];
    trigger?: "reading" | "favorites" | "active_2m";
}

function notifyChange() {
    if (typeof window !== "undefined") {
        window.dispatchEvent(new Event(CHANGE_EVENT));
    }
}

export function readPendingUsabilitySurvey(): PendingUsabilitySurvey | null {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const value: unknown = JSON.parse(raw);
    if (
        !value ||
        typeof value !== "object" ||
        !("capability" in value) ||
        !("uiVersion" in value)
    ) {
        throw new Error("Pending usability survey is invalid.");
    }

    const pending = value as PendingUsabilitySurvey;
    if (
        !pending.capability ||
        !/^[a-f0-9]{24}$/i.test(pending.capability.attemptId) ||
        typeof pending.capability.token !== "string" ||
        (pending.uiVersion !== "V1" && pending.uiVersion !== "V2") ||
        // [SỬA] Cho phép lưu tạm khảo sát chưa hoàn thành.
        // Chỉ giới hạn tối đa 10 câu SUS.
        // API vẫn yêu cầu đúng 10 câu khi gửi chính thức.
        (pending.answers !== undefined &&
            (!Array.isArray(pending.answers) ||
                pending.answers.length > 10 ||
                pending.answers.some(
                    (answer) =>
                        answer !== 0 &&
                        (!Number.isInteger(answer) ||
                            answer < 1 ||
                            answer > 5),
                ))) ||
        (pending.trigger !== undefined &&
            !["reading", "favorites", "active_2m"].includes(pending.trigger))
    ) {
        throw new Error("Pending usability survey is invalid.");
    }

    return pending;
}

export function savePendingUsabilitySurvey(
    pending: PendingUsabilitySurvey,
) {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pending));
    notifyChange();
}

export function clearPendingUsabilitySurvey() {
    sessionStorage.removeItem(STORAGE_KEY);
    notifyChange();
}

export function usabilitySurveyChangeEventName() {
    return CHANGE_EVENT;
}

export function notifyResearchDeepAction(
    trigger: "reading" | "favorites",
) {
    window.dispatchEvent(
        new CustomEvent(DEEP_ACTION_EVENT, { detail: trigger }),
    );
}

export function researchDeepActionEventName() {
    return DEEP_ACTION_EVENT;
}
