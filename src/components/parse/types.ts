import type { ExampleDoc } from "@/lib/examples";
import type { ModelId } from "@/lib/models";
import type { BBox, ParseOptions, UnifiedParseResult } from "@/lib/parse/types";

export type SourceState =
  | { kind: "none" }
  | { kind: "upload"; file: File; url: string; name: string; size: number }
  | { kind: "example"; example: ExampleDoc };

export interface Run {
  modelId: ModelId;
  status: "loading" | "done" | "error";
  result?: UnifiedParseResult;
  error?: string;
}

export type ResultView = "markdown" | "json" | "elements" | "tables" | "formulas";

export type { BBox, ParseOptions, UnifiedParseResult };
