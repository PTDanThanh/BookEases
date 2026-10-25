import { NextResponse } from "next/server";
import { getStudySession } from "@/lib/study-session";
export const runtime = "nodejs";
export async function GET() {
  const session = await getStudySession();
  return NextResponse.json(session ? { session } : { error: "Không có lượt nghiên cứu hợp lệ" },
    { status: session ? 200 : 401, headers: { "Cache-Control": "no-store" } });
}
