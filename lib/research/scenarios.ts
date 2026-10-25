/** Equivalent, open-choice CRP task sets. No personal credentials or target books. */
export type TaskSet = "A" | "B";
export type Scenario = {
  set: TaskSet;
  preferences: { count: 3; freeChoice: true };
  discovery: { freeChoice: true; searchRequired: false; filterRequired: false; differentBookFromPreviousStage: boolean };
  readingGoal: { unit: "pages_per_day"; value: 10 };
  registration: { accountSlot: TaskSet; instruction: string };
};
export type ScenarioResult = {
  ready: true;
  scenarios: Record<TaskSet, Scenario>;
  audit: { sameTasks: true; samePreferenceCount: true; sameReadingGoal: true; bookSelection: "participant_choice" };
};

/** Set A and B share task difficulty by design, not by prescribing titles. */
export function buildScenarios(): ScenarioResult {
  const make = (set: TaskSet): Scenario => ({
    set,
    preferences: { count: 3, freeChoice: true },
    discovery: { freeChoice: true, searchRequired: false, filterRequired: false, differentBookFromPreviousStage: set === "B" },
    readingGoal: { unit: "pages_per_day", value: 10 },
    registration: { accountSlot: set, instruction: `Sử dụng thông tin tài khoản thử nghiệm do người điều phối cung cấp cho lượt ${set}. Không sử dụng mật khẩu cá nhân.` },
  });
  return {
    ready: true,
    scenarios: { A: make("A"), B: make("B") },
    audit: { sameTasks: true, samePreferenceCount: true, sameReadingGoal: true, bookSelection: "participant_choice" },
  };
}

export function assignedVersion(group: "V1_FIRST" | "V2_FIRST", set: TaskSet): "V1" | "V2" {
  return (group === "V1_FIRST") === (set === "A") ? "V1" : "V2";
}
