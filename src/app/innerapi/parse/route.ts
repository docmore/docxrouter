import { NextResponse } from "next/server";

import { getExample, isExampleSlug } from "@/lib/examples";
import { isModelId } from "@/lib/models";
import { isAcceptedImageType, MAX_UPLOAD_BYTES } from "@/lib/parse/image";
import { ParseError, parseDocument } from "@/lib/parse/router";
import { normalizeParseParams } from "@/lib/parse/types";

export const runtime = "nodejs";
export const maxDuration = 60;

function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}

function readJson(value: FormDataEntryValue | null): unknown {
  if (typeof value !== "string" || !value) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";

  try {
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const model = form.get("model");
      if (!isModelId(model)) {
        return errorResponse(400, "invalid_model", "model 必须是已注册的模型 ID");
      }

      const file = form.get("file");
      if (!(file instanceof File) || file.size === 0) {
        return errorResponse(400, "missing_file", "缺少 file 字段");
      }
      if (!isAcceptedImageType(file.type)) {
        return errorResponse(415, "unsupported_media_type", "仅支持 PNG、JPEG、WebP、GIF 图片");
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        return errorResponse(413, "file_too_large", "图片大小不能超过 4 MB");
      }

      const result = await parseDocument({
        model,
        params: normalizeParseParams(readJson(form.get("params")) ?? readJson(form.get("options"))),
        source: {
          kind: "upload",
          buffer: Buffer.from(await file.arrayBuffer()),
          filename: file.name || "upload",
          mimeType: file.type,
          sizeBytes: file.size,
        },
      });
      return NextResponse.json(result);
    }

    if (contentType.includes("application/json")) {
      const body = (await request.json()) as { model?: unknown; example?: unknown; options?: unknown; params?: unknown };
      if (!isModelId(body.model)) {
        return errorResponse(400, "invalid_model", "model 必须是已注册的模型 ID");
      }
      if (!isExampleSlug(body.example)) {
        return errorResponse(404, "example_not_found", "示例不存在");
      }

      const result = await parseDocument({
        model: body.model,
        params: normalizeParseParams(body.params ?? body.options),
        source: { kind: "example", example: getExample(body.example)! },
      });
      return NextResponse.json(result);
    }

    return errorResponse(415, "unsupported_media_type", "请使用 multipart/form-data 或 application/json");
  } catch (error) {
    if (error instanceof ParseError) {
      return errorResponse(error.status, error.code, error.message);
    }
    console.error("[api/parse]", error);
    return errorResponse(500, "internal_error", "解析失败，请稍后重试");
  }
}
