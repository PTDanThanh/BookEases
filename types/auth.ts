export type Role = "reader" | "admin";
export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: Role;
}
export interface LoginInput {
  email: string;
  password: string;
}
export interface RegisterInput extends LoginInput {
  fullName: string;
  confirmPassword: string;
}
export interface ResearchCapability {
  attemptId: string;
  token: string;
}
export interface ApiFailure {
  code: string;
  message: string;
  fields?: Record<string, string>;
  researchRecorded?: boolean | null;
}
