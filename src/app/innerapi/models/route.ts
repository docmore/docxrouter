import { NextResponse } from "next/server";

import { CAPABILITIES, MODELS, TRAITS } from "@/lib/models";
import { getParseMode, getUpstreamConfig } from "@/lib/parse/config";

export const dynamic = "force-dynamic";

export async function GET() {
  const mode = getParseMode();
  return NextResponse.json({
    mode,
    models: MODELS.map((model) => {
      const upstream = mode === "demo" ? null : getUpstreamConfig(model.id);
      return {
        id: model.id,
        name: model.name,
        vendor: model.vendor,
        version: model.version,
        size: model.size,
        languages: model.languages,
        capabilities: CAPABILITIES.map((capability) => ({
          id: capability.id,
          label: capability.label,
          level: model.capabilities[capability.id],
          note: model.capabilityNotes[capability.id] ?? null,
        })),
        traits: TRAITS.map((trait) => ({
          id: trait.id,
          label: trait.label,
          level: model.traits[trait.id],
        })),
        envPrefix: model.envPrefix,
        live: upstream !== null,
        upstreamModel: upstream?.model ?? null,
      };
    }),
  });
}
