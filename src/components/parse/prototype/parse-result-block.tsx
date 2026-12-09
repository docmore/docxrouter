"use client";

import Image from "next/image";
import { Copy, ImageIcon, Sigma, Table2 } from "lucide-react";
import { toast } from "sonner";

import { LatexView } from "@/components/latex-view";
import { MarkdownView } from "@/components/markdown-view";
import { Badge } from "@/components/ui/badge";
import { ELEMENT_LABELS, type BBox, type ParseElement } from "@/lib/parse/types";
import { cn } from "@/lib/utils";

interface ParseResultBlockProps {
  element: ParseElement;
  index: number;
  page: number;
  active: boolean;
  hovered: boolean;
  uploadUrl?: string;
  onActivate: () => void;
  onHover: () => void;
  onLeave: () => void;
}

function DataTable({ data }: { data: NonNullable<ParseElement["data"]> }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-rule-strong bg-paper-lo">
            {data.columns.map((column, index) => (
              <th key={index} className="px-2 py-1.5 font-medium">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {data.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="px-2 py-1.5 text-ink-2">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ImageCrop({ url, bbox, alt }: { url: string; bbox?: BBox; alt: string }) {
  const [x, y, width, height] = bbox ?? [0, 0, 1, 1];
  const w = Math.max(0.001, width);
  const h = Math.max(0.001, height);

  return (
    <div className="h-32 w-full overflow-hidden rounded-md border border-rule bg-paper">
      <div
        role="img"
        aria-label={alt}
        className="h-full w-full"
        style={{
          backgroundImage: `url(${url})`,
          backgroundSize: `${100 / w}% ${100 / h}%`,
          backgroundPosition: `${(-x / w) * 100}% ${(-y / h) * 100}%`,
          backgroundRepeat: "no-repeat",
        }}
      />
    </div>
  );
}

function blockCopyText(element: ParseElement): string {
  if (element.latex) return element.latex;
  if (element.text) return element.text;
  if (element.data) {
    return [element.data.columns.join("\t"), ...element.data.rows.map((row) => row.join("\t"))].join("\n");
  }
  return "";
}

export function ParseResultBlock({
  element,
  index,
  page,
  active,
  hovered,
  uploadUrl,
  onActivate,
  onHover,
  onLeave,
}: ParseResultBlockProps) {
  const copyText = blockCopyText(element);
  const label = ELEMENT_LABELS[element.type] ?? element.type;

  return (
    <article
      data-block-id={element.id}
      data-active={active ? "true" : "false"}
      data-hovered={hovered ? "true" : "false"}
      role="button"
      tabIndex={0}
      aria-label={`第 ${index} 个结果区块：${label}`}
      onMouseEnter={onHover}
      onMouseLeave={onLeave}
      onClick={onActivate}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onActivate();
        }
      }}
      className={cn(
        "group/result relative cursor-pointer rounded-lg border bg-paper-hi px-3 py-2.5 transition-all outline-none",
        active
          ? "border-seal/50 bg-seal-soft/50 shadow-[inset_3px_0_0_var(--seal)]"
          : hovered
            ? "border-rule-strong bg-paper-lo/50"
            : "border-rule hover:border-rule-strong hover:bg-paper-lo/30",
        "focus-visible:border-seal focus-visible:ring-3 focus-visible:ring-seal/15",
      )}
    >
      <header className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "grid size-5 shrink-0 place-items-center rounded-[4px] font-mono text-[10px]",
              active ? "bg-seal text-white" : "bg-paper-deep text-ink-2",
            )}
          >
            {index}
          </span>
          <span className={cn("font-mono text-[11px]", active ? "text-seal-hi" : "text-ink-2")}>
            {element.type}
          </span>
          <span className={cn("truncate text-[11px]", active ? "text-seal-hi" : "text-ink-3")}>{label}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="font-mono text-[10px] text-ink-3">
            第 {page} 页 · 区块 {index}
          </span>
          <Badge
            variant="outline"
            className="h-4 rounded-[3px] border-oxide/30 bg-oxide/10 px-1.5 font-mono text-[9px] text-oxide"
          >
            成功
          </Badge>
          {copyText ? (
            <button
              type="button"
              aria-label="复制区块内容"
              onClick={(event) => {
                event.stopPropagation();
                void navigator.clipboard
                  .writeText(copyText)
                  .then(() => toast.success("已复制区块内容"))
                  .catch(() => toast.error("复制失败"));
              }}
              className="rounded p-1 text-ink-3 opacity-0 transition-opacity hover:bg-paper-deep hover:text-ink group-hover/result:opacity-100 focus-visible:opacity-100"
            >
              <Copy className="size-3" />
            </button>
          ) : null}
        </div>
      </header>

      <div className="mt-2 min-w-0 text-sm leading-relaxed text-ink-2">
        {element.type === "table" && element.data ? (
          <DataTable data={element.data} />
        ) : element.type === "formula" || element.type === "chemical" ? (
          element.latex ? (
            <div className="space-y-2">
              <div className="overflow-x-auto rounded-md border border-rule bg-paper p-3">
                <LatexView latex={element.latex} />
              </div>
              <pre className="overflow-x-auto rounded-md bg-paper-lo p-2 font-mono text-[10px] text-ink-3">
                {element.latex}
              </pre>
            </div>
          ) : (
            <p className="flex items-center gap-1.5 font-mono text-xs text-ink-3">
              <Sigma className="size-3.5" />
              {element.text || "公式区域"}
            </p>
          )
        ) : element.type === "figure" || element.type === "chart" ? (
          element.imageUrl ? (
            <div className="relative h-32 w-full overflow-hidden rounded-md border border-rule bg-paper">
              <Image
                src={element.imageUrl}
                alt={element.text || label}
                fill
                unoptimized
                className="object-contain"
                loading="lazy"
              />
            </div>
          ) : uploadUrl && element.bbox ? (
            <ImageCrop url={uploadUrl} bbox={element.bbox} alt={`${label}区域`} />
          ) : (
            <div className="grid min-h-20 place-items-center rounded-md border border-dashed border-rule-strong bg-paper-lo/60 px-3 py-4 text-center">
              <div>
                {element.type === "chart" ? (
                  <Table2 className="mx-auto size-5 text-ink-3" />
                ) : (
                  <ImageIcon className="mx-auto size-5 text-ink-3" />
                )}
                <p className="mt-1 text-[11px] text-ink-3">
                  {element.text || `${label}区域`} · 坐标 {element.bbox ? "已返回" : "未返回"}
                </p>
              </div>
            </div>
          )
        ) : element.text ? (
          <MarkdownView className="text-[13px] leading-relaxed">{element.text}</MarkdownView>
        ) : (
          <p className="font-mono text-[11px] text-ink-3">该区块没有可展示文本。</p>
        )}
      </div>
    </article>
  );
}
