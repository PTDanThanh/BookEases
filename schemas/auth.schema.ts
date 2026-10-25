import { z } from "zod";
export const researchCapabilitySchema = z.object({
  attemptId: z.string().regex(/^[a-f0-9]{24}$/),
  token: z.string().min(40).max(100),
});
const email = z
  .string()
  .trim()
  .toLowerCase()
  .email("Email không hợp lệ.")
  .max(254);
const password = z
  .string()
  .min(8, "Mật khẩu cần ít nhất 8 ký tự.")
  .max(128, "Mật khẩu tối đa 128 ký tự.");
export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Vui lòng nhập mật khẩu.").max(128),
  research: researchCapabilitySchema.optional(),
});
export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Tên cần ít nhất 2 ký tự.").max(100),
    email,
    password,
    confirmPassword: z.string().max(128),
    research: researchCapabilitySchema.optional(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Mật khẩu xác nhận không khớp.",
  });
