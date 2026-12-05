/**
 * 合成示例文档的版式描述。
 * 同一份 spec 同时驱动三件事：页面渲染（看起来像一张扫描件）、
 * 参考 Markdown、以及元素清单——保证「看到的」和「解析出的」严格一致。
 */
import {
  DEFAULT_PARSE_OPTIONS,
  type ElementType,
  type ParseElement,
  type ParseOptions,
} from "@/lib/parse/types";

export type TableStyle = "grid" | "three-line" | "borderless";

export interface ChartSeries {
  name: string;
  values: number[];
}

export type DocBlock =
  | { id: string; type: "header"; text: string }
  | { id: string; type: "title"; text: string }
  | { id: string; type: "subtitle"; text: string }
  | { id: string; type: "authors"; text: string }
  | { id: string; type: "heading"; text: string }
  | { id: string; type: "text"; text: string; indent?: boolean }
  | { id: string; type: "list"; items: string[]; ordered?: boolean }
  | {
      id: string;
      type: "table";
      columns: string[];
      rows: string[][];
      caption?: string;
      note?: string;
      style?: TableStyle;
    }
  | { id: string; type: "formula"; latex: string; label?: string }
  | {
      id: string;
      type: "chemical";
      reactants: string;
      products: string;
      above?: string;
      below?: string;
    }
  | {
      id: string;
      type: "chart";
      kind: "bar" | "line";
      categories: string[];
      series: ChartSeries[];
      caption: string;
      unit?: string;
    }
  | { id: string; type: "figure"; caption: string; variant: "photo" | "diagram" | "geometry" }
  | { id: string; type: "quote"; text: string; source?: string }
  | { id: string; type: "question"; number: string; text: string; options?: string[] }
  | { id: string; type: "handwriting"; text: string }
  | { id: string; type: "vertical-text"; text: string }
  | { id: string; type: "stamp"; text: string }
  | { id: string; type: "columns"; columns: DocBlock[][] }
  | { id: string; type: "footer"; text: string };

export type DocTheme = "paper" | "report" | "news" | "aged" | "notebook" | "exam" | "magazine";

export const DOC_THEME_CLASS: Record<DocTheme, string> = {
  paper: "doc-theme-paper",
  report: "doc-theme-report",
  news: "doc-theme-news",
  aged: "doc-theme-aged",
  notebook: "doc-theme-notebook",
  exam: "doc-theme-exam",
  magazine: "doc-theme-magazine",
};

export function flattenBlocks(blocks: DocBlock[]): DocBlock[] {
  return blocks.flatMap((block) => (block.type === "columns" ? block.columns.flatMap(flattenBlocks) : [block]));
}

function escapeCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\n/g, "<br>");
}

export function tableToMarkdown(columns: string[], rows: string[][]): string {
  const head = `| ${columns.map(escapeCell).join(" | ")} |`;
  const rule = `| ${columns.map(() => "---").join(" | ")} |`;
  const body = rows.map((row) => `| ${row.map(escapeCell).join(" | ")} |`);
  return [head, rule, ...body].join("\n");
}

export function tableToHtml(columns: string[], rows: string[][]): string {
  const th = columns.map((c) => `<th>${c}</th>`).join("");
  const tr = rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`).join("");
  return `<table><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table>`;
}

export function chemicalToText(block: Extract<DocBlock, { type: "chemical" }>): string {
  const conditions = [block.above, block.below].filter(Boolean).join("，");
  const arrow = conditions ? `—(${conditions})→` : "→";
  return `${block.reactants} ${arrow} ${block.products}`;
}

export function chartToTable(block: Extract<DocBlock, { type: "chart" }>): {
  columns: string[];
  rows: string[][];
} {
  return {
    columns: ["类别", ...block.series.map((s) => (block.unit ? `${s.name}（${block.unit}）` : s.name))],
    rows: block.categories.map((category, index) => [
      category,
      ...block.series.map((s) => String(s.values[index] ?? "")),
    ]),
  };
}

function blockToMarkdown(block: DocBlock, options: ParseOptions): string {
  switch (block.type) {
    case "header":
    case "footer":
      return "";
    case "title":
      return `# ${block.text}`;
    case "subtitle":
      return `**${block.text}**`;
    case "authors":
      return `*${block.text}*`;
    case "heading":
      return `## ${block.text}`;
    case "text":
      return block.text;
    case "list":
      return block.items
        .map((item, index) => (block.ordered ? `${index + 1}. ${item}` : `- ${item}`))
        .join("\n");
    case "table": {
      const parts: string[] = [];
      if (block.caption) parts.push(`*表：${block.caption}*`);
      parts.push(options.tables ? tableToMarkdown(block.columns, block.rows) : "（表格未结构化）");
      if (block.note) parts.push(`> 注：${block.note}`);
      return parts.join("\n\n");
    }
    case "formula":
      return options.formulas ? `$$\n${block.latex}\n$$` : "[公式]";
    case "chemical":
      return options.formulas ? `\`${chemicalToText(block)}\`` : "[化学方程式]";
    case "chart": {
      if (!options.tables) return `*图：${block.caption}*`;
      const table = chartToTable(block);
      return [`*图：${block.caption}*`, tableToMarkdown(table.columns, table.rows)].join("\n\n");
    }
    case "figure":
      return `*图：${block.caption}*`;
    case "quote":
      return block.source ? `> ${block.text}\n>\n> —— ${block.source}` : `> ${block.text}`;
    case "question": {
      const head = `**${block.number}** ${block.text}`;
      if (!block.options?.length) return head;
      const options = block.options.map((option) => `- ${option}`).join("\n");
      return `${head}\n${options}`;
    }
    case "handwriting":
    case "vertical-text":
      return block.text;
    case "stamp":
      return `【印章：${block.text}】`;
    case "columns":
      return block.columns
        .map((column) => column.map((child) => blockToMarkdown(child, options)).filter(Boolean).join("\n\n"))
        .join("\n\n");
  }
}

/** 由 spec 生成参考 Markdown（页眉、页脚不进入正文） */
export function docSpecToMarkdown(blocks: DocBlock[], options: ParseOptions = DEFAULT_PARSE_OPTIONS): string {
  return blocks
    .map((block) => blockToMarkdown(block, options))
    .filter(Boolean)
    .join("\n\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const ELEMENT_TYPE_MAP: Record<Exclude<DocBlock["type"], "columns">, ElementType> = {
  header: "header",
  title: "title",
  subtitle: "title",
  authors: "text",
  heading: "title",
  text: "text",
  list: "list",
  table: "table",
  formula: "formula",
  chemical: "chemical",
  chart: "chart",
  figure: "figure",
  quote: "text",
  question: "text",
  handwriting: "handwriting",
  "vertical-text": "vertical-text",
  stamp: "stamp",
  footer: "footer",
};

function blockToElement(block: DocBlock): Omit<ParseElement, "order"> {
  const base = { id: block.id, type: ELEMENT_TYPE_MAP[block.type as Exclude<DocBlock["type"], "columns">] };
  switch (block.type) {
    case "table":
      return {
        ...base,
        text: block.caption ?? `表格 ${block.rows.length} 行 × ${block.columns.length} 列`,
        html: tableToHtml(block.columns, block.rows),
        data: { columns: block.columns, rows: block.rows },
      };
    case "formula":
      return { ...base, text: block.label ? `公式 ${block.label}` : "公式", latex: block.latex };
    case "chemical":
      return { ...base, text: chemicalToText(block) };
    case "chart": {
      const table = chartToTable(block);
      return { ...base, text: block.caption, data: table };
    }
    case "figure":
      return { ...base, text: block.caption };
    case "list":
      return { ...base, text: block.items.join("；") };
    case "question":
      return { ...base, text: [block.number, block.text, ...(block.options ?? [])].join(" ") };
    case "quote":
      return { ...base, text: block.source ? `${block.text} —— ${block.source}` : block.text };
    case "columns":
      throw new Error("columns 不是叶子块");
    default:
      return { ...base, text: block.text };
  }
}

/** 由 spec 生成元素清单（坐标在浏览器端实测后回填） */
export function docSpecToElements(blocks: DocBlock[], options: ParseOptions = DEFAULT_PARSE_OPTIONS): ParseElement[] {
  if (!options.elements) return [];
  return flattenBlocks(blocks).map((block, index) => ({ ...blockToElement(block), order: index + 1 }));
}
