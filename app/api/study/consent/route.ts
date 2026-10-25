import { NextRequest, NextResponse } from "next/server";
// Import các hàm quản lý phiên nghiên cứu
import {
  createStudySession,
  getStudySession,
  updateStudySession,
} from "@/lib/study-session";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const result = await updateStudySession("consent");
  return NextResponse.json(result ?? { error: "Không có phiên hợp lệ" }, { status: result ? 200 : 401 });
}
