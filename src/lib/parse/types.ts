import type { ModelId } from "@/lib/models";

export const ELEMENT_TYPES = [
  "title",
  "text",
  "list",
  "table",
  "formula",
  "chemical",
  "chart",
  "figure",
  "caption",
  "header",
  "footer",
  "stamp",
  "handwriting",
  "vertical-text",
] as const;

export type ElementType = (typeof ELEMENT_TYPES)[number];

export const ELEMENT_LABELS: Record<ElementType, string> = {
  title: "标题",
  text: "文本",
  list: "列表",
  table: "表格",
  formula: "公式",
  chemical: "化学式",
  chart: "图表",
  figure: "图片",
  caption: "图注",
  header: "页眉",
  footer: "页脚",
  stamp: "印章",
  handwriting: "手写",
  "vertical-text": "竖排",
};

/** 归一化坐标 [x, y, w, h]，取值 0–1 */
export type BBox = [number, number, number, number];

export interface ParseElement {
  id: string;
  type: ElementType;
  /** 阅读顺序，从 1 开始 */
  order: number;
  /** 示例文档在浏览器端按版式实测后回填 */
  bbox?: BBox;
  text?: string;
  latex?: string;
  /** 表格的结构化 HTML */
  html?: string;
  /** 图表的数据 */
  data?: { columns: string[]; rows: string[][] };
  /** 上游抠图地址（figure / chart / stamp，来自 unified parse 的 assets[]） */
  imageUrl?: string;
  confidence?: number;
}

export interface ParseOptions {
  /** 返回元素级坐标 */
  elements: boolean;
  /** 公式转 LaTeX */
  formulas: boolean;
  /** 表格结构化 */
  tables: boolean;
}

export const DEFAULT_PARSE_OPTIONS: ParseOptions = {
  elements: true,
  formulas: true,
  tables: true,
};

export interface ParseParams extends ParseOptions {
  /** 表格输出格式；上游可通过 table_format 识别 */
  tableFormat: "html" | "markdown";
  /** 追加到默认解析指令后的自定义要求 */
  prompt: string;
  /** 采样温度，0–1 */
  temperature: number;
  /** 最大输出 token 数，256–8192 */
  maxOutputTokens: number;
}

export const DEFAULT_PARSE_PARAMS: ParseParams = {
  ...DEFAULT_PARSE_OPTIONS,
  tableFormat: "html",
  prompt: "",
  temperature: 0,
  maxOutputTokens: 4096,
};

export interface ParseDocumentInfo {
  filename: string;
  mimeType: string;
  /** 上传图片的像素尺寸；示例文档在浏览器端实测后回填 */
  width?: number;
  height?: number;
  sizeBytes?: number;
  page: number;
  pages: number;
}

export interface ParseStats {
  elements: number;
  tables: number;
  formulas: number;
  figures: number;
  characters: number;
}

export interface ParseUsage {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

/** 所有模型共用的返回结构 */
export interface UnifiedParseResult {
  requestId: string;
  model: ModelId;
  modelName: string;
  /** live：命中真实上游；demo：演示引擎 */
  mode: "live" | "demo";
  source: "upload" | "example";
  exampleSlug?: string;
  createdAt: string;
  /** 路由侧耗时（毫秒），不含上游模型推理时间以外的排队等待 */
  durationMs: number;
  document: ParseDocumentInfo;
  markdown: string;
  elements: ParseElement[];
  stats: ParseStats;
  usage?: ParseUsage;
  /** 本次解析实际使用的参数；旧客户端可忽略 */
  params?: ParseParams;
  warnings: string[];
}

export function isElementType(value: unknown): value is ElementType {
  return typeof value === "string" && (ELEMENT_TYPES as readonly string[]).includes(value);
}

export function computeStats(elements: ParseElement[], markdown: string): ParseStats {
  return {
    elements: elements.length,
    tables: elements.filter((el) => el.type === "table").length,
    formulas: elements.filter((el) => el.type === "formula" || el.type === "chemical").length,
    figures: elements.filter((el) => el.type === "figure" || el.type === "chart").length,
    characters: markdown.replace(/\s/g, "").length,
  };
}

export function normalizeParseOptions(value: unknown): ParseOptions {
  if (!value || typeof value !== "object") return { ...DEFAULT_PARSE_OPTIONS };
  const raw = value as Partial<Record<keyof ParseOptions, unknown>>;
  return {
    elements: raw.elements === undefined ? DEFAULT_PARSE_OPTIONS.elements : Boolean(raw.elements),
    formulas: raw.formulas === undefined ? DEFAULT_PARSE_OPTIONS.formulas : Boolean(raw.formulas),
    tables: raw.tables === undefined ? DEFAULT_PARSE_OPTIONS.tables : Boolean(raw.tables),
  };
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

/** 把客户端提交的未知参数收敛为可信的 ParseParams，缺失或非法值回退默认值 */
export function normalizeParseParams(value: unknown): ParseParams {
  const options = normalizeParseOptions(value);
  if (!value || typeof value !== "object") return { ...DEFAULT_PARSE_PARAMS, ...options };

  const raw = value as Partial<Record<keyof ParseParams, unknown>>;
  const prompt = typeof raw.prompt === "string" ? raw.prompt.trim().slice(0, 2000) : DEFAULT_PARSE_PARAMS.prompt;
  const tableFormat = raw.tableFormat === "markdown" ? "markdown" : raw.tableFormat === "html" ? "html" : DEFAULT_PARSE_PARAMS.tableFormat;
  const temperature = clampNumber(raw.temperature, 0, 1, DEFAULT_PARSE_PARAMS.temperature);
  const maxOutputTokens = Math.round(
    clampNumber(raw.maxOutputTokens, 256, 8192, DEFAULT_PARSE_PARAMS.maxOutputTokens),
  );

  return {
    ...options,
    tableFormat,
    prompt,
    temperature,
    maxOutputTokens,
  };
}
