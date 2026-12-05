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

/** 渲染解析结果的 Markdown：GFM 表格 + LaTeX 公式；不解析原始 HTML */
export function MarkdownView({ children, className }: MarkdownViewProps) {
  return (
    <div className={cn("md", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
