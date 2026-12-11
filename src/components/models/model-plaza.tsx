"use client";

import { ArrowUpRight, Check, Search, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { LevelMark } from "@/components/capability-matrix";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { CAPABILITIES, MODEL_MAP, MODELS, TRAITS, type CapabilityId, type ModelId } from "@/lib/models";
import { SCENARIOS, SCENARIO_MAP, type ScenarioId } from "@/lib/scenarios";
import { cn } from "@/lib/utils";

const MAX_COMPARE = 3;

function ModelCard({
  model,
  live,
  selected,
  onToggleCompare,
}: {
  model: (typeof MODELS)[number];
  live: boolean;
  selected: boolean;
  onToggleCompare: () => void;
}) {
  const strong = CAPABILITIES.filter((capability) => model.capabilities[capability.id] === 2);
  const supported = CAPABILITIES.filter((capability) => model.capabilities[capability.id] === 1).length;

  return (
    <article
      id={model.id}
      className={cn(
        "frame-corners flex scroll-mt-24 flex-col border bg-paper-hi p-6 transition-colors",
        selected ? "border-seal" : "border-rule",
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="display-sm">{model.name}</h2>
          <p className="mt-1 font-mono text-[11px] text-ink-3">{model.vendor}</p>
        </div>
        <div className="flex items-center gap-1.5">
          {model.isNew ? (
            <Badge className="rounded-[2px] bg-seal px-1.5 font-mono text-[10px] text-white">新</Badge>
          ) : null}
          <Badge variant="outline" className="rounded-[2px] font-mono text-[10px]">
            v{model.version} · {model.releasedAt}
          </Badge>
          <Badge
            variant="outline"
            className={cn(
              "rounded-[2px] font-mono text-[10px]",
              live ? "border-oxide/50 bg-oxide/10 text-oxide" : "text-ink-3",
            )}
          >
            {live ? "已接入上游" : "演示模式"}
          </Badge>
        </div>
      </header>

      <dl className="mt-5 grid grid-cols-3 gap-3 border-y border-rule py-3">
        <div>
          <dt className="eyebrow">模型大小</dt>
          <dd className="mt-1 font-mono text-sm">{model.size.total}</dd>
        </div>
        <div>
          <dt className="eyebrow">识别语言</dt>
          <dd className="mt-1 text-xs leading-snug">{model.languages.summary}</dd>
        </div>
        <div>
          <dt className="eyebrow">许可</dt>
          <dd className="mt-1 text-xs leading-snug">{model.license}</dd>
        </div>
      </dl>

      <p className="mt-4 text-sm leading-relaxed text-ink-2">{model.summary}</p>

      <div className="mt-4">
        <p className="eyebrow">擅长</p>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {strong.map((capability) => (
            <li key={capability.id} className="border border-seal/40 bg-seal-soft px-1.5 py-0.5 text-xs text-seal-hi">
              {capability.label}
            </li>
          ))}
          <li className="border border-rule px-1.5 py-0.5 text-xs text-ink-3">另支持 {supported} 项</li>
        </ul>
      </div>

      <div className="mt-4">
        <p className="eyebrow">适合场景</p>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {model.bestFor.map((scenario) => (
            <li key={scenario} className="border border-rule px-1.5 py-0.5 text-xs text-ink-2">
              {SCENARIO_MAP[scenario].label}
            </li>
          ))}
        </ul>
      </div>

      <footer className="mt-6 flex flex-wrap items-center gap-2 pt-2">
        <Sheet>
          <SheetTrigger render={<Button variant="outline" size="sm" />}>查看详情</SheetTrigger>
          <SheetContent side="right" className="w-[min(92vw,520px)] gap-0 overflow-y-auto border-l border-rule p-0">
            <SheetHeader className="border-b border-rule p-6">
              <SheetTitle className="display-sm flex items-center gap-2 text-left">
                {model.name}
                {model.isNew ? (
                  <Badge className="rounded-[2px] bg-seal px-1.5 font-mono text-[10px] text-white">新</Badge>
                ) : null}
              </SheetTitle>
              <SheetDescription className="text-left font-mono text-[11px]">
                {model.vendor} · v{model.version} · {model.releasedAt}
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-6 p-6">
              <p className="text-sm leading-relaxed text-ink-2">{model.summary}</p>

              <dl className="grid grid-cols-2 gap-4 border-y border-rule py-4">
                <div>
                  <dt className="eyebrow">许可</dt>
                  <dd className="mt-1 text-sm">{model.license}</dd>
                </div>
                <div>
                  <dt className="eyebrow">模型大小</dt>
                  <dd className="mt-1 font-mono text-sm">{model.size.total}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="eyebrow">规模组成</dt>
                  <dd className="mt-1">
                    <ul className="divide-y divide-rule border-y border-rule">
                      {model.size.parts.map((part) => (
                        <li key={part.name} className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
                          <span className="text-ink-2">{part.name}</span>
                          <span className="font-mono text-xs">{part.params}</span>
                        </li>
                      ))}
                    </ul>
                    {model.size.note ? (
                      <p className="mt-2 text-xs leading-relaxed text-ink-3">{model.size.note}</p>
                    ) : null}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="eyebrow">架构</dt>
                  <dd className="mt-1 text-sm leading-relaxed">{model.architecture}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="eyebrow">识别语言</dt>
                  <dd className="mt-1 text-sm">
                    {model.languages.summary}
                    {model.languages.groups.length ? (
                      <ul className="mt-2 space-y-2">
                        {model.languages.groups.map((group) => (
                          <li key={group.name} className="text-xs leading-relaxed">
                            <span className="font-mono text-[11px] text-ink-3">{group.name}</span>
                            <span className="mt-0.5 block text-ink-2">{group.items.join("、")}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {model.languages.note ? (
                      <span className="mt-2 block text-xs leading-relaxed text-ink-3">
                        {model.languages.note}
                      </span>
                    ) : null}
                  </dd>
                </div>
              </dl>

              <div>
                <h3 className="eyebrow">亮点</h3>
                <ul className="mt-3 space-y-2">
                  {model.highlights.map((highlight) => (
                    <li key={highlight} className="flex gap-2 text-sm leading-relaxed text-ink-2">
                      <span className="mt-2 size-1 shrink-0 bg-seal" />
                      {highlight}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="eyebrow">能力覆盖</h3>
                <ul className="mt-3 divide-y divide-rule border-y border-rule">
                  {CAPABILITIES.map((capability) => (
                    <li key={capability.id} className="flex items-start justify-between gap-4 py-2 text-sm">
                      <span>
                        {capability.label}
                        <span className="ml-2 text-xs text-ink-3">{capability.hint}</span>
                        {model.capabilityNotes[capability.id] ? (
                          <span className="mt-0.5 block text-xs leading-relaxed text-ink-3">
                            {model.capabilityNotes[capability.id]}
                          </span>
                        ) : null}
                      </span>
                      <LevelMark level={model.capabilities[capability.id]} />
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="eyebrow">场景特性</h3>
                <ul className="mt-3 divide-y divide-rule border-y border-rule">
                  {TRAITS.map((trait) => (
                    <li key={trait.id} className="flex items-center justify-between gap-4 py-2 text-sm">
                      <span>
                        {trait.label}
                        <span className="ml-2 text-xs text-ink-3">{trait.hint}</span>
                      </span>
                      <LevelMark level={model.traits[trait.id]} />
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="eyebrow">运行方式</h3>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {model.runtimes.map((runtime) => (
                    <li key={runtime} className="border border-rule px-1.5 py-0.5 font-mono text-[11px] text-ink-2">
                      {runtime}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="eyebrow">资料来源</h3>
                <ul className="mt-3 space-y-1.5">
                  {model.links.map((link) => (
                    <li key={link.href}>
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sm text-seal-hi underline underline-offset-4"
                      >
                        {link.label}
                        <ArrowUpRight className="size-3.5" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>

              <SheetClose
                render={<Link href={`/parse?model=${model.id}`} />}
                className="flex h-10 w-full items-center justify-center gap-1.5 rounded-[3px] bg-seal text-sm font-medium text-white transition-colors hover:bg-seal-hi"
              >
                在解析台使用 {model.name}
                <ArrowUpRight className="size-4" />
              </SheetClose>
            </div>
          </SheetContent>
        </Sheet>

        <Button variant={selected ? "secondary" : "ghost"} size="sm" onClick={onToggleCompare}>
          {selected ? <Check className="size-3.5 text-seal" /> : null}
          {selected ? "已加入对比" : "加入对比"}
        </Button>

        <Button
          render={<Link href={`/parse?model=${model.id}`} />}
          variant="ghost"
          size="sm"
          className="ml-auto text-seal-hi"
          nativeButton={false}
        >
          去解析
          <ArrowUpRight className="size-3.5" />
        </Button>
      </footer>
    </article>
  );
}

function CompareDialog({
  ids,
  open,
  onOpenChange,
}: {
  ids: ModelId[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const models = ids.map((id) => MODEL_MAP[id]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] w-[min(94vw,980px)] max-w-none gap-0 overflow-y-auto border-rule-strong bg-paper p-0">
        <DialogHeader className="border-b border-rule p-6">
          <DialogTitle className="display-sm">模型对比</DialogTitle>
          <DialogDescription>
            能力标注为依据各模型公开资料的定性归纳，具体效果以解析台实测为准。
          </DialogDescription>
        </DialogHeader>
        <div className="overflow-x-auto p-6">
          <table className="w-full min-w-[620px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-rule-strong">
                <th className="eyebrow w-32 py-3 pr-4 text-left font-normal">对比项</th>
                {models.map((model) => (
                  <th key={model.id} className="px-3 py-3 text-left font-serif text-base font-bold">
                    {model.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              <tr>
                <th scope="row" className="py-2.5 pr-4 text-left font-normal text-ink-3">
                  版本
                </th>
                {models.map((model) => (
                  <td key={model.id} className="px-3 py-2.5 font-mono text-xs">
                    v{model.version} · {model.releasedAt}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className="py-2.5 pr-4 text-left font-normal text-ink-3">
                  模型大小
                </th>
                {models.map((model) => (
                  <td key={model.id} className="px-3 py-2.5 text-xs leading-relaxed">
                    <span className="font-mono">{model.size.total}</span>
                    <span className="mt-1 block text-ink-3">
                      {model.size.parts.map((part) => `${part.name} ${part.params}`).join("；")}
                    </span>
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className="py-2.5 pr-4 text-left font-normal text-ink-3">
                  架构
                </th>
                {models.map((model) => (
                  <td key={model.id} className="px-3 py-2.5 text-xs leading-relaxed">
                    {model.architecture}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className="py-2.5 pr-4 text-left font-normal text-ink-3">
                  识别语言
                </th>
                {models.map((model) => (
                  <td key={model.id} className="px-3 py-2.5 text-xs leading-relaxed">
                    {model.languages.summary}
                    {model.languages.note ? (
                      <span className="mt-1 block text-ink-3">{model.languages.note}</span>
                    ) : null}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className="py-2.5 pr-4 text-left font-normal text-ink-3">
                  许可
                </th>
                {models.map((model) => (
                  <td key={model.id} className="px-3 py-2.5 text-xs">
                    {model.license}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className="py-2.5 pr-4 text-left font-normal text-ink-3">
                  适合场景
                </th>
                {models.map((model) => (
                  <td key={model.id} className="px-3 py-2.5 text-xs leading-relaxed">
                    {model.bestFor.map((scenario) => SCENARIO_MAP[scenario].label).join("、")}
                  </td>
                ))}
              </tr>
              {CAPABILITIES.map((capability) => (
                <tr key={capability.id}>
                  <th scope="row" className="py-2.5 pr-4 text-left font-normal">
                    {capability.label}
                  </th>
                  {models.map((model) => (
                    <td key={model.id} className="px-3 py-2.5" title={model.capabilityNotes[capability.id]}>
                      <LevelMark level={model.capabilities[capability.id]} />
                    </td>
                  ))}
                </tr>
              ))}
              {TRAITS.map((trait) => (
                <tr key={trait.id} className="bg-paper-lo/40">
                  <th scope="row" className="py-2.5 pr-4 text-left font-normal text-ink-3">
                    {trait.label}
                  </th>
                  {models.map((model) => (
                    <td key={model.id} className="px-3 py-2.5">
                      <LevelMark level={model.traits[trait.id]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ModelPlaza({ liveIds }: { liveIds: ModelId[] }) {
  const [query, setQuery] = useState("");
  const [scenario, setScenario] = useState<ScenarioId | "all">("all");
  const [capability, setCapability] = useState<CapabilityId | "all">("all");
  const [compareIds, setCompareIds] = useState<ModelId[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return MODELS.filter((model) => {
      if (scenario !== "all" && !model.bestFor.includes(scenario)) return false;
      if (capability !== "all" && model.capabilities[capability] !== 2) return false;
      if (!keyword) return true;
      const haystack = [
        model.name,
        model.vendor,
        model.summary,
        model.architecture,
        model.languages.summary,
        model.size.total,
        ...model.highlights,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(keyword);
    });
  }, [query, scenario, capability]);

  function toggleCompare(id: ModelId) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= MAX_COMPARE) return [...prev.slice(1), id];
      return [...prev, id];
    });
  }

  const hasFilters = query.trim() !== "" || scenario !== "all" || capability !== "all";

  return (
    <div>
      <div className="border border-rule bg-paper-hi p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
          <div className="relative lg:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索模型、厂商或能力"
              aria-label="搜索模型"
              className="h-9 pl-9"
            />
          </div>
          <div className="flex flex-1 flex-wrap items-center gap-1.5">
            <span className="eyebrow mr-1">场景</span>
            <button
              type="button"
              onClick={() => setScenario("all")}
              aria-pressed={scenario === "all"}
              className={cn(
                "rounded-[2px] border px-2 py-1 text-xs transition-colors",
                scenario === "all" ? "border-seal bg-seal text-white" : "border-rule text-ink-2 hover:text-ink",
              )}
            >
              全部
            </button>
            {SCENARIOS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setScenario(item.id)}
                aria-pressed={scenario === item.id}
                className={cn(
                  "rounded-[2px] border px-2 py-1 text-xs transition-colors",
                  scenario === item.id ? "border-seal bg-seal text-white" : "border-rule text-ink-2 hover:text-ink",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-rule pt-3">
          <span className="eyebrow mr-1">擅长</span>
          <button
            type="button"
            onClick={() => setCapability("all")}
            aria-pressed={capability === "all"}
            className={cn(
              "rounded-[2px] border px-2 py-1 text-xs transition-colors",
              capability === "all" ? "border-seal bg-seal text-white" : "border-rule text-ink-2 hover:text-ink",
            )}
          >
            不限
          </button>
          {CAPABILITIES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setCapability(item.id)}
              aria-pressed={capability === item.id}
              className={cn(
                "rounded-[2px] border px-2 py-1 text-xs transition-colors",
                capability === item.id ? "border-seal bg-seal text-white" : "border-rule text-ink-2 hover:text-ink",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-ink-3">
        <span>
          显示 {filtered.length} / {MODELS.length} 个模型
        </span>
        {hasFilters ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setScenario("all");
              setCapability("all");
            }}
            className="text-seal-hi hover:underline"
          >
            清除筛选
          </button>
        ) : (
          <span>选择 2–3 个模型可并排对比</span>
        )}
      </div>

      {filtered.length ? (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {filtered.map((model) => (
            <ModelCard
              key={model.id}
              model={model}
              live={liveIds.includes(model.id)}
              selected={compareIds.includes(model.id)}
              onToggleCompare={() => toggleCompare(model.id)}
            />
          ))}
        </div>
      ) : (
        <div className="mt-4 border border-dashed border-rule-strong p-12 text-center">
          <p className="display-sm">没有符合条件的模型</p>
          <p className="mt-2 text-sm text-ink-2">放宽场景或能力筛选，再试一次。</p>
        </div>
      )}

      {compareIds.length ? (
        <div className="sticky bottom-4 z-30 mt-6">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2 border border-rule-strong bg-paper-hi px-4 py-3 text-ink shadow-lg">
            <span className="font-mono text-[11px] text-ink-3">对比 {compareIds.length}/{MAX_COMPARE}</span>
            {compareIds.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => toggleCompare(id)}
                className="inline-flex items-center gap-1 border border-rule-strong px-2 py-0.5 text-xs hover:border-ink-3"
              >
                {MODEL_MAP[id].name}
                <X className="size-3 text-ink-3" />
              </button>
            ))}
            <div className="ml-auto flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCompareIds([])}
                className="text-ink-3 hover:bg-paper-lo hover:text-ink"
              >
                清空
              </Button>
              <Button size="sm" onClick={() => setCompareOpen(true)} disabled={compareIds.length < 2}>
                并排对比
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <CompareDialog ids={compareIds} open={compareOpen} onOpenChange={setCompareOpen} />
    </div>
  );
}
