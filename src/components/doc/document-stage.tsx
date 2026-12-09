"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { DocSpecRenderer } from "@/components/doc/doc-spec-renderer";
import type { ExampleDoc } from "@/lib/examples";
import { ELEMENT_LABELS, type BBox, type ParseElement } from "@/lib/parse/types";
import { cn } from "@/lib/utils";

export type StageSource =
  | { kind: "upload"; url: string; alt: string }
  | { kind: "example"; example: ExampleDoc };

interface DocumentStageProps {
  source: StageSource;
  elements: ParseElement[];
  activeId?: string | null;
  hoveredId?: string | null;
  onElementHover?: (id: string | null) => void;
  onElementActivate?: (id: string) => void;
  onActiveChange?: (id: string | null) => void;
  /** 是否叠加元素框 */
  overlay?: boolean;
  /** 示例文档实测出的坐标回传，用于补全 JSON 视图 */
  onBoxesChange?: (boxes: Record<string, BBox>) => void;
  className?: string;
}

function round4(value: number) {
  return Math.round(value * 10000) / 10000;
}

export function DocumentStage({
  source,
  elements,
  activeId = null,
  hoveredId = null,
  onElementHover,
  onElementActivate,
  onActiveChange,
  overlay = true,
  onBoxesChange,
  className,
}: DocumentStageProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState<Record<string, BBox>>({});
  const callbackRef = useRef(onBoxesChange);
  useEffect(() => {
    callbackRef.current = onBoxesChange;
  }, [onBoxesChange]);

  // source 每次渲染都是新对象，effect 依赖稳定的 slug，避免反复重建 ResizeObserver
  const exampleSlug = source.kind === "example" ? source.example.slug : null;

  useLayoutEffect(() => {
    if (!exampleSlug) return;
    const frame = frameRef.current;
    const sheet = frame?.querySelector<HTMLElement>(".doc-sheet");
    if (!frame || !sheet) return;

    const measure = () => {
      const base = sheet.getBoundingClientRect();
      if (!base.width || !base.height) return;
      const next: Record<string, BBox> = {};
      sheet.querySelectorAll<HTMLElement>("[data-el-id]").forEach((node) => {
        const id = node.dataset.elId;
        if (!id) return;
        const rect = node.getBoundingClientRect();
        next[id] = [
          round4((rect.left - base.left) / base.width),
          round4((rect.top - base.top) / base.height),
          round4(rect.width / base.width),
          round4(rect.height / base.height),
        ];
      });
      setMeasured((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
      callbackRef.current?.(next);
    };

    // ResizeObserver 在 observe 后会立即回调一次，无需在 effect 内同步 setState
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    void document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [exampleSlug]);

  const boxes = elements.flatMap((element) => {
    const bbox = element.bbox ?? measured[element.id];
    return bbox ? [{ element, bbox }] : [];
  });

  return (
    <div ref={frameRef} className={cn("relative", className)}>
      {source.kind === "upload" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={source.url} alt={source.alt} className="block h-auto w-full" />
      ) : (
        <DocSpecRenderer blocks={source.example.spec} theme={source.example.theme} />
      )}

      {overlay ? (
        <div className="pointer-events-none absolute inset-0">
          {boxes.map(({ element, bbox }) => (
            <div
              key={element.id}
              data-block-id={element.id}
              data-el-type={element.type}
              data-active={activeId === element.id ? "true" : "false"}
              data-hovered={hoveredId === element.id ? "true" : "false"}
              role="button"
              tabIndex={0}
              aria-label={`${element.order}: ${ELEMENT_LABELS[element.type]}`}
              className="el-box pointer-events-auto cursor-pointer"
              style={{
                left: `${bbox[0] * 100}%`,
                top: `${bbox[1] * 100}%`,
                width: `${bbox[2] * 100}%`,
                height: `${bbox[3] * 100}%`,
              }}
              onMouseEnter={() => {
                onElementHover?.(element.id);
                onActiveChange?.(element.id);
              }}
              onMouseLeave={() => {
                onElementHover?.(null);
                onActiveChange?.(null);
              }}
              onClick={() => onElementActivate?.(element.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onElementActivate?.(element.id);
                }
              }}
            >
              <span className="absolute -top-[15px] left-[-1.5px] bg-[var(--el-color)] px-1 font-mono text-[9px] leading-[14px] text-white">
                {element.order}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
