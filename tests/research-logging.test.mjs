import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildResearchCsv } from "../lib/research/export.ts";
import { summarize } from "../lib/research/metrics.ts";

function parseCsv(source) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (character === '"' && quoted && source[index + 1] === '"') {
      cell += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if (character === "\n" && !quoted) {
      row.push(cell.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }
  if (cell || row.length) {
    row.push(cell.replace(/\r$/, ""));
    rows.push(row);
  }
  return rows;
}

describe("Research logs and export", () => {
  it("exports the selected source identifiers, timestamps, events and usability result", () => {
    const source = {
      _id: { toString: () => "attempt-anonymous-1" },
      researchSessionId: "session-anonymous-1",
      participantId: "participant-anonymous-1",
      taskId: "A_LOGIN",
      task: "login",
      studyId: "bookease-auth-pilot-v2",
      cohort: "pilot",
      uiVersion: "V1",
      orderGroup: "V1_FIRST",
      taskSet: "A",
      status: "success",
      consentedAt: new Date("2026-10-16T00:59:00.000Z"),
      eventCount: 3,
      errorCount: 1,
      assisted: false,
      startedAt: new Date("2026-10-16T01:00:00.000Z"),
      endedAt: new Date("2026-10-16T01:00:20.000Z"),
      usabilityResponse: {
        scale: "SUS",
        answers: [4, 2, 4, 2, 4, 2, 4, 2, 4, 2],
        score: 80,
        submittedAt: new Date("2026-10-16T01:01:00.000Z"),
        trigger: "reading",
      },
      errorEvents: [{ eventId: "error-1", code: "EMAIL_INVALID" }],
      events: [
        {
          eventId: "error-1",
          type: "error_detected",
          code: "EMAIL_INVALID",
        },
        {
          eventId: "recovery-1",
          type: "error_recovered",
          relatedErrorId: "error-1",
        },
        { eventId: "completed-1", type: "task_completed" },
      ],
    };

    const [headers, row] = parseCsv(buildResearchCsv([source]));
    const exported = Object.fromEntries(headers.map((header, index) => [header, row[index]]));

    assert.equal(exported["Participant ID"], source.participantId);
    assert.equal(exported["Research Session ID"], source.researchSessionId);
    assert.equal(exported["UI Version"], source.uiVersion);
    assert.equal(exported["Task ID"], source.taskId);
    assert.equal(exported["Consented At"], source.consentedAt.toISOString());
    assert.equal(exported["Started At"], source.startedAt.toISOString());
    assert.equal(exported["Ended At"], source.endedAt.toISOString());
    assert.equal(exported["Completion Time Seconds"], "20");
    assert.equal(exported["Usability Score"], "80");
    assert.equal(exported["Usability Trigger"], "reading");
    assert.deepEqual(JSON.parse(exported["Events JSON"]), source.events);
    assert.deepEqual(JSON.parse(exported["Error Events JSON"]), source.errorEvents);
  });

  it("neutralizes spreadsheet formulas and quotes CSV delimiters", () => {
    const source = {
      _id: { toString: () => "=HYPERLINK(\"bad\")" },
      participantId: "participant,anonymous",
      task: "login",
      studyId: "study",
      cohort: "pilot",
      status: "abandoned",
      errorEvents: [],
      events: [],
    };
    const [headers, row] = parseCsv(buildResearchCsv([source]));
    const exported = Object.fromEntries(headers.map((header, index) => [header, row[index]]));

    assert.equal(exported["Attempt ID"], `'=HYPERLINK("bad")`);
    assert.equal(exported["Participant ID"], "participant,anonymous");
  });

  it("calculates error, completion, recovery and SUS metrics from source events", () => {
    const startedAt = new Date("2026-10-16T00:00:00.000Z");
    const detectedAt = new Date("2026-10-16T00:00:02.000Z");
    const recoveredAt = new Date("2026-10-16T00:00:07.000Z");
    const summary = summarize([
      {
        task: "login",
        status: "success",
        startedAt,
        endedAt: new Date("2026-10-16T00:00:10.000Z"),
        deadlineAt: new Date("2026-10-16T00:10:00.000Z"),
        errorEvents: [{ code: "EMAIL_INVALID" }],
        errorCount: 1,
        events: [
          { eventId: "error-1", type: "error_detected", at: detectedAt },
          {
            eventId: "recover-1",
            type: "error_recovered",
            at: recoveredAt,
            relatedErrorId: "error-1",
          },
        ],
        usabilityResponse: { score: 80, trigger: "reading" },
        assisted: false,
      },
      {
        task: "register",
        status: "abandoned",
        startedAt,
        deadlineAt: new Date("2026-10-16T00:10:00.000Z"),
        errorEvents: [],
        errorCount: 0,
        events: [],
      },
    ]);

    assert.equal(summary.errorRatePercent, 50);
    assert.equal(summary.completionRatePercent, 50);
    assert.equal(summary.meanSuccessfulTimeSeconds, 10);
    assert.equal(summary.recoveryRatePercent, 100);
    assert.equal(summary.meanRecoveryTimeSeconds, 5);
    assert.equal(summary.meanUsabilityScore, 80);
    assert.equal(summary.usabilityResponses, 1);
    assert.equal(summary.assistedAttempts, 0);
  });

  it("excludes legacy auth-triggered SUS responses from the revised V2 metric", () => {
    const startedAt = new Date("2026-10-16T00:00:00.000Z");
    const summary = summarize([
      {
        task: "login",
        status: "success",
        startedAt,
        endedAt: new Date("2026-10-16T00:00:10.000Z"),
        deadlineAt: new Date("2026-10-16T00:10:00.000Z"),
        errorEvents: [],
        errorCount: 0,
        events: [],
        usabilityResponse: { score: 20 },
        assisted: false,
      },
      {
        task: "register",
        status: "success",
        startedAt,
        endedAt: new Date("2026-10-16T00:00:10.000Z"),
        deadlineAt: new Date("2026-10-16T00:10:00.000Z"),
        errorEvents: [],
        errorCount: 0,
        events: [],
        usabilityResponse: { score: 80, trigger: "active_2m" },
        assisted: false,
      },
    ]);

    assert.equal(summary.meanUsabilityScore, 80);
    assert.equal(summary.usabilityResponses, 1);
  });
});
