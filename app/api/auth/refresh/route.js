import { refreshHandler } from "@/lib/auth/handlers";
export const runtime = "nodejs";
export async function POST(request) {
    return refreshHandler(request);
}
