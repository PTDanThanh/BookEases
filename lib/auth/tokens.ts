import { randomBytes, createHash, createHmac } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
export const ACCESS_SECONDS = 15 * 60;
export const REFRESH_SECONDS = 30 * 24 * 60 * 60;
function secret() {
    const s = process.env.AUTH_SECRET;
    if (!s || s.length < 32 || s.startsWith("replace-"))
        throw new Error("Configure a random AUTH_SECRET");
    return s;
}
export function randomToken() {
    return randomBytes(32).toString("base64url");
}
export function tokenHash(value: string) {
    return createHash("sha256").update(value).digest("hex");
}
export function privateHash(value: string) {
    return createHmac("sha256", secret()).update(value).digest("hex");
}
export async function signAccess(userId: string, sessionId: string) {
    return new SignJWT({ sid: sessionId })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(userId)
        .setIssuer("bookease")
        .setAudience("bookease-web")
        .setIssuedAt()
        .setExpirationTime(`${ACCESS_SECONDS}s`)
        .sign(new TextEncoder().encode(secret()));
}
export async function verifyAccess(token: string) {
    const { payload } = await jwtVerify(
        token,
        new TextEncoder().encode(secret()),
        { algorithms: ["HS256"], issuer: "bookease", audience: "bookease-web" },
    );
    if (typeof payload.sub !== "string" || typeof payload.sid !== "string")
        throw new Error("Invalid token");
    return { userId: payload.sub, sessionId: payload.sid };
}
