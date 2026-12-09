import type { ExampleDoc } from "@/lib/examples";
import type { ModelId } from "@/lib/models";
import { buildExampleResult } from "@/lib/parse/example-result";
import {
  DEFAULT_PARSE_PARAMS,
  type ParseParams,
  type ParseOptions,
  type UnifiedParseResult,
} from "@/lib/parse/types";

export type PrototypeParams = ParseParams;

export const DEFAULT_PROTOTYPE_PARAMS: PrototypeParams = DEFAULT_PARSE_PARAMS;

export type PrototypeDocumentStatus = "idle" | "parsing" | "ready" | "error";

export type PrototypeDocumentSource =
  | { kind: "example"; example: ExampleDoc }
  | { kind: "upload"; file: File; url: string };

export interface PrototypeDocument {
  id: string;
  title: string;
  source: PrototypeDocumentSource;
  pageCount: number;
  width?: number;
  height?: number;
  sizeBytes?: number;
  status: PrototypeDocumentStatus;
  createdAt: number;
}

export interface CachedResult {
  result: UnifiedParseResult;
  paramsSignature: string;
}

export interface RunState {
  status: "idle" | "loading" | "done" | "error";
  error?: string;
}

export function toParseOptions(params: PrototypeParams): ParseOptions {
  return {
    elements: params.elements,
    formulas: params.formulas,
    tables: params.tables,
  };
}

export function paramsSignature(params: PrototypeParams): string {
  return JSON.stringify({
    elements: params.elements,
    formulas: params.formulas,
    tables: params.tables,
    tableFormat: params.tableFormat,
    prompt: params.prompt.trim(),
    temperature: params.temperature,
    maxOutputTokens: params.maxOutputTokens,
  });
}

export function changedParamCount(params: PrototypeParams): number {
  const defaults = DEFAULT_PROTOTYPE_PARAMS;
  let count = 0;
  if (params.elements !== defaults.elements) count += 1;
  if (params.formulas !== defaults.formulas) count += 1;
  if (params.tables !== defaults.tables) count += 1;
  if (params.tableFormat !== defaults.tableFormat) count += 1;
  if (params.prompt.trim()) count += 1;
  if (params.temperature !== defaults.temperature) count += 1;
  if (params.maxOutputTokens !== defaults.maxOutputTokens) count += 1;
  return count;
}

export function exampleDocument(example: ExampleDoc): PrototypeDocument {
  return {
    id: `example:${example.slug}`,
    title: example.title,
    source: { kind: "example", example },
    pageCount: 1,
    status: "ready",
    createdAt: Date.now(),
  };
}

export function buildExamplePrototypeResult(
  example: ExampleDoc,
  modelId: ModelId,
  params: PrototypeParams,
): UnifiedParseResult {
  const base = buildExampleResult(example, modelId, toParseOptions(params));
  return {
    ...base,
    requestId: `prototype-${example.slug}-${modelId}`,
    createdAt: new Date().toISOString(),
    durationMs: 1180 + (example.slug.length % 7) * 90,
    params: { ...params },
  };
}
