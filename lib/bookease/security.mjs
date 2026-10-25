import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { promisify } from "node:util";
const scrypt = promisify(scryptCallback);
const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

function accessTokenSecret() {
  const secret = process.env.AUTH_ACCESS_TOKEN_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("AUTH_ACCESS_TOKEN_SECRET must contain at least 32 bytes");
  }
  return secret;
}

function accessTokenKey() {
  return new TextEncoder().encode(accessTokenSecret());
}

export async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64);
  return `scrypt:${salt}:${key.toString("hex")}`;
}
export async function verifyPassword(password, encoded) {
  if (typeof encoded !== "string" || !/^scrypt:[a-f0-9]{32}:[a-f0-9]{128}$/.test(encoded)) return false;
  const [, salt, hash] = encoded.split(":");
  const actual = await scrypt(password, salt, 64);
  return timingSafeEqual(actual, Buffer.from(hash, "hex"));
}
export const newToken = () => randomBytes(32).toString("hex");
export const digest = (value) => createHash("sha256").update(value).digest("hex");

export async function signAccessToken(userId, sessionId) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ sid: sessionId })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(userId)
    .setIssuer("bookease")
    .setIssuedAt(now)
    .setExpirationTime(now + ACCESS_TOKEN_TTL_SECONDS)
    .sign(accessTokenKey());
}

export async function verifyAccessToken(token) {
  if (typeof token !== "string") return null;

  try {
    const { payload, protectedHeader } = await jwtVerify(token, accessTokenKey(), {
      algorithms: ["HS256"],
      issuer: "bookease",
      clockTolerance: 0,
    });
    if (protectedHeader.typ !== "JWT" || typeof payload.sub !== "string" || !/^[a-f0-9]{24}$/i.test(payload.sub)) return null;
    if (typeof payload.sid !== "string" || !/^[a-f0-9]{24}$/i.test(payload.sid)) return null;
    if (!Number.isInteger(payload.iat) || payload.iat > Math.floor(Date.now() / 1000) + 60) return null;
    return { userId: payload.sub, sessionId: payload.sid };
  } catch {
    return null;
  }
}

export function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}
export function validEmail(value) {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
export function sameOrigin(origin, expected) {
  try { return Boolean(origin) && new URL(origin).origin === new URL(expected).origin; }
  catch { return false; }
}
