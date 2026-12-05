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
