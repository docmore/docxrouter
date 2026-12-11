/**
 * 模型上游适配器：调用统一 /v1/parse（unified-parse）接口。
 * 三个模型共用同一套请求与返回结构，差异只在 BASE_URL / API_KEY / MODEL。
 */
import type { UpstreamConfig } from "@/lib/parse/config";
import { normalizeWarnings } from "@/lib/parse/warnings";
import {
  type BBox,
  type ElementType,
  type ParseElement,
  type ParseParams,
  type ParseUsage,
} from "@/lib/parse/types";

export class UpstreamError extends Error {
  constructor(
    message: string,
    public readonly status = 502,
  ) {
    super(message);
    this.name = "UpstreamError";
  }
}

export interface UpstreamParseOutput {
  markdown: string;
  elements: ParseElement[];
  usage?: ParseUsage;
  warnings: string[];
}

/** 统一 parse 的 block type → 站内元素类型 */
const BLOCK_TYPES: Record<string, ElementType> = {
  title: "title",
  paragraph: "text",
  list: "list",
  table: "table",
  image: "figure",
  chart: "chart",
  seal: "stamp",
  formula: "formula",
  caption: "caption",
  page_header: "header",
  page_footer: "footer",
  footnote: "text",
};

function buildUserPrompt(params: ParseParams): string {
  const notes = ["请解析这张文档图像。"];
  if (!params.elements) notes.push("不需要返回元素坐标。");
  if (!params.formulas) notes.push("公式与化学方程式保留为纯文本，不要转成 LaTeX。");
  if (!params.tables) notes.push("表格保留为纯文本，不要转成结构化表格。");
  if (params.prompt) notes.push(`附加要求：${params.prompt}`);
  return notes.join("");
}

function toData(value: unknown): ParseElement["data"] | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as { columns?: unknown; rows?: unknown };
  if (!Array.isArray(raw.columns) || !Array.isArray(raw.rows)) return undefined;
  const columns = raw.columns.map((c) => String(c));
  const rows = raw.rows
    .filter((row): row is unknown[] => Array.isArray(row))
    .map((row) => row.map((cell) => String(cell)));
  return { columns, rows };
}

function stripTags(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, "&")
    .trim();
}

/** 上游偶尔会把表格给成 HTML，这里转成结构化数据，避免前端渲染模型生成的 HTML */
function tableHtmlToData(html: string): ParseElement["data"] | undefined {
  const rows = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)]
    .map(([, inner]) =>
      [...inner.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map(([, cell]) => stripTags(cell)),
    )
    .filter((row) => row.length > 0);
  if (!rows.length) return undefined;
  const width = Math.max(...rows.map((row) => row.length));
  const pad = (row: string[]) => [...row, ...Array<string>(width - row.length).fill("")];
  const [head, ...body] = rows;
  return { columns: pad(head), rows: body.map(pad) };
}

function blockText(content: Record<string, unknown>): string {
  for (const key of ["text", "markdown", "latex", "code", "caption"]) {
    if (typeof content[key] === "string" && content[key]) return content[key] as string;
  }
  if (typeof content.html === "string" && content.html) return stripTags(content.html);
  return "";
}

/** block.bbox 是页面原生坐标 [x0,y0,x1,y1]，换算成站内归一化 [x,y,w,h] */
function toPageBBox(value: unknown, size: unknown): BBox | undefined {
  const width = (size as { width?: unknown } | null)?.width;
  const height = (size as { height?: unknown } | null)?.height;
  if (typeof width !== "number" || typeof height !== "number" || width <= 0 || height <= 0) return undefined;

  let bounds: number[] | undefined;
  if (Array.isArray(value) && value.length === 4) {
    const nums = value.map(Number);
    if (!nums.some((n) => !Number.isFinite(n))) bounds = [nums[0], nums[1], nums[2], nums[3]];
  }
  if (!bounds && Array.isArray(value)) {
    const points = value.filter((point): point is number[] => Array.isArray(point) && point.length >= 2);
    if (points.length >= 2) {
      const xs = points.map((point) => Number(point[0]));
      const ys = points.map((point) => Number(point[1]));
      if (!xs.concat(ys).some((n) => !Number.isFinite(n))) {
        bounds = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      }
    }
  }
  if (!bounds) return undefined;

  const [x0, y0, x1, y1] = bounds;
  return [x0 / width, y0 / height, (x1 - x0) / width, (y1 - y0) / height]
    .map((n) => Math.min(1, Math.max(0, n))) as BBox;
}

function normalizeBlocks(blocks: unknown, size: unknown, params: ParseParams): ParseElement[] {
  if (!Array.isArray(blocks) || !params.elements) return [];
  return blocks.flatMap((raw, index) => {
    if (!raw || typeof raw !== "object") return [];
    const item = raw as Record<string, unknown>;
    const content = item.content && typeof item.content === "object" ? (item.content as Record<string, unknown>) : {};
    const type = BLOCK_TYPES[String(item.type)] ?? "text";
    const element: ParseElement = {
      id: typeof item.id === "string" && item.id ? item.id : `el-${index + 1}`,
      type,
      order: typeof item.reading_order === "number" ? item.reading_order + 1 : index + 1,
    };
    const bbox = toPageBBox(item.bbox, size) ?? toPageBBox(item.polygon, size);
    if (bbox) element.bbox = bbox;

    if (type === "table" && params.tables) {
      const data = toData(content) ?? (typeof content.html === "string" ? tableHtmlToData(content.html) : undefined);
      if (data) element.data = data;
    }
    if (type === "formula" && params.formulas && typeof content.latex === "string" && content.latex) {
      element.latex = content.latex;
    }
    const text = blockText(content);
    if (text && !(element.latex && text === element.latex)) element.text = text;

    const meta = item.meta && typeof item.meta === "object" ? (item.meta as Record<string, unknown>) : null;
    if (typeof meta?.score === "number") element.confidence = meta.score;
    return [element];
  });
}

/** 上游 assets[]：仅保留带 uri / base64 的条目 */
function normalizeAssets(value: unknown): { id: string; url: string; blockId: string }[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((asset) => {
    if (!asset || typeof asset !== "object") return [];
    const a = asset as Record<string, unknown>;
    const url = typeof a.uri === "string" && a.uri ? a.uri : typeof a.base64 === "string" && a.base64 ? a.base64 : "";
    if (!url) return [];
    const id = typeof a.id === "string" ? a.id : "";
    const match = id.match(/^asset-(.+?)-\d+$/);
    return [{ id, url, blockId: match ? match[1] : id.replace(/^asset-/, "") }];
  });
}

/** 把资产图片回填到 figure / chart / stamp 元素，未命中时保留原字段 */
function attachAssets(elements: ParseElement[], assets: unknown): ParseElement[] {
  const byBlock = new Map<string, string>();
  for (const asset of normalizeAssets(assets)) {
    if (asset.blockId && asset.url && !byBlock.has(asset.blockId)) byBlock.set(asset.blockId, asset.url);
  }
  return elements.map((element) => {
    if (element.imageUrl || (element.type !== "figure" && element.type !== "chart" && element.type !== "stamp")) {
      return element;
    }
    const url = byBlock.get(element.id);
    return url ? { ...element, imageUrl: url } : element;
  });
}

function normalizeUsage(value: unknown): ParseUsage | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as Record<string, unknown>;
  const pick = (key: string) => (typeof raw[key] === "number" ? raw[key] : undefined);
  const usage: ParseUsage = {
    inputTokens: pick("prompt_tokens"),
    outputTokens: pick("completion_tokens"),
    totalTokens: pick("total_tokens"),
  };
  return Object.values(usage).some((item) => item !== undefined) ? usage : undefined;
}

function normalizeUnifiedParse(payload: unknown, params: ParseParams): UpstreamParseOutput | null {
  if (!payload || typeof payload !== "object") return null;
  const pages = (payload as { pages?: unknown }).pages;
  if (!Array.isArray(pages)) return null;

  const markdown = pages
    .map((page) => {
      if (!page || typeof page !== "object") return "";
      const p = page as { markdown?: unknown; text?: unknown; blocks?: unknown };
      if (typeof p.markdown === "string" && p.markdown) return p.markdown;
      if (typeof p.text === "string" && p.text) return p.text;
      if (Array.isArray(p.blocks)) {
        return p.blocks
          .map((block) =>
            block && typeof block === "object" && block.content && typeof block.content === "object"
              ? blockText(block.content as Record<string, unknown>)
              : "",
          )
          .filter(Boolean)
          .join("\n\n");
      }
      return "";
    })
    .filter(Boolean)
    .join("\n\n");
  if (!markdown) return null;

  const elements = attachAssets(
    pages.flatMap((page) =>
      page && typeof page === "object"
        ? normalizeBlocks((page as { blocks?: unknown }).blocks, (page as { size?: unknown }).size, params)
        : [],
    ),
    (payload as { assets?: unknown }).assets,
  );
  return {
    markdown,
    elements,
    usage: normalizeUsage((payload as { usage?: unknown }).usage),
    warnings: normalizeWarnings(payload),
  };
}

export async function parseWithUpstream(
  config: UpstreamConfig,
  input: {
    imageBase64: string;
    mimeType: string;
    params: ParseParams;
    signal: AbortSignal;
  },
): Promise<UpstreamParseOutput> {
  const response = await fetch(`${config.baseUrl}/parse`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      options: {
        output_format: "markdown",
        include_bounding_boxes: input.params.elements,
        include_images: true,
        table_format: input.params.tables ? input.params.tableFormat : "markdown",
      },
      ocr_options: {
        output_format: "markdown",
        include_bounding_boxes: input.params.elements,
        include_images: true,
        table_format: input.params.tables ? input.params.tableFormat : "markdown",
      },
      temperature: input.params.temperature,
      max_tokens: input.params.maxOutputTokens,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: buildUserPrompt(input.params) },
            { type: "image_url", image_url: { url: `data:${input.mimeType};base64,${input.imageBase64}` } },
          ],
        },
      ],
    }),
    signal: input.signal,
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    if (response.status === 401 || response.status === 403) {
      throw new UpstreamError("上游鉴权失败，请检查 API Key");
    }
    if (response.status === 503) {
      throw new UpstreamError(`上游模型不可用：${detail.slice(0, 200)}`, 503);
    }
    if (response.status === 429) {
      throw new UpstreamError("上游限流，请稍后重试", 503);
    }
    throw new UpstreamError(`上游返回 ${response.status}：${detail.slice(0, 200)}`);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new UpstreamError("上游返回的不是有效 JSON");
  }
  const output = normalizeUnifiedParse(payload, input.params);
  if (!output) throw new UpstreamError("上游返回的结构不符合统一 parse 约定");
  return output;
}
