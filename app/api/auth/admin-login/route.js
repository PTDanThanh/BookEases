import { authSubmit } from "@/lib/auth/handlers";

export const runtime = "nodejs";

export async function POST(request) {
  return authSubmit(request, "login", true);
}
