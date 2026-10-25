import { ApiError } from "@/lib/auth/http";
import type { TaskRecord } from "@/models/TaskAttempt";

function dateParameter(value: string | null, name: string): Date | undefined {
    if (!value) return undefined;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new ApiError(400, "INVALID_FILTER", `Ngày ${name} không hợp lệ.`);
    }
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
        throw new ApiError(400, "INVALID_FILTER", `Ngày ${name} không hợp lệ.`);
    }
    return date;
}

export function parseResearchFilters(params: URLSearchParams) {
    const studyId =
        params.get("studyId") ||
        process.env.RESEARCH_STUDY_ID ||
        "bookease-auth-main-v2";
    const rawUiVersion = params.get("uiVersion");
    let uiVersion: TaskRecord["uiVersion"] | undefined;
    if (rawUiVersion) {
        if (rawUiVersion !== "V1" && rawUiVersion !== "V2") {
            throw new ApiError(400, "INVALID_FILTER", "Phiên bản lọc không hợp lệ.");
        }
        uiVersion = rawUiVersion;
    }
    const rawOrderGroup = params.get("orderGroup");
    let orderGroup: TaskRecord["orderGroup"] | undefined;
    if (rawOrderGroup) {
        if (rawOrderGroup !== "V1_FIRST" && rawOrderGroup !== "V2_FIRST") {
            throw new ApiError(400, "INVALID_FILTER", "Nhóm thứ tự lọc không hợp lệ.");
        }
        orderGroup = rawOrderGroup;
    }
    const rawTaskSet = params.get("taskSet");
    let taskSet: TaskRecord["taskSet"] | undefined;
    if (rawTaskSet) {
        if (rawTaskSet !== "A" && rawTaskSet !== "B") {
            throw new ApiError(400, "INVALID_FILTER", "Task Set lọc không hợp lệ.");
        }
        taskSet = rawTaskSet;
    }
    const participantId = params.get("participantId")?.trim() || undefined;
    const researchSessionId = params.get("researchSessionId")?.trim() || undefined;
    const taskId = params.get("taskId")?.trim() || undefined;

    //[bổ sung trạng thái]

    const rawStatus = params.get("status")?.trim() ?? "";

    const allowedStatuses = [
        "success",
        "timeout",
        "abandoned",
    ] as const;

    type ResearchStatus = (typeof allowedStatuses)[number];

    if (
        rawStatus &&
        !allowedStatuses.some((status) => status === rawStatus)
    ) {
        throw new ApiError(
            400,
            "INVALID_FILTER",
            "Trạng thái lọc không hợp lệ."
        );
    }

    const status = rawStatus as ResearchStatus | "";

    const from = dateParameter(params.get("from"), "bắt đầu");
    const to = dateParameter(params.get("to"), "kết thúc");

    if (studyId.length > 100) {
        throw new ApiError(400, "INVALID_STUDY", "Mã nghiên cứu không hợp lệ.");
    }
    if (from && to && from > to) {
        throw new ApiError(400, "INVALID_FILTER", "Khoảng ngày không hợp lệ.");
    }

    const startedAt: { $gte?: Date; $lt?: Date } = {};
    if (from) startedAt.$gte = from;
    if (to) {
        const exclusiveEnd = new Date(to);
        exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate() + 1);
        startedAt.$lt = exclusiveEnd;
    }

    const query = {
        studyId,
        ...(uiVersion ? { uiVersion } : {}),
        ...(orderGroup ? { orderGroup } : {}),
        ...(taskSet ? { taskSet } : {}),
        ...(participantId ? { participantId } : {}),
        ...(researchSessionId ? { researchSessionId } : {}),
        ...(taskId ? { taskId } : {}),
        ...(Object.keys(startedAt).length ? { startedAt } : {}),
    };

    return {
        studyId,
        values: {
            uiVersion: uiVersion ?? "",
            orderGroup: orderGroup ?? "",
            taskSet: taskSet ?? "",
            participantId: participantId ?? "",
            researchSessionId: researchSessionId ?? "",
            taskId: taskId ?? "",
            status,
            from: params.get("from") ?? "",
            to: params.get("to") ?? "",
        },
        query,
    };
}
