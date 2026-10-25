import type { TaskStatus } from "./metrics";

export type ParticipationFlowInput = {
  enabled: boolean;
  hasAttempt: boolean;
  ordinary: boolean;
  ended: boolean;
  done: boolean;
  uncertain: boolean;
  pendingStart: boolean;
  ready: boolean;
  busy: boolean;
  checking: boolean;
};

export function getParticipationFlow(input: ParticipationFlowInput) {
  const researchActive =
    input.enabled && input.hasAttempt && !input.ordinary && !input.ended;

  return {
    intro:
      input.enabled &&
      !input.ordinary &&
      !input.hasAttempt &&
      !input.done &&
      !input.ended,
    researchActive,
    uncertain: researchActive && input.uncertain,
    submitBlocked:
      input.busy ||
      input.checking ||
      (researchActive && input.uncertain) ||
      input.pendingStart ||
      !input.ready,
  };
}

export function getTerminalParticipationState(status: TaskStatus) {
  return {
    done: status === "success",
    ended: status === "timeout" || status === "abandoned",
    finished: status !== "running",
  };
}

export function isDefinitiveStartRejection(code: string | undefined) {
  return (
    code === "DISABLED" ||
    code === "INVALID_RESEARCH_EVENT" ||
    code === "RATE_LIMITED" ||
    code === "RESEARCH_REQUIRES_REPLICA_SET"
  );
}
