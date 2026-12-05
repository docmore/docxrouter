import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { DocSpecRenderer } from "@/components/doc/doc-spec-renderer";
import { examplesByScenario } from "@/lib/examples";
import { SCENARIOS } from "@/lib/scenarios";

export function ScenarioGrid() {
  return (
    <div className="grid gap-px bg-rule sm:grid-cols-2 lg:grid-cols-4">
      {SCENARIOS.map((scenario) => {
        const example = examplesByScenario(scenario.id)[0];
        return (
          <Link
            key={scenario.id}
            href={`/examples?scenario=${scenario.id}`}
            className="group flex flex-col bg-paper p-5 transition-colors hover:bg-paper-hi"
          >
            <div className="relative h-[200px] overflow-hidden border border-rule bg-paper-lo">
              <div className="transition-transform duration-500 group-hover:-translate-y-3">
                <DocSpecRenderer blocks={example.spec} theme={example.theme} />
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-paper-lo to-transparent" />
            </div>

            <div className="mt-4 flex items-baseline justify-between gap-2">
              <h3 className="display-sm">{scenario.label}</h3>
              <ArrowUpRight className="size-4 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-seal" />
            </div>
            <p className="mt-1.5 text-sm text-ink-2">{scenario.blurb}</p>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {scenario.elements.map((element) => (
                <li key={element} className="border border-rule px-1.5 py-0.5 font-mono text-[10px] text-ink-3">
                  {element}
                </li>
              ))}
            </ul>
          </Link>
        );
      })}
    </div>
  );
}
