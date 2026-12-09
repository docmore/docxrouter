"use client";

import { RotateCcw, SlidersHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

import { DEFAULT_PROTOTYPE_PARAMS, changedParamCount, type PrototypeParams } from "./prototype-types";

const TOGGLES: { key: keyof Pick<PrototypeParams, "elements" | "formulas" | "tables">; label: string; hint: string }[] = [
  { key: "elements", label: "返回元素坐标", hint: "输出 type 与 bbox，用于预览联动" },
  { key: "formulas", label: "公式转 LaTeX", hint: "数学公式与化学方程式" },
  { key: "tables", label: "表格结构化", hint: "输出表头、单元格与 HTML 表格" },
];

interface ParseParamsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  modelName: string;
  value: PrototypeParams;
  onChange: (next: PrototypeParams) => void;
  onApply: (next: PrototypeParams) => void;
}

export function ParseParamsSheet({ open, onOpenChange, modelName, value, onChange, onApply }: ParseParamsSheetProps) {
  const changed = changedParamCount(value);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[min(94vw,440px)] max-w-none gap-0 p-0">
        <SheetHeader className="border-b border-rule p-4 pr-12">
          <SheetTitle className="flex items-center gap-2">
            <SlidersHorizontal className="size-4 text-seal" />
            模型参数
          </SheetTitle>
          <SheetDescription>
            当前模型：{modelName}。参数按模型独立保存，修改后需要重新解析。
          </SheetDescription>
        </SheetHeader>

        <div className="ui-scrollbar-thin flex-1 space-y-5 overflow-y-auto p-4">
          <section>
            <p className="eyebrow mb-2">输出选项</p>
            <div className="divide-y divide-rule rounded-lg border border-rule">
              {TOGGLES.map((item) => (
                <label key={item.key} className="flex cursor-pointer items-center justify-between gap-4 px-3 py-2.5">
                  <span>
                    <span className="block text-sm">{item.label}</span>
                    <span className="mt-0.5 block font-mono text-[10px] text-ink-3">{item.hint}</span>
                  </span>
                  <Switch
                    checked={value[item.key]}
                    onCheckedChange={(checked) => onChange({ ...value, [item.key]: checked })}
                  />
                </label>
              ))}
            </div>
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <p className="eyebrow">表格格式</p>
              <span className="font-mono text-[10px] text-ink-3">下游可能覆盖</span>
            </div>
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-rule bg-paper-lo p-1">
              {(["html", "markdown"] as const).map((format) => (
                <button
                  key={format}
                  type="button"
                  onClick={() => onChange({ ...value, tableFormat: format })}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-xs transition-colors",
                    value.tableFormat === format ? "bg-paper-hi font-medium text-ink shadow-sm" : "text-ink-2 hover:text-ink",
                  )}
                >
                  {format === "html" ? "HTML 表格" : "Markdown 表格"}
                </button>
              ))}
            </div>
          </section>

          <section>
            <label className="mb-2 flex items-center justify-between">
              <span className="eyebrow">自定义提示词</span>
              <span className="font-mono text-[10px] text-ink-3">{value.prompt.length}/2000</span>
            </label>
            <textarea
              value={value.prompt}
              maxLength={2000}
              onChange={(event) => onChange({ ...value, prompt: event.target.value })}
              placeholder="例如：优先保持阅读顺序，表格输出 HTML，保留页眉页脚。"
              className="min-h-24 w-full resize-y rounded-lg border border-input bg-transparent px-3 py-2 text-sm leading-relaxed outline-none placeholder:text-ink-3 focus-visible:border-seal focus-visible:ring-3 focus-visible:ring-seal/15"
            />
          </section>

          <section className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5">
              <span className="eyebrow block">Temperature</span>
              <Input
                type="number"
                min={0}
                max={1}
                step={0.1}
                value={value.temperature}
                onChange={(event) =>
                  onChange({
                    ...value,
                    temperature: Math.min(1, Math.max(0, Number(event.target.value) || 0)),
                  })
                }
              />
            </label>
            <label className="space-y-1.5">
              <span className="eyebrow block">Max tokens</span>
              <Input
                type="number"
                min={256}
                max={8192}
                step={256}
                value={value.maxOutputTokens}
                onChange={(event) =>
                  onChange({
                    ...value,
                    maxOutputTokens: Math.min(8192, Math.max(256, Number(event.target.value) || 4096)),
                  })
                }
              />
            </label>
          </section>

          <div className="rounded-lg border border-dashed border-rule-strong bg-paper-lo/60 p-3 text-xs leading-relaxed text-ink-3">
            原型阶段仅演示参数交互；实际是否生效取决于上游模型能力。修改参数后，旧结果会标记为「可能过期」。
          </div>
        </div>

        <SheetFooter className="border-t border-rule p-4">
          <div className="flex items-center justify-between gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onChange({ ...DEFAULT_PROTOTYPE_PARAMS })}
              className="text-ink-2"
            >
              <RotateCcw className="size-3.5" />
              恢复默认
            </Button>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] text-ink-3">{changed} 项已修改</span>
              <Button
                size="sm"
                onClick={() => {
                  onApply(value);
                  onOpenChange(false);
                }}
              >
                应用参数
              </Button>
            </div>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
