import { meHandler } from "@/lib/auth/handlers";
export const runtime = "nodejs";
export async function GET() {
  return meHandler();
}
