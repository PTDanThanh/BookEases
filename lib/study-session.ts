import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { connectDB } from "@/lib/mongodb";
import StudySession from "@/models/StudySession";
import { getStudyLink } from "./study-links";

export const STUDY_COOKIE = "bookease-study-session";
const MAX_AGE = 60 * 60 * 24 * 7;
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createStudySession(linkId: string) {
  const config = getStudyLink(linkId);
  if (!config) return null;
  await connectDB();
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + MAX_AGE * 1000);
  await StudySession.create({ tokenHash: digest(token), linkId, ...config, expiresAt });
  const jar = await cookies();
  jar.set(STUDY_COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: MAX_AGE,
  });
  return { linkId, ...config, consented: false, finished: false };
}


export async function getStudySession() {
  const token = (await cookies()).get(STUDY_COOKIE)?.value;

  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    return null;
  }

  await connectDB();

  const row = await StudySession.findOne({
    tokenHash: digest(token),
    expiresAt: { $gt: new Date() },
  })
    .select("+tokenHash")
    .lean();

  if (!row) return null;

  return {
    // ID nội bộ do MongoDB cấp, không phải token cookie.
    sessionId: String(row._id),

    linkId: row.linkId as string,
    group: row.group as "A" | "B",
    stage: row.stage as 1 | 2,
    uiVersion: row.uiVersion as "V1" | "V2",
    orderGroup: row.orderGroup as "V1_FIRST" | "V2_FIRST",
    taskSet: row.taskSet as "A" | "B",

    consented: Boolean(row.consentedAt),
    finished: Boolean(row.finishedAt),
  };
}


export async function updateStudySession(
  action: "consent" | "finish"
) {
  const token = (await cookies()).get(STUDY_COOKIE)?.value;

  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    return null;
  }

  await connectDB();

  const now = new Date();

  if (action === "consent") {
    const row = await StudySession.findOneAndUpdate(
      {
        tokenHash: digest(token),
        expiresAt: { $gt: now },
        finishedAt: null,
        consentedAt: null,
      },
      {
        $set: { consentedAt: now },
      },
      { new: true }
    );

    if (row) return { ok: true };

    // Đã đồng ý trước đó: cho phép retry,
    // nhưng không thay đổi consentedAt.
    const existing = await StudySession.exists({
      tokenHash: digest(token),
      expiresAt: { $gt: now },
      finishedAt: null,
      consentedAt: { $ne: null },
    });

    return existing ? { ok: true } : null;
  }

  const row = await StudySession.findOneAndUpdate(
    {
      tokenHash: digest(token),
      expiresAt: { $gt: now },
      consentedAt: { $ne: null },
      finishedAt: null,
    },
    {
      $set: { finishedAt: now },
    },
    { new: true }
  );

  return row ? { ok: true } : null;
}
