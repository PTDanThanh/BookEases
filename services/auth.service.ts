import type { ClientSession, Types } from "mongoose";
import { cookies } from "next/headers";
import User from "@/models/User";
import Session from "@/models/Session";
import { connectDB } from "@/lib/db";
import {
  hashPassword,
  verifyPassword,
  dummyPasswordCheck,
} from "@/lib/auth/password";
import {
  randomToken,
  tokenHash,
  signAccess,
  REFRESH_SECONDS,
} from "@/lib/auth/tokens";
import { REFRESH_COOKIE, ACCESS_COOKIE } from "@/lib/auth/cookies";
import { verifyAccess } from "@/lib/auth/tokens";
import { ApiError } from "@/lib/auth/http";
import type { AuthUser, LoginInput, RegisterInput } from "@/types/auth";
type UserShape = {
  _id: Types.ObjectId;
  fullName: string;
  email: string;
  role: "reader" | "admin";
};
export function publicUser(user: UserShape): AuthUser {
  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    role: user.role,
  };
}
async function createSession(user: UserShape, transaction?: ClientSession) {
  const refresh = randomToken();
  const [session] = await Session.create([{
    userId: user._id,
    refreshHash: tokenHash(refresh),
    expiresAt: new Date(Date.now() + REFRESH_SECONDS * 1000),
  }], { session: transaction });
  return {
    user: publicUser(user),
    access: await signAccess(user._id.toString(), session.id),
    refresh,
  };
}
export async function register(input: RegisterInput, transaction?: ClientSession) {
  await connectDB();
  const passwordHash = await hashPassword(input.password);
  try {
    const [user] = await User.create([{
      fullName: input.fullName,
      email: input.email,
      passwordHash,
      role: "reader",
    }], { session: transaction });
    return await createSession(user, transaction);
  } catch (error) {
    if ((error as { code?: number }).code === 11000)
      throw new ApiError(
        409,
        "EMAIL_TAKEN",
        "Không thể đăng ký với email này. Hãy đăng nhập hoặc dùng email khác.",
      );
    throw error;
  }
}
export async function login(
  input: LoginInput,
  transaction?: ClientSession,
  requiredRole?: "admin",
) {
  await connectDB();
  const user = await User.findOne({ email: input.email }).select(
    "+passwordHash",
  ).session(transaction ?? null);
  const valid = user
    ? await verifyPassword(input.password, user.passwordHash)
    : (await dummyPasswordCheck(input.password), false);
  if (!user || !valid || !user.isActive || (requiredRole && user.role !== requiredRole))
    throw new ApiError(
      401,
      "INVALID_CREDENTIALS",
      "Email hoặc mật khẩu không đúng.",
    );
  return createSession(user, transaction);
}
export async function refresh() {
  const raw = (await cookies()).get(REFRESH_COOKIE)?.value;
  if (!raw)
    throw new ApiError(401, "SESSION_EXPIRED", "Phiên đăng nhập đã hết hạn.");
  await connectDB();
  const oldHash = tokenHash(raw);
  const existing = await Session.findOne({
    refreshHash: oldHash,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (!existing)
    throw new ApiError(401, "SESSION_EXPIRED", "Phiên đăng nhập đã hết hạn.");
  const user = await User.findById(existing.userId);
  if (!user?.isActive)
    throw new ApiError(401, "SESSION_EXPIRED", "Phiên đăng nhập đã hết hạn.");
  const next = randomToken();
  // CAS: exactly one request can consume this refresh token. Expiry is absolute, 30 days.
  const rotated = await Session.findOneAndUpdate(
    {
      _id: existing._id,
      refreshHash: oldHash,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    },
    { $set: { refreshHash: tokenHash(next) } },
    { new: true },
  );
  if (!rotated)
    throw new ApiError(409, "REFRESH_RACE", "Phiên đang được làm mới.");
  return {
    user: publicUser(user),
    access: await signAccess(user.id, existing.id),
    refresh: next,
  };
}
export async function logout() {
  const jar = await cookies();
  const raw = jar.get(REFRESH_COOKIE)?.value;
  const access = jar.get(ACCESS_COOKIE)?.value;
  await connectDB();
  if (raw)
    await Session.updateOne(
      { refreshHash: tokenHash(raw), revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
  if (access) {
    try {
      const claims = await verifyAccess(access);
      await Session.updateOne(
        { _id: claims.sessionId, userId: claims.userId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
    } catch {
      /* expired token */
    }
  }
}
