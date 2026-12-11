/**
 * 统一 parse 路由：同一份入参，按模型分发到对应上游；未配置上游时回退到演示引擎。
 */
import type { ExampleDoc } from "@/lib/examples";
import { MODEL_MAP, type ModelId } from "@/lib/models";
import { getParseMode, getUpstreamConfig } from "@/lib/parse/config";
import { demoParse } from "@/lib/parse/demo";
import { buildExampleResult } from "@/lib/parse/example-result";
import { normalizeForUpstream, readImageInfo } from "@/lib/parse/image";
import { computeStats, type ParseParams, type UnifiedParseResult } from "@/lib/parse/types";
import { parseWithUpstream, UpstreamError } from "@/lib/parse/upstream";

const UPSTREAM_TIMEOUT_MS = 55_000;

export class ParseError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
    public readonly code = "bad_request",
  ) {
    super(message);
    this.name = "ParseError";
  }
}

export type ParseSource =
  | { kind: "upload"; buffer: Buffer; filename: string; mimeType: string; sizeBytes: number }
  | { kind: "example"; example: ExampleDoc };

export interface ParseRequest {
  model: ModelId;
  params: ParseParams;
  source: ParseSource;
}

export async function parseDocument(request: ParseRequest): Promise<UnifiedParseResult> {
  const startedAt = Date.now();
  const { model, params, source } = request;
  const modelName = MODEL_MAP[model].name;

  const base = {
    requestId: crypto.randomUUID(),
    model,
    modelName,
    createdAt: new Date().toISOString(),
  };

  if (source.kind === "example") {
    return {
      ...base,
      ...buildExampleResult(source.example, model, params),
      params,
      durationMs: Date.now() - startedAt,
    };
  }

  const mode = getParseMode();
  const upstream = mode === "demo" ? null : getUpstreamConfig(model);

  if (mode === "live" && !upstream) {
    throw new ParseError(`模型 ${modelName} 未配置上游密钥（${MODEL_MAP[model].envPrefix}_*）`, 503, "upstream_not_configured");
  }

  if (!upstream) {
    const demo = await demoParse(source.buffer, source.filename, source.sizeBytes);
    return {
      ...base,
      mode: "demo",
      source: "upload",
      durationMs: Date.now() - startedAt,
      document: demo.document,
      markdown: demo.markdown,
      elements: demo.elements,
      stats: computeStats(demo.elements, demo.markdown),
      params,
      warnings: demo.warnings,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const [imageInfo, normalized] = await Promise.all([
      readImageInfo(source.buffer),
      normalizeForUpstream(source.buffer, source.mimeType),
    ]);
    const output = await parseWithUpstream(upstream, {
      imageBase64: normalized.base64,
      mimeType: normalized.mimeType,
      params,
      signal: controller.signal,
    });

    return {
      ...base,
      mode: "live",
      source: "upload",
      durationMs: Date.now() - startedAt,
      document: {
        filename: source.filename,
        mimeType: imageInfo.mimeType,
        width: imageInfo.width,
        height: imageInfo.height,
        sizeBytes: source.sizeBytes,
        page: 1,
        pages: 1,
      },
      markdown: output.markdown,
      elements: output.elements,
      stats: computeStats(output.elements, output.markdown),
      usage: output.usage,
      params,
      warnings: output.warnings,
    };
  } catch (error) {
    if (error instanceof UpstreamError) {
      throw new ParseError(error.message, error.status, "upstream_error");
    }
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ParseError(`模型 ${modelName} 推理超时`, 504, "upstream_timeout");
    }
    throw new ParseError(
      error instanceof Error ? `调用 ${modelName} 失败：${error.message}` : `调用 ${modelName} 失败`,
      502,
      "upstream_error",
    );
  } finally {
    clearTimeout(timer);
  }
}
