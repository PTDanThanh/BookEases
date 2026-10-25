import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { getDb } from "@/lib/bookease/db";
import { digest, newToken, sameOrigin, signAccessToken, verifyAccessToken } from "@/lib/bookease/security.mjs";
export const ACCESS_COOKIE = "bookease_access";
export const REFRESH_COOKIE = "bookease_refresh";
const LEGACY_COOKIE = "bookease_session";
const ACCESS_MAX_AGE = 15 * 60;
const REFRESH_MAX_AGE = 30 * 24 * 60 * 60;
const REFRESH_PATH = "/api/auth";
export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export function json(data, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}
export function fail(error) {
  // Không gửi lỗi database, URI hoặc stack trace về trình duyệt.
  return json({ success: false, message: error instanceof ApiError ? error.message : "Máy chủ chưa thể xử lý yêu cầu." }, error instanceof ApiError ? error.status : 500);
}
export function checkOrigin(request) {
  const expected = process.env.APP_ORIGIN || request.nextUrl.origin;
  if (!sameOrigin(request.headers.get("origin"), expected)) throw new ApiError(403, "Nguồn gửi yêu cầu không hợp lệ.");
}
export async function readBody(request) {
  if (!request.headers.get("content-type")?.includes("application/json")) throw new ApiError(415, "Yêu cầu cần có định dạng JSON.");
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > 8192) throw new ApiError(413, "Dữ liệu gửi lên quá lớn.");
  try {
    const body = JSON.parse(raw);
    if (!body || Array.isArray(body) || typeof body !== "object") throw new Error();
    return body;
  } catch { throw new ApiError(400, "Dữ liệu JSON không hợp lệ."); }
}
export function publicUser(user) {
  return { _id: user._id.toString(), email: user.email, fullName: user.fullName };
}
export async function getCurrentUser() {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  const claims = await verifyAccessToken(token);
  if (!claims) return null;
  const db = await getDb();
  const session = await db.collection("bookease_sessions").findOne({
    familyId: new mongoose.Types.ObjectId(claims.sessionId),
    userId: new mongoose.Types.ObjectId(claims.userId),
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (!session) return null;
  return db.collection("bookease_users").findOne({ _id: session.userId, isActive: true }, { projection: { passwordHash: 0 } });
}
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "Vui lòng đăng nhập để lưu sách yêu thích.");
  return user;
}
function parseRefreshToken(token) {
  if (typeof token !== "string") return null;
  const match = /^([a-f0-9]{24})\.([a-f0-9]{64})$/i.exec(token);
  return match ? { tokenId: new mongoose.Types.ObjectId(match[1]), token } : null;
}

function refreshToken(tokenId) {
  return `${tokenId.toString()}.${newToken()}`;
}

export function clearAuthCookies(response) {
  const secure = process.env.NODE_ENV === "production";
  response.cookies.set(ACCESS_COOKIE, "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, "", { httpOnly: true, secure, sameSite: "lax", path: REFRESH_PATH, maxAge: 0 });
  response.cookies.set(LEGACY_COOKIE, "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 });
}

function setAuthCookies(response, accessToken, refreshValue, refreshMaxAge = REFRESH_MAX_AGE) {
  const secure = process.env.NODE_ENV === "production";
  response.cookies.set(ACCESS_COOKIE, accessToken, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: ACCESS_MAX_AGE });
  response.cookies.set(REFRESH_COOKIE, refreshValue, { httpOnly: true, secure, sameSite: "lax", path: REFRESH_PATH, maxAge: refreshMaxAge });
  response.cookies.set(LEGACY_COOKIE, "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 });
}

export async function issueSession(userId, response) {
  const db = await getDb();
  const now = new Date();
  const familyId = new mongoose.Types.ObjectId();
  const tokenId = new mongoose.Types.ObjectId();
  const refreshValue = refreshToken(tokenId);
  const accessValue = await signAccessToken(userId.toString(), familyId.toString());
  await revokeSession(response);
  await db.collection("bookease_sessions").insertOne({
    _id: tokenId,
    familyId,
    userId,
    tokenHash: digest(refreshValue),
    createdAt: now,
    expiresAt: new Date(now.getTime() + REFRESH_MAX_AGE * 1000),
    revokedAt: null,
  });
  setAuthCookies(response, accessValue, refreshValue);
}

export async function refreshSession(response) {
  const token = (await cookies()).get(REFRESH_COOKIE)?.value;
  const parsed = parseRefreshToken(token);
  if (!parsed) throw new ApiError(401, "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");

  const db = await getDb();
  const sessions = db.collection("bookease_sessions");
  const current = await sessions.findOne({ _id: parsed.tokenId, tokenHash: digest(parsed.token) });
  if (!current) throw new ApiError(401, "Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.");

  const now = new Date();
  if (current.revokedAt || current.expiresAt <= now) {
    if (current.revokedAt) {
      await sessions.updateMany({ familyId: current.familyId, revokedAt: null }, { $set: { revokedAt: now } });
    }
    throw new ApiError(401, "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  }

  const user = await db.collection("bookease_users").findOne({ _id: current.userId, isActive: true }, { projection: { passwordHash: 0 } });
  if (!user) {
    await sessions.updateMany({ familyId: current.familyId, revokedAt: null }, { $set: { revokedAt: now } });
    throw new ApiError(401, "Tài khoản không còn hoạt động.");
  }

  const nextTokenId = new mongoose.Types.ObjectId();
  const nextRefreshValue = refreshToken(nextTokenId);
  const accessValue = await signAccessToken(user._id.toString(), current.familyId.toString());
  const rotation = await sessions.updateOne(
    { _id: current._id, tokenHash: current.tokenHash, revokedAt: null, expiresAt: { $gt: now } },
    { $set: { revokedAt: now, replacedBy: nextTokenId } },
  );
  if (rotation.modifiedCount !== 1) {
    await sessions.updateMany({ familyId: current.familyId, revokedAt: null }, { $set: { revokedAt: now } });
    throw new ApiError(401, "Refresh token đã được sử dụng. Vui lòng đăng nhập lại.");
  }

  await sessions.insertOne({
    _id: nextTokenId,
    familyId: current.familyId,
    userId: current.userId,
    tokenHash: digest(nextRefreshValue),
    createdAt: now,
    expiresAt: current.expiresAt,
    revokedAt: null,
  });
  const remainingSeconds = Math.max(0, Math.floor((current.expiresAt.getTime() - now.getTime()) / 1000));
  setAuthCookies(response, accessValue, nextRefreshValue, remainingSeconds);
  return user;
}

export async function revokeSession(response) {
  const cookieStore = await cookies();
  const accessClaims = await verifyAccessToken(cookieStore.get(ACCESS_COOKIE)?.value);
  const parsedRefresh = parseRefreshToken(cookieStore.get(REFRESH_COOKIE)?.value);
  const db = await getDb();
  const sessions = db.collection("bookease_sessions");
  const familyIds = new Map();

  if (accessClaims) {
    const familyId = new mongoose.Types.ObjectId(accessClaims.sessionId);
    familyIds.set(familyId.toString(), familyId);
  }
  if (parsedRefresh) {
    const refreshRecord = await sessions.findOne({ _id: parsedRefresh.tokenId, tokenHash: digest(parsedRefresh.token) }, { projection: { familyId: 1 } });
    if (refreshRecord?.familyId) familyIds.set(refreshRecord.familyId.toString(), refreshRecord.familyId);
  }
  if (familyIds.size) {
    await sessions.updateMany({ familyId: { $in: [...familyIds.values()] }, revokedAt: null }, { $set: { revokedAt: new Date() } });
  }
  clearAuthCookies(response);
}
export async function throttleEmail(action, email) {
  const db = await getDb();
  const period = 15 * 60 * 1000;
  const bucket = Math.floor(Date.now() / period);
  const _id = digest(`${action}:${email}:${bucket}`);
  const limits = db.collection("bookease_auth_limits");
  try {
    await limits.updateOne({ _id }, { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((bucket + 2) * period) } }, { upsert: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
    await limits.updateOne({ _id }, { $inc: { count: 1 } });
  }
  const row = await limits.findOne({ _id });
  if (row.count > 10) throw new ApiError(429, "Quá nhiều lần thử. Vui lòng thử lại sau 15 phút.");
}
