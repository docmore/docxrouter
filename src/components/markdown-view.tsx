"use client";

import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

import { cn } from "@/lib/utils";

interface MarkdownViewProps {
  children: string;
  className?: string;
}

/** remark-math 只认 $ 美元符，把 OCR 上游惯用的 \( \) / \[ \] 转成它认识的定界符 */
function normalizeMathDelimiters(value: string): string {
  return value
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, formula: string) => "\n\n$$" + formula + "$$\n\n")
    .replace(/\\\(([^\n]*?)\\\)/g, (_, formula: string) => "$" + formula + "$");
}

/** 渲染解析结果的 Markdown：GFM 表格 + LaTeX 公式；不解析原始 HTML */
export function MarkdownView({ children, className }: MarkdownViewProps) {
  const source = normalizeMathDelimiters(children);
  return (
    <div className={cn("md", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
        {source}
      </ReactMarkdown>
    </div>
  );
}
