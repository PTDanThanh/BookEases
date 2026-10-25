import { NextResponse } from "next/server";
import { buildScenarios } from "@/lib/research/scenarios";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public instructions; no participant identity or credentials exposed. */
export async function GET() {
  return NextResponse.json(buildScenarios(), { headers: { "Cache-Control": "no-store" } });
}
