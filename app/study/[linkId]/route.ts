import { NextRequest, NextResponse } from "next/server";
import { createStudySession } from "@/lib/study-session";
import { getStudyLink } from "@/lib/study-links";
export const runtime = "nodejs";
export async function GET(request: NextRequest, context: { params: Promise<{ linkId: string }> }) {
  const { linkId } = await context.params;
  if (!getStudyLink(linkId)) return NextResponse.json({ error: "Link nghiên cứu không hợp lệ" }, { status: 404 });
  // Lưu ý: GET tạo session nên có thể bị link preview/prefetch kích hoạt.
  // Khi triển khai production, nên chuyển việc tạo session sang POST sau khi người dùng xác nhận.
  await createStudySession(linkId);
  return NextResponse.redirect(
    new URL("/register", request.url)
  );
}
