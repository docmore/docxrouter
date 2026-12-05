import { CAPABILITIES, MODELS, TRAITS, type CapabilityLevel, type ModelSpec } from "@/lib/models";
import { cn } from "@/lib/utils";

export function LevelMark({ level }: { level: CapabilityLevel }) {
  if (level === 2) {
    return (
      <span className="text-base text-seal" title="官方明确且为强项">
        ●
      </span>
    );
  }
  if (level === 1) {
    return (
      <span className="text-base text-ink-3" title="支持，但未单列指标">
        ◐
      </span>
    );
  }
  return (
    <span className="text-base text-ink-3/45" title="未公开或未覆盖">
      ○
    </span>
  );
}

function GroupRow({ label, span }: { label: string; span: number }) {
  return (
    <tr className="bg-paper-lo/60">
      <th colSpan={span} className="eyebrow py-2 pr-4 text-left font-normal">
        {label}
      </th>
    </tr>
  );
}

export function CapabilityMatrix({
  models = MODELS,
  className,
}: {
  models?: ModelSpec[];
  className?: string;
}) {
  const span = models.length + 1;

  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full min-w-[680px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-rule-strong">
            <th className="eyebrow py-3 pr-4 text-left font-normal">对比项</th>
            {models.map((model) => (
              <th key={model.id} className="px-3 py-3 text-center font-serif text-base font-bold">
                {model.name}
              </th>
            ))}
          </tr>
        </thead>

        <tbody className="divide-y divide-rule">
          <GroupRow label="识别能力" span={span} />
          {CAPABILITIES.map((capability) => (
            <tr key={capability.id} className="transition-colors hover:bg-paper-lo/55">
              <th scope="row" className="py-2.5 pr-4 text-left font-normal">
                <span className="font-medium text-ink">{capability.label}</span>
                <span className="ml-2.5 hidden text-xs text-ink-3 xl:inline">{capability.hint}</span>
              </th>
              {models.map((model) => (
                <td
                  key={model.id}
                  className="px-3 py-2.5 text-center"
                  title={model.capabilityNotes[capability.id]}
                >
                  <LevelMark level={model.capabilities[capability.id]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>

        <tbody className="divide-y divide-rule border-t border-rule-strong">
          <GroupRow label="语言与规模" span={span} />
          <tr className="transition-colors hover:bg-paper-lo/55">
            <th scope="row" className="py-2.5 pr-4 text-left font-normal">
              <span className="font-medium text-ink">识别语言种类</span>
              <span className="ml-2.5 hidden text-xs text-ink-3 xl:inline">官方公布或文档可核实的语种数</span>
            </th>
            {models.map((model) => (
              <td key={model.id} className="px-3 py-2.5 text-center text-xs leading-snug" title={model.languages.note}>
                {model.languages.summary}
              </td>
            ))}
          </tr>
          <tr className="transition-colors hover:bg-paper-lo/55">
            <th scope="row" className="py-2.5 pr-4 text-left font-normal">
              <span className="font-medium text-ink">模型大小</span>
              <span className="ml-2.5 hidden text-xs text-ink-3 xl:inline">参数量口径与组成</span>
            </th>
            {models.map((model) => (
              <td key={model.id} className="px-3 py-2.5 text-center" title={model.size.note}>
                <span className="font-mono text-sm">{model.size.total}</span>
                <span className="mt-0.5 block text-[11px] leading-snug text-ink-3">
                  {model.size.parts.map((part) => part.params).join(" + ")}
                </span>
              </td>
            ))}
          </tr>
        </tbody>

        <tbody className="divide-y divide-rule border-t border-rule-strong">
          <GroupRow label="场景特性" span={span} />
          {TRAITS.map((trait) => (
            <tr key={trait.id} className="transition-colors hover:bg-paper-lo/55">
              <th scope="row" className="py-2.5 pr-4 text-left font-normal">
                <span className="font-medium text-ink">{trait.label}</span>
                <span className="ml-2.5 hidden text-xs text-ink-3 xl:inline">{trait.hint}</span>
              </th>
              {models.map((model) => (
                <td key={model.id} className="px-3 py-2.5 text-center">
                  <LevelMark level={model.traits[trait.id]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-[11px] text-ink-3">
        <span>● 官方明确且为强项</span>
        <span>◐ 支持，但未单列指标</span>
        <span>○ 未公开或未覆盖</span>
        <span className="xl:ml-auto">
          标注依据各模型官方文档与技术报告，鼠标悬停可看依据；实际效果以解析台实测为准。
        </span>
      </div>
    </div>
  );
}
