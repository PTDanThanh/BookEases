
export interface ResearchExportRow {
  _id: { toString(): string } | string;
  researchSessionId?: string | null;
  participantId: string;
  userId?: string | null;
  participantName?: string | null;
  taskId?: string | null;
  task: string;
  studyId: string;
  cohort: string;
  uiVersion?: string | null;
  orderGroup?: string | null;
  taskSet?: string | null;
  status: string;
  eventCount?: number;
  errorCount?: number;
  assisted?: boolean | null;
  consentedAt?: Date | null;
  startedAt?: Date | null;
  endedAt?: Date | null;
  events?: unknown[];
  errorEvents?: unknown[];

  usabilityResponse?: {
    scale: string;
    answers: number[];
    score: number;
    submittedAt: Date;
    trigger?: "reading" | "favorites" | "active_2m";

    // [GIỮ] Nhóm tuổi, không dùng để tính SUS.
    ageGroup?: string | null;
  } | null;
}

// [GIỮ] Toàn bộ 26 cột hiện tại.
// [THÊM] 7 cột thống kê sự kiện ở cuối.
export const HEADERS = [
  "Attempt ID",
  "Research Session ID",
  "Participant ID",
  "Participant Name",
  "Task ID",
  "Task",
  "Study ID",
  "Cohort",
  "UI Version",
  "Order Group",
  "Task Set",
  "Status",
  "Consented At",
  "Event Count",
  "Error Count",
  "Assisted",
  "Started At",
  "Ended At",
  "Completion Time Seconds",
  "Usability Scale",
  "Usability Answers",
  "Usability Score",
  "Usability Submitted At",
  "Usability Trigger",
  "Error Events JSON",
  "Events JSON",
  "Age Group",

  // [THÊM] Các chỉ số phục vụ nghiên cứu HCI.
  "Hint Trigger Count",
  "Hint Shown Count",
  "Hint Used Count",
  "Wrong Action Count",
  "Validation Failed Count",
  "Error Recovered Count",
  "Retry Action Count",
];

// [GIỮ] Chuyển nhóm tuổi thành nội dung dễ đọc.
function formatAgeGroup(
  value: string | null | undefined
): string {
  switch (value) {
    case "under18":
      return "Dưới 18 tuổi";
    case "18-24":
      return "18–24 tuổi";
    case "25-34":
      return "25–34 tuổi";
    case "35-44":
      return "35–44 tuổi";
    case "45+":
      return "Từ 45 tuổi trở lên";
    default:
      return "Chưa có dữ liệu";
  }
}

// [THÊM] Lấy loại sự kiện từ JSON.
// Hỗ trợ cả "type" và "eventType".
function getEventType(event: unknown): string | null {
  if (
    event === null ||
    typeof event !== "object" ||
    Array.isArray(event)
  ) {
    return null;
  }

  const record = event as Record<string, unknown>;

  if (typeof record.type === "string") {
    return record.type;
  }

  if (typeof record.eventType === "string") {
    return record.eventType;
  }

  return null;
}

// [THÊM] Đếm số sự kiện theo loại.
// Trả về chuỗi rỗng nếu không có bản ghi phù hợp.
//
// Lưu ý:
// - Trống không có nghĩa là 0.
// - Hàm chỉ đếm các sự kiện được lưu.
// - Không tự suy diễn sự kiện từ errorCount.
function countResearchEvents(
  events: unknown[] | undefined,
  eventType: string
): number | "" {
  if (!Array.isArray(events)) {
    return "";
  }

  const count = events.filter(
    (event) => getEventType(event) === eventType
  ).length;

  return count > 0 ? count : "";
}

// [THÊM] Tạo thống kê từ Events JSON.
//
// Không cộng Events JSON và Error Events JSON
// vì cùng một sự kiện có thể xuất hiện ở cả hai.
function buildEventMetrics(
  attempt: ResearchExportRow
) {
  const events = attempt.events;

  return {
    hintTriggerCount: countResearchEvents(
      events,
      "hint_trigger"
    ),

    hintShownCount: countResearchEvents(
      events,
      "hint_shown"
    ),

    hintUsedCount: countResearchEvents(
      events,
      "hint_used"
    ),

    wrongActionCount: countResearchEvents(
      events,
      "wrong_action"
    ),

    validationFailedCount: countResearchEvents(
      events,
      "validation_failed"
    ),

    errorRecoveredCount: countResearchEvents(
      events,
      "error_recovered"
    ),

    retryActionCount: countResearchEvents(
      events,
      "retry_action"
    ),
  };
}

// [GIỮ] Chống CSV Formula Injection.
export function sanitizeCsvCell(
  value: unknown
): string {
  if (value === null || value === undefined) {
    return "";
  }

  let stringValue = String(value);

  if (/^[=+\-@\t\r]/.test(stringValue)) {
    stringValue = `'${stringValue}`;
  }

  if (/[",\n\r]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }

  return stringValue;
}

// [SỬA] Bổ sung các chỉ số sự kiện vào cuối mỗi dòng.
export function buildResearchRows(
  attempts: ResearchExportRow[]
): unknown[][] {
  return attempts.map((attempt) => {
    const start = attempt.startedAt
      ? new Date(attempt.startedAt)
      : null;

    const end = attempt.endedAt
      ? new Date(attempt.endedAt)
      : null;

    // [GIỮ] Chỉ tính thời gian hoàn thành thành công.
    const completionSeconds =
      attempt.status === "success" && start && end
        ? Math.max(
            0,
            (end.getTime() - start.getTime()) / 1000
          )
        : "";

    // [THÊM] Thống kê sự kiện của tác vụ.
    const metrics = buildEventMetrics(attempt);

    return [
      typeof attempt._id === "string"
        ? attempt._id
        : attempt._id.toString(),

      attempt.researchSessionId,
      attempt.participantId,
      attempt.participantName,
      attempt.taskId,
      attempt.task,
      attempt.studyId,
      attempt.cohort,
      attempt.uiVersion,
      attempt.orderGroup,
      attempt.taskSet,
      attempt.status,
      attempt.consentedAt
        ? new Date(attempt.consentedAt).toISOString()
        : "",

      attempt.eventCount ??
        attempt.events?.length ??
        0,

      attempt.errorCount ??
        attempt.errorEvents?.length ??
        0,

      attempt.assisted == null
        ? ""
        : attempt.assisted
          ? "Yes"
          : "No",

      start?.toISOString(),
      end?.toISOString(),
      completionSeconds,

      attempt.usabilityResponse?.scale,

      attempt.usabilityResponse
        ? JSON.stringify(
            attempt.usabilityResponse.answers
          )
        : "",

      attempt.usabilityResponse?.score,

      attempt.usabilityResponse?.submittedAt
        ? new Date(
            attempt.usabilityResponse.submittedAt
          ).toISOString()
        : undefined,

      attempt.usabilityResponse?.trigger,

      JSON.stringify(attempt.errorEvents ?? []),
      JSON.stringify(attempt.events ?? []),

      // [GIỮ] Nhóm tuổi.
      formatAgeGroup(
        attempt.usabilityResponse?.ageGroup
      ),

      // [THÊM] 7 chỉ số mới.
      metrics.hintTriggerCount,
      metrics.hintShownCount,
      metrics.hintUsedCount,
      metrics.wrongActionCount,
      metrics.validationFailedCount,
      metrics.errorRecoveredCount,
      metrics.retryActionCount,
    ];
  });
}

// [GIỮ] CSV sử dụng chung dữ liệu với Excel.
export function buildResearchCsv(
  attempts: ResearchExportRow[]
): string {
  const csvRows = [
    HEADERS.map(sanitizeCsvCell).join(","),
  ];

  for (const row of buildResearchRows(attempts)) {
    csvRows.push(
      row.map(sanitizeCsvCell).join(",")
    );
  }

  return csvRows.join("\r\n");
}
