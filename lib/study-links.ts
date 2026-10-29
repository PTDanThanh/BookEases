export const STUDY_LINKS = {
  // [GIỮ] Group A: V1 trước, V2 sau.
  link1: {
    group: "A",
    stage: 1,
    uiVersion: "V1",
    orderGroup: "V1_FIRST",
    taskSet: "A",
  },

  link2: {
    group: "A",
    stage: 2,
    uiVersion: "V2",
    orderGroup: "V1_FIRST",
    taskSet: "B",
  },

  // [SỬA] Group B: V2 trước, V1 sau.
  link3: {
    group: "B",
    stage: 1,
    uiVersion: "V2",
    orderGroup: "V2_FIRST",
    taskSet: "A",
  },

  link4: {
    group: "B",
    stage: 2,
    uiVersion: "V1",
    orderGroup: "V2_FIRST",
    taskSet: "B",
  },
} as const;

export type StudyLinkId = keyof typeof STUDY_LINKS;

export function getStudyLink(id: string) {
  return Object.prototype.hasOwnProperty.call(STUDY_LINKS, id)
    ? STUDY_LINKS[id as StudyLinkId]
    : null;
}