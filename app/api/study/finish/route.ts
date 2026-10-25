import { NextRequest, NextResponse } from "next/server";
import { updateStudySession } from "@/lib/study-session";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  // TODO: Verify SUS + task completion server-side before enabling this endpoint.
  return NextResponse.json({ error: "Chưa kết nối kiểm tra hoàn thành nhiệm vụ và SUS" }, { status: 501 });
}
