export function studyConfig() {
  const cohort = process.env.RESEARCH_COHORT || "main";
  if (cohort !== "main" && cohort !== "pilot") throw new Error("Invalid RESEARCH_COHORT");
  const studyId = process.env.RESEARCH_STUDY_ID || `bookease-auth-${cohort}-v2`;
  if (studyId !== `bookease-auth-${cohort}-v2`) {
    throw new Error("RESEARCH_STUDY_ID must match RESEARCH_COHORT and v2");
  }
  return { cohort, studyId, protocolVersion: "auth-study-v2" };
}
