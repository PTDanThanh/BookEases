import { Schema, model, models, type Model } from "mongoose";
import type { MetricAttempt } from "@/lib/research/metrics";
export const RESEARCH_EVENT_TYPES = [
    "task_started",
    "task_completed",
    "task_abandoned",
    "task_timed_out",
    "validation_failed",
    "wrong_action",
    "navigation_back",
    "error_detected",
    "error_recovered",
    "retry_action",
    "moderator_help",
    "usability_response",
    // [THÊM] Sự kiện hỗ trợ chủ động.
    "hint_trigger",
    "hint_shown",
    "hint_used",
] as const;

export type ResearchEventType =
    (typeof RESEARCH_EVENT_TYPES)[number];

export interface ResearchEvent {
    eventId: string;
    type: ResearchEventType;

    // Thời điểm server nhận/ghi sự kiện.
    at: Date;

    // Thời điểm xảy ra ở client, nếu có.
    occurredAt?: Date | null;

    source: "client" | "server" | "moderator";
    code?: string | null;

    // ID của sự kiện error_detected liên quan.
    relatedErrorId?: string | null;

    // Chỉ lưu tên trường, không lưu giá trị người dùng nhập.
    field?: "fullName" | "email" | "password" | "confirmPassword" | null;
    // [THÊM] Thông tin gợi ý hỗ trợ.
    hintId?: string | null;
    hintTrigger?: string | null;
}
export interface TaskRecord extends MetricAttempt {
    studyId: string;
    userId?: string | null;
    cohort: "pilot" | "main";
    protocolVersion: string;
    startRequestId: string;
    review: {
        decision: "pending" | "include" | "exclude";
        reason: string;
        reviewer: string;
        at: Date | null;
    };
    reviewHistory: { decision: string; reason: string; reviewer: string; at: Date }[];
    participantId: string;
    //[thêm]
    researchSessionId?: string | null;
    uiVersion?: "V1" | "V2" | null;
    orderGroup?: "V1_FIRST" | "V2_FIRST" | null;
    taskSet?: "A" | "B" | null;
    taskId?: string | null;
    events: ResearchEvent[];
    assisted?: boolean | null;
    errorCount: number;
    usabilityResponse?: {
        scale: "SUS";
        answers: number[];
        score: number;
        submittedAt: Date;
        trigger?: "reading" | "favorites" | "active_2m";
        // [MỚI] Nhóm tuổi, không tham gia tính điểm SUS.
        ageGroup?: "under18" | "18-24" | "25-34" | "35-44" | "45+" | null;
    } | null;
    tokenHash: string;
    taxonomyVersion: string;
    startMode: string;
    consentVersion: string;
    consentedAt: Date;
    eventCount: number;
    expiresAt: Date;
    errorEvents: {
        eventId: string;
        code: string;
        at: Date;
        source: "client" | "server";
    }[];
}
// [SỬA] errorSchema chỉ lưu thông tin sự kiện lỗi.
// userId phải thuộc TaskAttempt, không thuộc từng lỗi.
const errorSchema = new Schema(
    {
        eventId: { type: String, required: true },
        code: { type: String, required: true },
        at: { type: Date, required: true },
        source: {
            type: String,
            enum: ["client", "server"],
            required: true,
        },
    },
    { _id: false },
);

//[thêm]
const researchEventSchema = new Schema<ResearchEvent>(
    {
        eventId: {
            type: String,
            required: true,
        },
        type: {
            type: String,
            enum: [...RESEARCH_EVENT_TYPES],
            required: true,
        },
        at: {
            type: Date,
            required: true,
        },
        occurredAt: {
            type: Date,
            default: null,
        },
        source: {
            type: String,
            enum: ["client", "server", "moderator"],
            required: true,
        },
        code: {
            type: String,
            maxlength: 100,
            default: null,
        },
        relatedErrorId: {
            type: String,
            default: null,
        },
        field: {
            type: String,
            enum: [
                "fullName",
                "email",
                "password",
                "confirmPassword",

            ],
            default: null,
        },
        // [THÊM] Mã định danh của gợi ý
        hintId: {
            type: String,
            trim: true,
            maxlength: 100,
            default: null,
        },

        // [THÊM] Điều kiện kích hoạt gợi ý
        hintTrigger: {
            type: String,
            trim: true,
            maxlength: 100,
            default: null,
        },
    },
    { _id: false },
);

const usabilityResponseSchema = new Schema(
    {
        scale: {
            type: String,
            enum: ["SUS"],
            required: true,
        },

        // [GIỮ] Đúng 10 câu SUS, mỗi câu từ 1 đến 5.
        answers: {
            type: [
                {
                    type: Number,
                    min: 1,
                    max: 5,
                },
            ],
            required: true,
            validate: {
                validator: (answers: number[]) =>
                    answers.length === 10,
                message:
                    "SUS responses must contain exactly 10 answers.",
            },
        },

        // [GIỮ] Điểm SUS từ 0 đến 100.
        score: {
            type: Number,
            min: 0,
            max: 100,
            required: true,
        },

        submittedAt: {
            type: Date,
            required: true,
        },

        trigger: {
            type: String,
            enum: [
                "reading",
                "favorites",
                "active_2m",
            ],
            required: true,
        },

        // [MỚI] Lưu câu trả lời độ tuổi.
        // Không sử dụng trường này trong công thức SUS.
        ageGroup: {
            type: String,
            enum: [
                "under18",
                "18-24",
                "25-34",
                "35-44",
                "45+",
            ],
            default: null,
        },
    },
    {
        _id: false,
    },
);

const schema = new Schema<TaskRecord>({
    studyId: { type: String, required: true, index: true },
    // [MỚI] Lưu ID tài khoản liên kết với lượt nghiên cứu
    userId: {
        type: String,
        default: null,
        index: true,
    },

    researchSessionId: {
        type: String,
        trim: true,
        default: null,
    },
    cohort: { type: String, enum: ["pilot", "main"], required: true },
    protocolVersion: { type: String, required: true },
    startRequestId: { type: String, required: true },
    review: {
        decision: {
            type: String,
            enum: ["pending", "include", "exclude"],
            default: "include",
        },
        reason: {
            type: String,
            default: "Tự động đưa vào phân tích",
        },
        reviewer: {
            type: String,
            default: "system",
        },
        at: {
            type: Date,
            default: Date.now,
        },
    },
    reviewHistory: { type: [{ decision: String, reason: String, reviewer: String, at: Date, _id: false }], default: [] },
    participantId: { type: String, required: true },
    //[thêm]

    uiVersion: {
        type: String,
        enum: ["V1", "V2"],
        default: null,
    },
    orderGroup: {
        type: String,
        enum: ["V1_FIRST", "V2_FIRST"],
        default: null,
    },
    taskSet: {
        type: String,
        enum: ["A", "B"],
        default: null,
    },
    taskId: {
        type: String,
        trim: true,
        default: null,
    },
    assisted: {
        type: Boolean,
        default: null,
    },
    errorCount: { type: Number, min: 0, default: 0 },
    usabilityResponse: {
        type: usabilityResponseSchema,
        default: null,
    },
    tokenHash: { type: String, required: true, select: false },
    task: { type: String, enum: ["login", "register", "preferences", "search_filter_save", "reading_goal"], required: true },
    status: {
        type: String,
        enum: ["running", "success", "abandoned", "timeout"],
        default: "running",
    },
    taxonomyVersion: { type: String, required: true },
    startMode: { type: String, required: true },
    consentVersion: { type: String, required: true },
    consentedAt: { type: Date, required: true },
    startedAt: { type: Date, required: true },
    deadlineAt: { type: Date, required: true },
    endedAt: { type: Date, default: null },
    events: {
        type: [researchEventSchema],
        default: [],
    },
    // Giữ nguyên để thống kê cũ tiếp tục hoạt động.

    errorEvents: { type: [errorSchema], default: [] },
    eventCount: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
});
schema.index({ startRequestId: 1, startedAt: -1, }, { unique: true, sparse: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export default (models.TaskAttempt as Model<TaskRecord>) ||
    model<TaskRecord>("TaskAttempt", schema);
