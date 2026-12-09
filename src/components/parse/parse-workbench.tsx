"use client";

import { ArrowRight, Loader2, Play } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { ModelPicker } from "@/components/parse/model-picker";
import { ResultPanel } from "@/components/parse/result-panel";
import { SourcePicker } from "@/components/parse/source-picker";
import type {
  BBox,
  ParseOptions,
  ResultView,
  Run,
  SourceState,
  UnifiedParseResult,
} from "@/components/parse/types";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { EXAMPLES, type ExampleDoc } from "@/lib/examples";
import { MODEL_MAP, type ModelId } from "@/lib/models";
import { PARSE_API } from "@/lib/paths";
import { DEFAULT_PARSE_OPTIONS } from "@/lib/parse/types";
import { cn } from "@/lib/utils";

const VIEWS: { id: ResultView; label: string }[] = [
  { id: "markdown", label: "结构化正文" },
  { id: "elements", label: "元素标注" },
  { id: "tables", label: "表格" },
  { id: "formulas", label: "公式" },
  { id: "json", label: "JSON" },
];

const OPTION_FIELDS: { key: keyof ParseOptions; label: string; hint: string }[] = [
  { key: "elements", label: "元素坐标", hint: "返回 type 与 bbox" },
  { key: "formulas", label: "公式转 LaTeX", hint: "数学公式与化学方程式" },
  { key: "tables", label: "表格结构化", hint: "表头与单元格" },
];

async function requestParse(
  source: SourceState,
  model: ModelId,
  options: ParseOptions,
): Promise<UnifiedParseResult> {
  let response: Response;
  if (source.kind === "upload") {
    const form = new FormData();
    form.append("model", model);
    form.append("file", source.file);
    form.append("options", JSON.stringify(options));
    response = await fetch(PARSE_API, { method: "POST", body: form });
  } else if (source.kind === "example") {
    response = await fetch(PARSE_API, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model, example: source.example.slug, options }),
    });
  } else {
    throw new Error("请先选择文档来源");
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(payload?.error?.message ?? `请求失败（HTTP ${response.status}）`);
  }
  return payload as UnifiedParseResult;
}

function CompareSummary({ runs }: { runs: Run[] }) {
  return (
    <div className="mt-4 overflow-x-auto border border-rule bg-paper-hi">
      <table className="w-full min-w-[540px] border-collapse text-xs">
        <thead>
          <tr className="border-b border-rule">
            {["模型", "元素", "表格", "公式", "图表", "字符", "耗时"].map((label) => (
              <th key={label} className="eyebrow px-3 py-2 text-left font-normal">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-rule font-mono">
          {runs.map((run) => (
            <tr key={run.modelId}>
              <th scope="row" className="px-3 py-2 text-left font-sans font-medium">
                {MODEL_MAP[run.modelId].name}
              </th>
              {run.result ? (
                <>
                  <td className="px-3 py-2">{run.result.stats.elements}</td>
                  <td className="px-3 py-2">{run.result.stats.tables}</td>
                  <td className="px-3 py-2">{run.result.stats.formulas}</td>
                  <td className="px-3 py-2">{run.result.stats.figures}</td>
                  <td className="px-3 py-2">{run.result.stats.characters}</td>
                  <td className="px-3 py-2">{run.result.durationMs} ms</td>
                </>
              ) : (
                <td colSpan={6} className="px-3 py-2 font-sans text-ink-3">
                  {run.status === "loading" ? "解析中…" : run.error}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface ParseWorkbenchProps {
  initialModel: ModelId;
  initialExample?: ExampleDoc;
  liveIds: ModelId[];
}

export function ParseWorkbench({ initialModel, initialExample, liveIds }: ParseWorkbenchProps) {
  const [source, setSource] = useState<SourceState>(() =>
    initialExample ? { kind: "example", example: initialExample } : { kind: "none" },
  );
  const [compare, setCompare] = useState(false);
  const [selected, setSelected] = useState<ModelId[]>([initialModel]);
  const [options, setOptions] = useState<ParseOptions>(DEFAULT_PARSE_OPTIONS);
  const [runs, setRuns] = useState<Run[]>([]);
  const [view, setView] = useState<ResultView>("markdown");
  const [raw, setRaw] = useState(false);
  const [boxes, setBoxes] = useState<Record<string, Record<string, BBox>>>({});
  const [pending, setPending] = useState(false);

  const urlRef = useRef<string | null>(null);
  const autoRan = useRef(false);

  const selectUpload = useCallback((file: File) => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    const url = URL.createObjectURL(file);
    urlRef.current = url;
    setSource({ kind: "upload", file, url, name: file.name, size: file.size });
    setRuns([]);
  }, []);

  const selectExample = useCallback((example: ExampleDoc) => {
    setSource({ kind: "example", example });
    setRuns([]);
  }, []);

  const clearSource = useCallback(() => {
    setSource({ kind: "none" });
    setRuns([]);
  }, []);

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  const runParse = useCallback(
    async (target: SourceState, models: ModelId[], parseOptions: ParseOptions) => {
      if (target.kind === "none" || models.length === 0) return;
      setRuns(models.map((modelId) => ({ modelId, status: "loading" })));
      setBoxes({});
      setPending(true);

      await Promise.all(
        models.map(async (modelId, index) => {
          try {
            const result = await requestParse(target, modelId, parseOptions);
            setRuns((prev) => prev.map((run, i) => (i === index ? { modelId, status: "done", result } : run)));
          } catch (error) {
            const message = error instanceof Error ? error.message : "解析失败";
            setRuns((prev) => prev.map((run, i) => (i === index ? { modelId, status: "error", error: message } : run)));
          }
        }),
      );

      setPending(false);
    },
    [],
  );

  useEffect(() => {
    if (autoRan.current || !initialExample) return;
    autoRan.current = true;
    void runParse({ kind: "example", example: initialExample }, [initialModel], DEFAULT_PARSE_OPTIONS);
  }, [initialExample, initialModel, runParse]);

  const liveNames = liveIds.map((id) => MODEL_MAP[id].name);

  return (
    <div className="shell grid gap-6 py-8 lg:grid-cols-12 lg:items-start lg:py-10">
      <aside className="space-y-4 lg:sticky lg:top-20 lg:col-span-4">
        <SourcePicker
          source={source}
          defaultTab={initialExample ? "example" : "upload"}
          onSelectUpload={selectUpload}
          onSelectExample={selectExample}
          onClear={clearSource}
        />

        <ModelPicker
          selected={selected}
          compare={compare}
          liveIds={liveIds}
          onCompareChange={(next) => {
            setCompare(next);
            if (!next && selected.length > 1) setSelected([selected[0]]);
          }}
          onChange={setSelected}
        />

        <section className="border border-rule bg-paper-hi">
          <header className="border-b border-rule px-4 py-3">
            <h2 className="eyebrow">03 · 输出选项</h2>
          </header>
          <div className="divide-y divide-rule">
            {OPTION_FIELDS.map((field) => (
              <label key={field.key} className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3">
                <span>
                  <span className="block text-sm">{field.label}</span>
                  <span className="block font-mono text-[10px] text-ink-3">{field.hint}</span>
                </span>
                <Switch
                  checked={options[field.key]}
                  onCheckedChange={(checked) => setOptions((prev) => ({ ...prev, [field.key]: checked }))}
                />
              </label>
            ))}
          </div>
        </section>

        <Button
          className="h-11 w-full text-sm"
          onClick={() => void runParse(source, selected, options)}
          disabled={source.kind === "none" || pending}
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
          {pending ? "解析中…" : selected.length > 1 ? `对比解析 ${selected.length} 个模型` : "开始解析"}
        </Button>

        <div className="border border-rule bg-paper-lo/70 p-4 text-xs leading-relaxed text-ink-2">
          {liveIds.length ? (
            <p>
              <span className="font-mono text-oxide">实时</span>　{liveNames.join("、")} 已配置上游，上传图片将调用真实模型；
              其余模型仍为演示模式。
            </p>
          ) : (
            <p>
              <span className="font-mono text-ink">演示模式</span>　尚未配置模型上游密钥。上传图片会得到基于墨迹密度的版面估计
              （不识别文字）；示例文档返回预置的参考结构。
            </p>
          )}
          <Link href="/about#deploy" className="mt-2 inline-block font-mono text-[11px] text-seal-hi hover:underline">
            如何接入真实模型 →
          </Link>
        </div>
      </aside>

      <section className="min-w-0 lg:col-span-8">
        {runs.length === 0 ? (
          <div className="frame-corners border border-dashed border-rule-strong bg-paper-hi px-6 py-16 text-center">
            <p className="eyebrow">等待解析</p>
            <h2 className="display-md mx-auto mt-3 max-w-lg">选择一份文档，挑一个模型</h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-2">
              左侧可以上传自己的图片，也可以直接使用内置的合成示例文档。选中两个以上模型即可并排对比。
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  const example = EXAMPLES[0];
                  setSource({ kind: "example", example });
                  void runParse({ kind: "example", example }, selected, options);
                }}
              >
                用学术论文示例试一次
              </Button>
              <Button render={<Link href="/examples" />} variant="ghost" nativeButton={false}>
                浏览示例库
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
              <div className="flex flex-wrap gap-1" role="tablist" aria-label="结果视图">
                {VIEWS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={view === item.id}
                    onClick={() => setView(item.id)}
                    className={cn(
                      "rounded-[2px] border px-2.5 py-1 text-xs transition-colors",
                      view === item.id
                        ? "border-seal bg-seal text-white"
                        : "border-rule text-ink-2 hover:text-ink",
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {view === "markdown" ? (
                <div className="flex items-center gap-1 font-mono text-[11px]" role="group" aria-label="正文显示方式">
                  <button
                    type="button"
                    onClick={() => setRaw(false)}
                    aria-pressed={!raw}
                    className={cn("rounded-[2px] px-2 py-0.5", !raw ? "bg-seal text-white" : "text-ink-3 hover:text-ink")}
                  >
                    渲染
                  </button>
                  <button
                    type="button"
                    onClick={() => setRaw(true)}
                    aria-pressed={raw}
                    className={cn("rounded-[2px] px-2 py-0.5", raw ? "bg-seal text-white" : "text-ink-3 hover:text-ink")}
                  >
                    源码
                  </button>
                </div>
              ) : null}
            </div>

            {runs.length > 1 ? <CompareSummary runs={runs} /> : null}

            <div
              className={cn(
                "mt-4 grid gap-4",
                runs.length > 1 && "grid-flow-col auto-cols-[minmax(340px,1fr)] overflow-x-auto pb-2",
              )}
            >
              {runs.map((run) => (
                <ResultPanel
                  key={run.modelId}
                  run={run}
                  view={view}
                  raw={raw}
                  source={source}
                  boxes={boxes[run.modelId] ?? {}}
                  onBoxesChange={(next) =>
                    setBoxes((prev) =>
                      JSON.stringify(prev[run.modelId]) === JSON.stringify(next)
                        ? prev
                        : { ...prev, [run.modelId]: next },
                    )
                  }
                  compact={runs.length > 1}
                />
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
