
import {
  summarize,
  type MetricAttempt,
} from "./metrics";

export type ReviewableAttempt = MetricAttempt & {
  cohort?: string;
  protocolVersion?: string;
  eventCount?: number;
  errorCount?: number;
  review?: {
    decision?: string;
  };
};

export function analysisReport(
  attempts: ReviewableAttempt[],
  now = new Date()
) {
  // Tất cả lượt thực hiện đã được API lọc theo studyId,
  // uiVersion, orderGroup, taskSet... đều được đưa vào phân tích.
  // Không yêu cầu kiểm duyệt thủ công.
  const accepted = attempts;

  const byTask = (rows: MetricAttempt[]) => ({
    login: summarize(
      rows.filter((a) => a.task === "login"),
      now
    ),
    register: summarize(
      rows.filter((a) => a.task === "register"),
      now
    ),
  });

  return {
    rawByTask: byTask(attempts),
    byTask: byTask(accepted),

    reviewCounts: {
      pending: 0,
      includedMain: accepted.length,
      excluded: 0,
      pilot: attempts.filter(
        (a) => a.cohort === "pilot"
      ).length,
      legacy: attempts.filter(
        (a) => a.protocolVersion !== "auth-study-v2"
      ).length,
    },
  };
}
