"use client";

import { Upload, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { DocSpecRenderer } from "@/components/doc/doc-spec-renderer";
import type { SourceState } from "@/components/parse/types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EXAMPLES, type ExampleDoc } from "@/lib/examples";
import { formatBytes, isAcceptedImageType, MAX_UPLOAD_BYTES } from "@/lib/parse/limits";
import { SCENARIO_MAP } from "@/lib/scenarios";
import { cn } from "@/lib/utils";

interface SourcePickerProps {
  source: SourceState;
  defaultTab: "upload" | "example";
  onSelectUpload: (file: File) => void;
  onSelectExample: (example: ExampleDoc) => void;
  onClear: () => void;
}

export function SourcePicker({
  source,
  defaultTab,
  onSelectUpload,
  onSelectExample,
  onClear,
}: SourcePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accept = useCallback(
    (file: File | undefined) => {
      if (!file) return;
      if (!isAcceptedImageType(file.type)) {
        setError("仅支持 PNG、JPEG、WebP、GIF 图片");
        return;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        setError("图片大小不能超过 4 MB");
        return;
      }
      setError(null);
      onSelectUpload(file);
    },
    [onSelectUpload],
  );

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const file = event.clipboardData?.files?.[0];
      if (file) accept(file);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [accept]);

  return (
    <section className="border border-rule bg-paper-hi">
      <header className="flex items-center justify-between border-b border-rule px-4 py-3">
        <h2 className="eyebrow">01 · 文档来源</h2>
        {source.kind !== "none" ? (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 font-mono text-[11px] text-ink-3 hover:text-seal-hi"
          >
            <X className="size-3" />
            清除
          </button>
        ) : null}
      </header>

      <Tabs defaultValue={defaultTab} className="gap-0">
        <TabsList variant="line" className="w-full justify-start border-b border-rule px-2">
          <TabsTrigger value="upload" className="flex-none px-3">
            上传图片
          </TabsTrigger>
          <TabsTrigger value="example" className="flex-none px-3">
            示例文档
          </TabsTrigger>
        </TabsList>

        <TabsContent value="upload" className="p-4">
          {source.kind === "upload" ? (
            <div className="flex gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={source.url}
                alt={source.name}
                className="h-24 w-20 shrink-0 border border-rule bg-paper-lo object-cover object-top"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{source.name}</p>
                <p className="mt-1 font-mono text-[11px] text-ink-3">{formatBytes(source.size)}</p>
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="mt-3 font-mono text-[11px] text-seal-hi hover:underline"
                >
                  更换图片
                </button>
              </div>
            </div>
          ) : (
            <div
              role="button"
              tabIndex={0}
              onClick={() => inputRef.current?.click()}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  inputRef.current?.click();
                }
              }}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                accept(event.dataTransfer.files?.[0]);
              }}
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center border border-dashed px-4 py-8 text-center transition-colors",
                dragging ? "border-seal bg-seal-soft" : "border-rule-strong bg-paper hover:bg-paper-lo/60",
              )}
            >
              <Upload className="size-5 text-ink-3" />
              <p className="mt-2 text-sm font-medium">拖入图片，或点击选择文件</p>
              <p className="mt-1 font-mono text-[11px] text-ink-3">
                PNG · JPEG · WebP · GIF · ≤ 4 MB · 可直接粘贴截图
              </p>
            </div>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="sr-only"
            onChange={(event) => accept(event.target.files?.[0])}
          />
          {error ? <p className="mt-2 text-xs text-seal-hi">{error}</p> : null}
        </TabsContent>

        <TabsContent value="example" className="p-4">
          <div className="grid grid-cols-2 gap-2">
            {EXAMPLES.map((example) => {
              const selected = source.kind === "example" && source.example.slug === example.slug;
              return (
                <button
                  key={example.slug}
                  type="button"
                  onClick={() => onSelectExample(example)}
                  aria-pressed={selected}
                  className={cn(
                    "flex gap-2.5 border p-2 text-left transition-colors",
                    selected ? "border-seal bg-seal-soft" : "border-rule bg-paper hover:bg-paper-lo/60",
                  )}
                >
                  <span className="block h-20 w-14 shrink-0 overflow-hidden border border-rule bg-paper-lo">
                    <DocSpecRenderer blocks={example.spec} theme={example.theme} />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-mono text-[10px] text-ink-3">
                      {SCENARIO_MAP[example.scenario].label}
                    </span>
                    <span className="mt-0.5 line-clamp-2 text-xs leading-snug font-medium">{example.title}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 font-mono text-[11px] leading-relaxed text-ink-3">
            示例文档为合成页面，返回预置的参考结构。
          </p>
        </TabsContent>
      </Tabs>
    </section>
  );
}
