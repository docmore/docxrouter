import { NextResponse } from "next/server";

import { getExample, isExampleSlug } from "@/lib/examples";
import { buildExampleResult } from "@/lib/parse/example-result";
import { DEFAULT_PARSE_OPTIONS } from "@/lib/parse/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  if (!isExampleSlug(slug)) {
    return NextResponse.json({ error: { code: "example_not_found", message: "示例不存在" } }, { status: 404 });
  }

  const example = getExample(slug)!;
  return NextResponse.json({
    example,
    reference: buildExampleResult(example, example.recommended[0].model, DEFAULT_PARSE_OPTIONS),
  });
}
