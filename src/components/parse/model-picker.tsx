"use client";

import { Check } from "lucide-react";

import { CAPABILITIES, MODELS, type ModelId } from "@/lib/models";
import { cn } from "@/lib/utils";

const MAX_COMPARE = 3;

interface ModelPickerProps {
  selected: ModelId[];
  compare: boolean;
  liveIds: ModelId[];
  onCompareChange: (compare: boolean) => void;
  onChange: (ids: ModelId[]) => void;
}

export function ModelPicker({
  selected,
  compare,
  liveIds,
  onCompareChange,
  onChange,
}: ModelPickerProps) {
  function toggle(id: ModelId) {
    if (!compare) {
      onChange([id]);
      return;
    }
    if (selected.includes(id)) {
      if (selected.length > 1) onChange(selected.filter((item) => item !== id));
      return;
    }
    onChange(selected.length >= MAX_COMPARE ? [...selected.slice(1), id] : [...selected, id]);
  }

  return (
    <section className="border border-rule bg-paper-hi">
      <header className="flex items-center justify-between gap-2 border-b border-rule px-4 py-3">
        <h2 className="eyebrow">02 · 模型</h2>
        <div className="flex items-center gap-1 font-mono text-[11px]" role="group" aria-label="选择模式">
          <button
            type="button"
            onClick={() => onCompareChange(false)}
            aria-pressed={!compare}
            className={cn(
              "rounded-[2px] px-2 py-0.5 transition-colors",
              !compare ? "bg-seal text-white" : "text-ink-3 hover:text-ink",
            )}
          >
            单模型
          </button>
          <button
            type="button"
            onClick={() => onCompareChange(true)}
            aria-pressed={compare}
            className={cn(
              "rounded-[2px] px-2 py-0.5 transition-colors",
              compare ? "bg-seal text-white" : "text-ink-3 hover:text-ink",
            )}
          >
            对比
          </button>
        </div>
      </header>

      <div className="divide-y divide-rule">
        {MODELS.map((model) => {
          const active = selected.includes(model.id);
          const strong = CAPABILITIES.filter((capability) => model.capabilities[capability.id] === 2)
            .slice(0, 3)
            .map((capability) => capability.label);
          return (
            <button
              key={model.id}
              type="button"
              role={compare ? "checkbox" : "radio"}
              aria-checked={active}
              onClick={() => toggle(model.id)}
              className={cn(
                "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors",
                active ? "bg-seal-soft" : "hover:bg-paper-lo/60",
              )}
            >
              <span
                className={cn(
                  "mt-0.5 flex size-4 shrink-0 items-center justify-center border",
                  compare ? "rounded-[2px]" : "rounded-full",
                  active ? "border-seal bg-seal text-white" : "border-rule-strong",
                )}
              >
                {active ? <Check className="size-3" /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-medium">{model.name}</span>
                  {model.isNew ? (
                    <span className="rounded-[2px] bg-seal px-1 font-mono text-[9px] text-white">新</span>
                  ) : null}
                  <span className="font-mono text-[10px] text-ink-3">{model.size.total}</span>
                </span>
                <span className="mt-0.5 block truncate text-xs text-ink-2">擅长：{strong.join("、")}</span>
                <span
                  className={cn(
                    "mt-1 block font-mono text-[10px]",
                    liveIds.includes(model.id) ? "text-oxide" : "text-ink-3",
                  )}
                >
                  {liveIds.includes(model.id) ? "已接入上游 · 实时推理" : "演示模式"}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {compare ? (
        <p className="border-t border-rule px-4 py-2 font-mono text-[11px] text-ink-3">
          最多同时对比 {MAX_COMPARE} 个模型，当前 {selected.length} 个
        </p>
      ) : null}
    </section>
  );
}
