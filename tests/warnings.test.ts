import assert from "node:assert/strict";
import test from "node:test";

import { normalizeWarnings } from "../src/lib/parse/warnings.ts";

test("normalizes structured upstream warnings", () => {
  const warnings = normalizeWarnings({
    warnings: [
      { code: "layout_fallback", message: "版面检测降级为整页单区域：模型缺失", severity: "warning" },
      { code: "truncated", message: "输出被截断" },
    ],
  });
  assert.deepEqual(warnings, [
    "layout_fallback: 版面检测降级为整页单区域：模型缺失",
    "truncated: 输出被截断",
  ]);
});

test("keeps string warnings and drops empty/invalid entries", () => {
  assert.deepEqual(
    normalizeWarnings({ warnings: ["简单告警", "", "  ", null, 42, { code: "x" }, { message: "m" }] }),
    ["简单告警", "x", "m"],
  );
});

test("returns empty array when warnings are absent or malformed", () => {
  assert.deepEqual(normalizeWarnings(null), []);
  assert.deepEqual(normalizeWarnings({}), []);
  assert.deepEqual(normalizeWarnings({ warnings: "oops" }), []);
});
