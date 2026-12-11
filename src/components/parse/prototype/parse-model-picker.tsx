"use client";

import { Popover } from "@base-ui/react/popover";
import { Check, ChevronDown } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { CAPABILITIES, MODELS, MODEL_MAP, type ModelId } from "@/lib/models";
import { cn } from "@/lib/utils";

interface ParseModelPickerProps {
  modelId: ModelId;
  liveIds: ModelId[];
  onChange: (id: ModelId) => void;
}

export function ParseModelPicker({ modelId, liveIds, onChange }: ParseModelPickerProps) {
  const current = MODEL_MAP[modelId];
  const live = liveIds.includes(modelId);

  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label="选择模型"
        className="group flex min-w-0 items-center gap-2 rounded-lg border border-rule bg-paper-hi px-2.5 py-1.5 text-left transition-colors hover:border-rule-strong hover:bg-paper-lo/60 focus-visible:border-seal focus-visible:ring-3 focus-visible:ring-seal/15 focus-visible:outline-none"
      >
        <span className="grid size-7 shrink-0 place-items-center rounded-md bg-seal/10 font-serif text-sm font-bold text-seal">
          {current.name.slice(0, 1)}
        </span>
        <span className="min-w-0">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold text-ink">{current.name}</span>
            {current.isNew ? (
              <Badge className="h-4 rounded-[3px] bg-seal px-1 font-mono text-[9px] text-white">新</Badge>
            ) : null}
            <Badge
              variant="outline"
              className={cn(
                "h-4 rounded-[3px] px-1 font-mono text-[9px]",
                live ? "border-oxide/40 bg-oxide/10 text-oxide" : "text-ink-3",
              )}
            >
              {live ? "LIVE" : "DEMO"}
            </Badge>
          </span>
          <span className="mt-0.5 block truncate font-mono text-[10px] text-ink-3">
            {current.vendor} · {current.version}
          </span>
        </span>
        <ChevronDown className="ml-1 size-3.5 shrink-0 text-ink-3 transition-transform group-data-[popup-open]:rotate-180" />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner sideOffset={8} align="start" className="z-[70]">
          <Popover.Popup className="w-[min(92vw,360px)] origin-(--transform-origin) rounded-xl border border-rule bg-paper-hi p-1.5 shadow-[0_18px_50px_-20px_rgba(11,18,32,.45)] outline-none data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0">
            <div className="px-2.5 py-2">
              <p className="eyebrow">选择解析模型</p>
              <p className="mt-1 text-xs text-ink-3">切换模型不会自动覆盖当前文档，重新解析后生效。</p>
            </div>
            <div className="space-y-0.5">
              {MODELS.map((model) => {
                const active = model.id === modelId;
                const strong = CAPABILITIES.filter((item) => model.capabilities[item.id] === 2)
                  .slice(0, 3)
                  .map((item) => item.label);
                return (
                  <button
                    key={model.id}
                    type="button"
                    onClick={() => onChange(model.id)}
                    className={cn(
                      "flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors",
                      active ? "bg-seal-soft" : "hover:bg-paper-lo",
                    )}
                  >
                    <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-paper-deep font-serif text-sm font-bold text-ink-2">
                      {model.name.slice(0, 1)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-medium">{model.name}</span>
                        {model.isNew ? (
                          <Badge className="h-4 rounded-[3px] bg-seal px-1 font-mono text-[9px] text-white">新</Badge>
                        ) : null}
                        <span className="font-mono text-[10px] text-ink-3">{model.size.total}</span>
                        {liveIds.includes(model.id) ? (
                          <span className="font-mono text-[9px] text-oxide">LIVE</span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-ink-2">
                        {model.vendor} · 擅长 {strong.join(" / ")}
                      </span>
                    </span>
                    {active ? <Check className="mt-1 size-3.5 shrink-0 text-seal" /> : null}
                  </button>
                );
              })}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
