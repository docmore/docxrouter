import { MODEL_IDS, MODEL_MAP, type ModelId } from "@/lib/models";

export type ParseMode = "auto" | "live" | "demo";

export interface UpstreamConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

/** DOCXROUTER_MODE：auto（默认）· live · demo */
export function getParseMode(): ParseMode {
  const raw = process.env.DOCXROUTER_MODE?.trim().toLowerCase();
  return raw === "live" || raw === "demo" ? raw : "auto";
}

/** 读取某个模型的上游配置；未配置 BASE_URL / API_KEY 时返回 null */
export function getUpstreamConfig(id: ModelId): UpstreamConfig | null {
  const { envPrefix, defaultUpstreamModel } = MODEL_MAP[id];
  const baseUrl = process.env[`${envPrefix}_BASE_URL`]?.trim();
  const apiKey = process.env[`${envPrefix}_API_KEY`]?.trim();
  if (!baseUrl || !apiKey) return null;
  return {
    baseUrl: baseUrl.replace(/\/+$/, ""),
    apiKey,
    model: process.env[`${envPrefix}_MODEL`]?.trim() || defaultUpstreamModel,
  };
}

export function getLiveModelIds(): ModelId[] {
  return MODEL_IDS.filter((id) => getUpstreamConfig(id) !== null);
}
