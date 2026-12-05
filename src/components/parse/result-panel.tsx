"use client";

import { Copy, Download, FileJson, Loader2, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { DocumentStage, type StageSource } from "@/components/doc/document-stage";
import { highlightJson } from "@/components/json-highlight";
import { LatexView } from "@/components/latex-view";
import { MarkdownView } from "@/components/markdown-view";
import type { BBox, ResultView, Run, SourceState } from "@/components/parse/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MODEL_MAP } from "@/lib/models";
import { ELEMENT_LABELS, type ParseElement } from "@/lib/parse/types";
import { cn } from "@/lib/utils";

function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function DataTable({ data }: { data: NonNullable<ParseElement["data"]> }) {
  return (
    <div className="md overflow-x-auto">
      <table>
        <thead>
          <tr>
            {data.columns.map((column, index) => (
              <th key={index}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EmptyNote({ children }: { children: React.ReactNode }) {
  return <p className="py-8 text-center text-sm text-ink-3">{children}</p>;
}

interface ResultPanelProps {
  run: Run;
  view: ResultView;
  raw: boolean;
  source: SourceState;
  boxes: Record<string, BBox>;
  onBoxesChange: (boxes: Record<string, BBox>) => void;
  compact: boolean;
}

export function ResultPanel({
  run,
  view,
  raw,
  source,
  boxes,
  onBoxesChange,
  compact,
}: ResultPanelProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const model = MODEL_MAP[run.modelId];
  const result = run.result;

  const merged = useMemo(() => {
    if (!result) return null;
    return {
      ...result,
      elements: result.elements.map((element) =>
        element.bbox || !boxes[element.id] ? element : { ...element, bbox: boxes[element.id] },
      ),
    };
  }, [result, boxes]);

  const stageSource: StageSource | null =
    source.kind === "upload"
      ? { kind: "upload", url: source.url, alt: source.name }
      : source.kind === "example"
        ? { kind: "example", example: source.example }
        : null;

  const baseName = result ? result.document.filename.replace(/\.[^.]+$/, "") : model.id;

  async function copyMarkdown() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.markdown);
      toast.success(`已复制 ${model.name} 的 Markdown`);
    } catch {
      toast.error("复制失败，请手动选择文本");
    }
  }

  return (
    <article className="flex min-w-0 flex-col border border-rule bg-paper-hi">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-4 py-3">
        <div className="flex items-center gap-2">
          <h3 className="font-serif text-base font-bold">{model.name}</h3>
          {result ? (
            <Badge
              variant="outline"
              className={cn(
                "rounded-[2px] font-mono text-[10px]",
                result.mode === "live" ? "border-oxide/50 bg-oxide/10 text-oxide" : "text-ink-3",
              )}
            >
              {result.mode === "live" ? "实时推理" : "演示"}
            </Badge>
          ) : null}
        </div>
        {result ? (
          <div className="flex items-center gap-0.5">
            <Button variant="ghost" size="icon-xs" onClick={copyMarkdown} aria-label="复制 Markdown">
              <Copy className="size-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => download(`${baseName}-${model.id}.md`, result.markdown, "text/markdown;charset=utf-8")}
              aria-label="下载 Markdown"
            >
              <Download className="size-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() =>
                download(`${baseName}-${model.id}.json`, JSON.stringify(merged, null, 2), "application/json")
              }
              aria-label="下载 JSON"
            >
              <FileJson className="size-3.5" />
            </Button>
          </div>
        ) : null}
      </header>

      {result ? (
        <div className="flex flex-wrap gap-x-4 gap-y-1 border-b border-rule px-4 py-2 font-mono text-[11px] text-ink-3">
          <span>耗时 {result.durationMs} ms</span>
          <span>元素 {result.stats.elements}</span>
          <span>表格 {result.stats.tables}</span>
          <span>公式 {result.stats.formulas}</span>
          <span>图表 {result.stats.figures}</span>
          <span>字符 {result.stats.characters}</span>
          {result.usage?.totalTokens ? <span>tokens {result.usage.totalTokens}</span> : null}
        </div>
      ) : null}

      {result?.warnings.length ? (
        <ul className="border-b border-rule bg-paper-lo/70 px-4 py-2.5 text-xs leading-relaxed text-ink-2">
          {result.warnings.map((warning) => (
            <li key={warning} className="flex gap-2">
              <span className="mt-1.5 size-1 shrink-0 bg-seal" />
              {warning}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="min-w-0 p-4">
        {run.status === "loading" ? (
          <div className="space-y-3" aria-live="polite">
            <div className="flex items-center gap-2 font-mono text-[11px] text-ink-3">
              <Loader2 className="size-3.5 animate-spin text-seal" />
              正在解析…
            </div>
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : run.status === "error" || !result || !merged ? (
          <div className="flex items-start gap-2.5 border border-seal/40 bg-seal-soft p-4 text-sm text-seal-hi">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            <span>{run.error ?? "解析失败"}</span>
          </div>
        ) : view === "markdown" ? (
          raw ? (
            <pre className="max-h-[560px] overflow-auto bg-night p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-ink">
              <code>{result.markdown}</code>
            </pre>
          ) : (
            <div className="max-h-[560px] overflow-auto">
              <MarkdownView>{result.markdown}</MarkdownView>
            </div>
          )
        ) : view === "json" ? (
          <pre className="max-h-[560px] overflow-auto bg-night p-4 font-mono text-[11.5px] leading-[1.7] text-ink">
            <code>{highlightJson(JSON.stringify(merged, null, 2))}</code>
          </pre>
        ) : view === "elements" ? (
          result.elements.length === 0 ? (
            <EmptyNote>本次解析未返回元素坐标。</EmptyNote>
          ) : (
            <div className={cn("grid gap-4", !compact && "xl:grid-cols-12")}>
              <div className={cn(!compact && "xl:col-span-7")}>
                {stageSource ? (
                  <DocumentStage
                    key={stageSource.kind === "upload" ? stageSource.url : stageSource.example.slug}
                    source={stageSource}
                    elements={merged.elements}
                    activeId={activeId}
                    onActiveChange={setActiveId}
                    onBoxesChange={onBoxesChange}
                  />
                ) : null}
              </div>
              <ol
                className={cn(
                  "divide-y divide-rule overflow-y-auto border border-rule",
                  compact ? "max-h-64" : "max-h-[560px] xl:col-span-5",
                )}
              >
                {merged.elements.map((element) => (
                  <li
                    key={element.id}
                    data-el-type={element.type}
                    onMouseEnter={() => setActiveId(element.id)}
                    onMouseLeave={() => setActiveId(null)}
                    className={cn(
                      "px-3 py-2 text-xs transition-colors",
                      activeId === element.id ? "bg-paper-lo" : "hover:bg-paper-lo/50",
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-ink-3">{element.order}</span>
                      <span className="el-chip border px-1 py-0.5 font-mono text-[10px]">
                        {ELEMENT_LABELS[element.type]}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 leading-relaxed text-ink-2">
                      {element.text ?? element.latex ?? "—"}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          )
        ) : view === "tables" ? (
          result.elements.filter((element) => element.type === "table").length === 0 ? (
            <EmptyNote>本次解析未返回表格。</EmptyNote>
          ) : (
            <div className="space-y-6">
              {result.elements
                .filter((element) => element.type === "table")
                .map((element) => (
                  <figure key={element.id}>
                    <figcaption className="eyebrow mb-2">{element.text ?? "表格"}</figcaption>
                    {element.data ? (
                      <DataTable data={element.data} />
                    ) : (
                      <p className="text-xs text-ink-3">该表格没有结构化数据，正文中的表格见「结构化正文」。</p>
                    )}
                  </figure>
                ))}
            </div>
          )
        ) : result.elements.filter((element) => element.type === "formula" || element.type === "chemical")
            .length === 0 ? (
          <EmptyNote>本次解析未返回公式。</EmptyNote>
        ) : (
          <div className="space-y-5">
            {result.elements
              .filter((element) => element.type === "formula" || element.type === "chemical")
              .map((element) => (
                <figure key={element.id} className="border border-rule bg-paper p-3">
                  <figcaption className="eyebrow mb-2">{ELEMENT_LABELS[element.type]}</figcaption>
                  {element.latex ? (
                    <>
                      <div className="md overflow-x-auto">
                        <LatexView latex={element.latex} />
                      </div>
                      <pre className="mt-2 overflow-x-auto bg-night p-3 font-mono text-[11px] text-ink">
                        <code>{element.latex}</code>
                      </pre>
                    </>
                  ) : (
                    <p className="font-mono text-sm">{element.text ?? "—"}</p>
                  )}
                </figure>
              ))}
          </div>
        )}
      </div>
    </article>
  );
}
