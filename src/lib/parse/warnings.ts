/** 从上游 unified-parse/v2 载荷中提取可展示的 warnings（统一为字符串数组）。 */
export function normalizeWarnings(payload: unknown): string[] {
  if (!payload || typeof payload !== "object") return [];
  const raw = (payload as { warnings?: unknown }).warnings;
  if (!Array.isArray(raw)) return [];

  return raw
    .map((item) => {
      if (typeof item === "string") return item.trim();
      if (!item || typeof item !== "object") return "";
      const warning = item as { code?: unknown; message?: unknown };
      const code = typeof warning.code === "string" ? warning.code.trim() : "";
      const message = typeof warning.message === "string" ? warning.message.trim() : "";
      return code && message ? `${code}: ${message}` : message || code;
    })
    .filter((item) => item.length > 0);
}
