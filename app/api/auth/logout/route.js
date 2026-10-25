import { logoutHandler } from "@/lib/auth/handlers";
export const runtime = "nodejs";
export async function POST(request) {
  return logoutHandler(request);
}
