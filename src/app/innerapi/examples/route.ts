import { NextResponse } from "next/server";

import { EXAMPLES } from "@/lib/examples";

export async function GET() {
  return NextResponse.json({
    examples: EXAMPLES.map((example) => ({
      slug: example.slug,
      title: example.title,
      scenario: example.scenario,
      summary: example.summary,
      difficulty: example.difficulty,
      challenges: example.challenges,
      recommended: example.recommended,
    })),
  });
}
