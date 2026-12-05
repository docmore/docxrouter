"use client";

import { useState } from "react";

import { DocumentStage } from "@/components/doc/document-stage";
import { highlightJson } from "@/components/json-highlight";
import { MarkdownView } from "@/components/markdown-view";
import type { ExampleDoc } from "@/lib/examples";
import { ELEMENT_LABELS, type BBox, type ParseElement } from "@/lib/parse/types";
import { cn } from "@/lib/utils";

const VIEWS = [
  { id: "markdown", label: "参考正文" },
  { id: "elements", label: "元素清单" },
  { id: "json", label: "JSON" },
] as const;

type ViewId = (typeof VIEWS)[number]["id"];

interface ExampleViewerProps {
  example: ExampleDoc;
  elements: ParseElement[];
  markdown: string;
}

export function ExampleViewer({ example, elements, markdown }: ExampleViewerProps) {
  const [view, setView] = useState<ViewId>("markdown");
  const [boxes, setBoxes] = useState<Record<string, BBox>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overlay, setOverlay] = useState(true);

  const merged = elements.map((element) =>
    element.bbox || !boxes[element.id] ? element : { ...element, bbox: boxes[element.id] },
  );

  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
      <div className="lg:col-span-6">
        <div className="flex items-center justify-between border-b border-rule pb-3">
          <span className="eyebrow">合成示例文档</span>
          <button
            type="button"
            onClick={() => setOverlay((prev) => !prev)}
            aria-pressed={overlay}
            className="font-mono text-[11px] text-ink-3 hover:text-seal-hi"
          >
            {overlay ? "隐藏标注" : "显示标注"}
          </button>
        </div>
        <div className="mt-4 bg-paper-lo/60 p-4 sm:p-6">
          <DocumentStage
            source={{ kind: "example", example }}
            elements={merged}
            activeId={activeId}
            onActiveChange={setActiveId}
            overlay={overlay}
            onBoxesChange={(next) => setBoxes((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))}
          />
        </div>
      </div>

      <div className="lg:col-span-6">
        <div className="flex flex-wrap gap-1 border-b border-rule pb-3" role="tablist" aria-label="参考解析视图">
          {VIEWS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={view === item.id}
              onClick={() => setView(item.id)}
              className={cn(
                "rounded-[2px] border px-2.5 py-1 text-xs transition-colors",
                view === item.id ? "border-seal bg-seal text-white" : "border-rule text-ink-2 hover:text-ink",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="mt-4 border border-rule bg-paper-hi p-4 sm:p-5">
          {view === "markdown" ? (
            <div className="max-h-[640px] overflow-auto">
              <MarkdownView>{markdown}</MarkdownView>
            </div>
          ) : view === "elements" ? (
            <ol className="max-h-[640px] divide-y divide-rule overflow-auto">
              {merged.map((element) => (
                <li
                  key={element.id}
                  data-el-type={element.type}
                  onMouseEnter={() => setActiveId(element.id)}
                  onMouseLeave={() => setActiveId(null)}
                  className={cn(
                    "px-3 py-2.5 text-xs transition-colors",
                    activeId === element.id ? "bg-paper-lo" : "hover:bg-paper-lo/50",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] text-ink-3">{element.order}</span>
                    <span className="el-chip border px-1 py-0.5 font-mono text-[10px]">
                      {ELEMENT_LABELS[element.type]}
                    </span>
                    {element.bbox ? (
                      <span className="ml-auto font-mono text-[10px] text-ink-3">
                        [{element.bbox.map((value) => value.toFixed(3)).join(", ")}]
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 line-clamp-2 leading-relaxed text-ink-2">{element.text ?? element.latex ?? "—"}</p>
                </li>
              ))}
            </ol>
          ) : (
            <pre className="max-h-[640px] overflow-auto bg-night p-4 font-mono text-[11.5px] leading-[1.7] text-ink">
              <code>{highlightJson(JSON.stringify({ example: example.slug, markdown, elements: merged }, null, 2))}</code>
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
