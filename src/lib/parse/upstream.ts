/**
 * 模型上游适配器：OpenAI 兼容的 /chat/completions 视觉接口。
 * 四个模型共用同一套提示词与返回结构，差异只在 BASE_URL / API_KEY / MODEL。
 */
import type { UpstreamConfig } from "@/lib/parse/config";
import {
  isElementType,
  type BBox,
  type ParseElement,
  type ParseOptions,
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

const SYSTEM_PROMPT = `你是一个文档图像解析引擎。请解析用户提供的文档图像，并且只输出一个 JSON 对象，不要输出解释文字，也不要使用代码块标记。

JSON 结构：
{
  "markdown": "整页内容的 Markdown，保留阅读顺序；表格使用 GFM 表格；数学公式使用 $$ 包裹的 LaTeX；化学方程式使用行内代码",
  "elements": [
    {
      "type": "title | text | list | table | formula | chemical | chart | figure | caption | header | footer | stamp | handwriting | vertical-text",
      "bbox": [x, y, w, h],
      "text": "该元素的文本内容",
      "latex": "公式的 LaTeX（仅 formula）",
      "data": { "columns": ["列名"], "rows": [["单元格"]] }
    }
  ]
}

要求：
- bbox 是归一化坐标 [x, y, w, h]，取值 0 到 1，表示元素在图像中的位置与大小。
- elements 按阅读顺序排列，多栏版面先栏后行。
- data 用于 table 与 chart：表格给出表头与各行单元格，图表给出读出的数据。
- 无法辨认的内容不要编造。`;

export interface UpstreamParseOutput {
  markdown: string;
  elements: ParseElement[];
  usage?: ParseUsage;
}

function buildUserPrompt(options: ParseOptions): string {
  const notes = ["请解析这张文档图像。"];
  if (!options.elements) notes.push("不需要返回元素坐标，elements 返回空数组。");
  if (!options.formulas) notes.push("公式与化学方程式保留为纯文本，不要转成 LaTeX。");
  if (!options.tables) notes.push("表格保留为纯文本，不要转成结构化表格。");
  return notes.join("");
}

function toBBox(value: unknown): BBox | undefined {
  if (!Array.isArray(value) || value.length !== 4) return undefined;
  const numbers = value.map((item) => Number(item));
  if (numbers.some((n) => !Number.isFinite(n))) return undefined;
  return numbers.map((n) => Math.min(1, Math.max(0, n))) as BBox;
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

function normalizeElements(value: unknown): ParseElement[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((raw, index) => {
    if (!raw || typeof raw !== "object") return [];
    const item = raw as Record<string, unknown>;
    const element: ParseElement = {
      id: `el-${index + 1}`,
      type: isElementType(item.type) ? item.type : "text",
      order: index + 1,
    };
    const bbox = toBBox(item.bbox);
    if (bbox) element.bbox = bbox;
    if (typeof item.text === "string" && item.text) element.text = item.text;
    if (typeof item.latex === "string" && item.latex) element.latex = item.latex;
    const data = toData(item.data) ?? (typeof item.html === "string" ? tableHtmlToData(item.html) : undefined);
    if (data) element.data = data;
    if (typeof item.confidence === "number") element.confidence = item.confidence;
    return [element];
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

function extractJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        // 落到下方统一报错
      }
    }
    throw new UpstreamError("上游返回的内容不是有效 JSON");
  }
}

function extractContent(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || !choices.length) return "";
  const content = (choices[0] as { message?: { content?: unknown } })?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) =>
        part && typeof part === "object" && typeof (part as { text?: unknown }).text === "string"
          ? (part as { text: string }).text
          : "",
      )
      .join("");
  }
  return "";
}

export async function parseWithUpstream(
  config: UpstreamConfig,
  input: {
    imageBase64: string;
    mimeType: string;
    options: ParseOptions;
    signal: AbortSignal;
  },
): Promise<UpstreamParseOutput> {
  const response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: [
            { type: "text", text: buildUserPrompt(input.options) },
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
    if (response.status === 429) {
      throw new UpstreamError("上游限流，请稍后重试", 503);
    }
    throw new UpstreamError(`上游返回 ${response.status}：${detail.slice(0, 200)}`);
  }

  const payload: unknown = await response.json();
  const text = extractContent(payload);
  if (!text) throw new UpstreamError("上游未返回解析内容");

  const parsed = extractJson(text);
  if (!parsed || typeof parsed !== "object") throw new UpstreamError("上游返回的结构不符合约定");
  const record = parsed as { markdown?: unknown; elements?: unknown };
  if (typeof record.markdown !== "string") throw new UpstreamError("上游返回的结构缺少 markdown 字段");

  return {
    markdown: record.markdown,
    elements: normalizeElements(record.elements),
    usage: normalizeUsage((payload as { usage?: unknown }).usage),
  };
}
