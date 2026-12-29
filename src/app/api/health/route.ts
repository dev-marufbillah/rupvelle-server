import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * GET /api/health
 * Phase 1 smoke-test endpoint. Returns no secrets and no database data.
 */
export function GET() {
  return NextResponse.json(
    {
      ok: true,
      service: "rupvelle-server",
      phase: 1,
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
}
