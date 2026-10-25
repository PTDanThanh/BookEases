
export interface ResearchExportRow {
  _id: { toString(): string } | string;
  researchSessionId?: string | null;
  participantId: string;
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
  } | null;
}

export const HEADERS = [
  "Attempt ID",
  "Research Session ID",
  "Participant ID",
  "Task ID",
  "Task",
  "Study ID",
  "Cohort",
  "UI Version",
  "Order Group",
  "Task Set",
  "Status",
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
];

export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";

  let stringValue = String(value);

  // Chống CSV formula injection
  if (/^[=+\-@\t\r]/.test(stringValue)) {
    stringValue = `'${stringValue}`;
  }

  if (/[",\n\r]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }

  return stringValue;
}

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

    const completionSeconds =
      attempt.status === "success" && start && end
        ? Math.max(
            0,
            (end.getTime() - start.getTime()) / 1000
          )
        : "";

    return [
      typeof attempt._id === "string"
        ? attempt._id
        : attempt._id.toString(),
      attempt.researchSessionId,
      attempt.participantId,
      attempt.taskId,
      attempt.task,
      attempt.studyId,
      attempt.cohort,
      attempt.uiVersion,
      attempt.orderGroup,
      attempt.taskSet,
      attempt.status,
      attempt.eventCount ?? attempt.events?.length ?? 0,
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
    ];
  });
}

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
