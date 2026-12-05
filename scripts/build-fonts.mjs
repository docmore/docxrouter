/**
 * 构建站点字体：
 *  1. 扫描 src/ 下实际出现的字符，对思源宋体（Noto Serif SC）做子集化，避免整包中文字体拖慢首屏；
 *  2. 复制 IBM Plex Sans / Mono 的 latin 子集。
 * 产物写入 public/fonts，由 globals.css 中的 @font-face 引用。
 * 新增文案后重新执行 `pnpm fonts`（dev / build 会自动执行）。
 */
import { copyFile, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const subsetFont = require("subset-font");

const root = process.cwd();
const outDir = path.join(root, "public/fonts");
const SRC_EXT = new Set([".ts", ".tsx", ".md", ".json"]);
const SKIP_DIRS = new Set(["node_modules", ".next", ".git", "public", "scripts"]);

const SERIF_WEIGHTS = [700, 900];
const COPY_FILES = [
  ["@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2", "ibm-plex-sans-latin-400-normal.woff2"],
  ["@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff2", "ibm-plex-sans-latin-500-normal.woff2"],
  ["@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2", "ibm-plex-sans-latin-600-normal.woff2"],
  ["@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2", "ibm-plex-mono-latin-400-normal.woff2"],
  ["@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2", "ibm-plex-mono-latin-500-normal.woff2"],
];

async function exists(file) {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}

async function collectSourceFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  const files = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const rel = path.relative(dir, path.join(entry.parentPath, entry.name));
    if (rel.split(path.sep).some((seg) => SKIP_DIRS.has(seg))) continue;
    if (SRC_EXT.has(path.extname(entry.name))) files.push(path.join(entry.parentPath, entry.name));
  }
  return files;
}

async function collectCharset() {
  const chars = new Set();
  for (let cp = 0x20; cp <= 0xff; cp++) chars.add(String.fromCodePoint(cp));
  const punctuation =
    "，。、；：？！“”‘’（）《》〈〉【】「」『』—…·～＋－×÷＝≠≤≥→←↑↓⇒⇐✓✗●○◐◑■□▲△▼★☆§¶°‰％＃＆＊＠｜／＼［］｛｝＜＞";
  for (const ch of punctuation) chars.add(ch);

  const files = await collectSourceFiles(path.join(root, "src"));
  for (const file of files) {
    const text = await readFile(file, "utf8");
    for (const ch of text) {
      if (ch.codePointAt(0) > 0x7f) chars.add(ch);
    }
  }
  return [...chars].join("");
}

async function main() {
  await mkdir(outDir, { recursive: true });
  const charset = await collectCharset();
  const cjkCount = [...charset].filter((ch) => ch.codePointAt(0) >= 0x2e80).length;

  for (const weight of SERIF_WEIGHTS) {
    const out = path.join(outDir, `docx-serif-${weight}.woff2`);
    const src = path.join(
      root,
      `node_modules/@fontsource/noto-serif-sc/files/noto-serif-sc-chinese-simplified-${weight}-normal.woff2`,
    );
    if (!(await exists(src))) {
      if (await exists(out)) {
        console.warn(`[fonts] 缺少 ${path.relative(root, src)}，沿用已有子集文件`);
        continue;
      }
      throw new Error(`[fonts] 缺少字体源文件 ${src}，请先执行 pnpm install`);
    }
    const buffer = await readFile(src);
    const subset = await subsetFont(buffer, charset, { targetFormat: "woff2" });
    await writeFile(out, subset);
    console.log(
      `[fonts] docx-serif-${weight}.woff2  ${(subset.length / 1024).toFixed(0)} KB（${cjkCount} 个汉字/符号）`,
    );
  }

  for (const [from, to] of COPY_FILES) {
    const src = path.join(root, "node_modules", from);
    const out = path.join(outDir, to);
    if (!(await exists(src))) {
      if (await exists(out)) {
        console.warn(`[fonts] 缺少 ${from}，沿用已有文件`);
        continue;
      }
      throw new Error(`[fonts] 缺少字体源文件 ${src}，请先执行 pnpm install`);
    }
    await copyFile(src, out);
  }
  console.log(`[fonts] IBM Plex Sans / Mono latin 子集已就绪`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
