"use client";

import Link from "next/link";
import { useState } from "react";

import { DocSpecRenderer } from "@/components/doc/doc-spec-renderer";
import { DIFFICULTY_LABEL, EXAMPLES } from "@/lib/examples";
import { SCENARIOS, SCENARIO_MAP, type ScenarioId } from "@/lib/scenarios";
import { cn } from "@/lib/utils";

export function ExampleGallery({ initialScenario }: { initialScenario?: ScenarioId }) {
  const [scenario, setScenario] = useState<ScenarioId | "all">(initialScenario ?? "all");
  const list = scenario === "all" ? EXAMPLES : EXAMPLES.filter((example) => example.scenario === scenario);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="按场景筛选">
        <button
          type="button"
          onClick={() => setScenario("all")}
          aria-pressed={scenario === "all"}
          className={cn(
            "rounded-[2px] border px-2.5 py-1 text-xs transition-colors",
            scenario === "all" ? "border-seal bg-seal text-white" : "border-rule text-ink-2 hover:text-ink",
          )}
        >
          全部（{EXAMPLES.length}）
        </button>
        {SCENARIOS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setScenario(item.id)}
            aria-pressed={scenario === item.id}
            className={cn(
              "rounded-[2px] border px-2.5 py-1 text-xs transition-colors",
              scenario === item.id ? "border-seal bg-seal text-white" : "border-rule text-ink-2 hover:text-ink",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((example) => (
          <article key={example.slug} className="frame-corners flex flex-col border border-rule bg-paper-hi">
            <Link href={`/examples/${example.slug}`} className="group block">
              <div className="relative h-[270px] overflow-hidden border-b border-rule bg-paper-lo p-4">
                <div className="mx-auto max-w-[300px] transition-transform duration-500 group-hover:-translate-y-2">
                  <DocSpecRenderer blocks={example.spec} theme={example.theme} />
                </div>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-paper-lo to-transparent" />
              </div>
            </Link>

            <div className="flex flex-1 flex-col p-5">
              <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-ink-3">
                <span>{SCENARIO_MAP[example.scenario].label}</span>
                <span>难度 · {DIFFICULTY_LABEL[example.difficulty]}</span>
              </div>
              <h2 className="display-sm mt-2">
                <Link href={`/examples/${example.slug}`} className="hover:text-seal-hi">
                  {example.title}
                </Link>
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-2">{example.summary}</p>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {example.challenges.map((challenge) => (
                  <li key={challenge} className="border border-rule px-1.5 py-0.5 font-mono text-[10px] text-ink-3">
                    {challenge}
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex items-center gap-3 pt-5 font-mono text-[11px]">
                <Link href={`/examples/${example.slug}`} className="text-ink hover:text-seal-hi">
                  查看参考解析 →
                </Link>
                <Link href={`/parse?example=${example.slug}`} className="ml-auto text-seal-hi hover:underline">
                  在解析台打开 ↗
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
