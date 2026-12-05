import { NextResponse } from "next/server";

import { getLiveModelIds, getParseMode } from "@/lib/parse/config";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    mode: getParseMode(),
    liveModels: getLiveModelIds(),
  });
}
