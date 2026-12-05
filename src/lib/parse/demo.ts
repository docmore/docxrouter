/**
 * 演示引擎：在未配置模型上游时兜底。
 * 只做一件事——基于墨迹密度的版面估计：找出文本行、分栏、表格线与图片区域，
 * 给出元素坐标；不执行任何文字识别，文字内容一律标记为「未识别」。
 */
import sharp from "sharp";

import { ELEMENT_LABELS, type ElementType, type ParseDocumentInfo, type ParseElement } from "@/lib/parse/types";
import { readImageInfo } from "@/lib/parse/image";

const ANALYSIS_WIDTH = 480;
/** 灰度低于该值视为墨迹 */
const INK_THRESHOLD = 170;
/** 一行中墨迹占比超过该值才算文本行 */
const ROW_THRESHOLD = 0.015;
/** 块宽度占正文宽度的比例超过该值视为通栏 */
const FULL_WIDTH_RATIO = 0.62;
/** 某列 / 某行的墨迹占比超过该值视为表格线 */
const LINE_RATIO = 0.62;

interface Block {
  y0: number;
  y1: number;
  x0: number;
  x1: number;
  lines: number;
  tall: boolean;
  density: number;
  vLines: number;
  hLines: number;
}

export interface DemoParseOutput {
  document: ParseDocumentInfo;
  markdown: string;
  elements: ParseElement[];
  warnings: string[];
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function detectBands(rowInk: Float32Array): { y0: number; y1: number }[] {
  const bands: { y0: number; y1: number }[] = [];
  let start = -1;
  let gap = 0;
  for (let y = 0; y < rowInk.length; y++) {
    if (rowInk[y] > ROW_THRESHOLD) {
      if (start < 0) start = y;
      gap = 0;
    } else if (start >= 0) {
      gap++;
      if (gap > 1) {
        bands.push({ y0: start, y1: y - gap });
        start = -1;
        gap = 0;
      }
    }
  }
  if (start >= 0) bands.push({ y0: start, y1: rowInk.length - 1 - gap });
  return bands;
}

function groupBlocks(bands: { y0: number; y1: number }[], lineHeight: number): Block[] {
  const blocks: Block[] = [];
  for (const band of bands) {
    const height = band.y1 - band.y0 + 1;
    const tall = height > lineHeight * 2.2;
    const prev = blocks[blocks.length - 1];
    const gap = prev ? band.y0 - prev.y1 - 1 : Number.POSITIVE_INFINITY;
    if (prev && !prev.tall && !tall && gap < lineHeight * 0.9) {
      prev.y1 = band.y1;
      prev.lines += 1;
    } else {
      blocks.push({
        y0: band.y0,
        y1: band.y1,
        x0: 0,
        x1: 0,
        lines: 1,
        tall,
        density: 0,
        vLines: 0,
        hLines: 0,
      });
    }
  }
  return blocks;
}

function measureBlock(block: Block, ink: Uint8Array, w: number): void {
  const height = block.y1 - block.y0 + 1;
  const colInk = new Float32Array(w);
  let inkCount = 0;
  for (let y = block.y0; y <= block.y1; y++) {
    for (let x = 0; x < w; x++) {
      if (ink[y * w + x]) {
        colInk[x]++;
        inkCount++;
      }
    }
  }
  let x0 = 0;
  while (x0 < w - 1 && colInk[x0] === 0) x0++;
  let x1 = w - 1;
  while (x1 > x0 && colInk[x1] === 0) x1--;
  block.x0 = x0;
  block.x1 = x1;

  const width = x1 - x0 + 1;
  block.density = inkCount / (height * width);

  let vLines = 0;
  let run = 0;
  for (let x = x0; x <= x1; x++) {
    if (colInk[x] / height > LINE_RATIO) {
      run++;
      if (run === 1) vLines++;
    } else {
      run = 0;
    }
  }
  block.vLines = vLines;

  let hLines = 0;
  run = 0;
  for (let y = block.y0; y <= block.y1; y++) {
    let count = 0;
    for (let x = x0; x <= x1; x++) count += ink[y * w + x];
    if (count / width > LINE_RATIO) {
      run++;
      if (run === 1) hLines++;
    } else {
      run = 0;
    }
  }
  block.hLines = hLines;
}

function classify(block: Block, lineHeight: number): ElementType {
  if (block.vLines >= 2 && block.hLines >= 2) return "table";
  const height = block.y1 - block.y0 + 1;
  if (block.density > 0.42 && height > lineHeight * 3) return "figure";
  if (block.lines === 1 && height > lineHeight * 1.45) return "title";
  return "text";
}

/** 按「通栏块分段、段内先栏后行」的方式排出阅读顺序 */
function orderBlocks(blocks: Block[]): { ordered: Block[]; multiColumn: boolean } {
  if (blocks.length < 2) return { ordered: blocks, multiColumn: false };

  const contentX0 = Math.min(...blocks.map((b) => b.x0));
  const contentX1 = Math.max(...blocks.map((b) => b.x1));
  const contentWidth = contentX1 - contentX0 + 1;
  const isFull = (b: Block) => (b.x1 - b.x0 + 1) / contentWidth > FULL_WIDTH_RATIO;

  const narrow = blocks.filter((b) => !isFull(b)).sort((a, b) => a.x0 - b.x0);
  const clusters: { x0: number; x1: number; blocks: Block[] }[] = [];
  for (const block of narrow) {
    const cluster = clusters[clusters.length - 1];
    if (cluster) {
      const overlap = Math.min(cluster.x1, block.x1) - Math.max(cluster.x0, block.x0) + 1;
      const narrower = Math.min(cluster.x1 - cluster.x0 + 1, block.x1 - block.x0 + 1);
      if (overlap / narrower >= 0.5) {
        cluster.x0 = Math.min(cluster.x0, block.x0);
        cluster.x1 = Math.max(cluster.x1, block.x1);
        cluster.blocks.push(block);
        continue;
      }
    }
    clusters.push({ x0: block.x0, x1: block.x1, blocks: [block] });
  }

  let multiColumn = false;
  for (let i = 0; i < clusters.length && !multiColumn; i++) {
    for (let j = i + 1; j < clusters.length && !multiColumn; j++) {
      for (const a of clusters[i].blocks) {
        for (const b of clusters[j].blocks) {
          const overlap = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) + 1;
          const shorter = Math.min(a.y1 - a.y0 + 1, b.y1 - b.y0 + 1);
          if (overlap / shorter >= 0.5) {
            multiColumn = true;
            break;
          }
        }
        if (multiColumn) break;
      }
    }
  }

  const clusterIndex = new Map<Block, number>();
  clusters.forEach((cluster, index) => cluster.blocks.forEach((b) => clusterIndex.set(b, index)));

  const sortSegment = (segment: Block[]) =>
    multiColumn
      ? [...segment].sort((a, b) => (clusterIndex.get(a) ?? 0) - (clusterIndex.get(b) ?? 0) || a.y0 - b.y0)
      : [...segment].sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);

  const ordered: Block[] = [];
  let segment: Block[] = [];
  for (const block of [...blocks].sort((a, b) => a.y0 - b.y0)) {
    if (isFull(block)) {
      ordered.push(...sortSegment(segment));
      segment = [];
      ordered.push(block);
    } else {
      segment.push(block);
    }
  }
  ordered.push(...sortSegment(segment));

  return { ordered, multiColumn };
}

function describe(type: ElementType, block: Block): string {
  const label = ELEMENT_LABELS[type];
  switch (type) {
    case "table":
      return `${label}区域 · 约 ${block.hLines} 行 × ${block.vLines} 列 · 未识别文字`;
    case "figure":
      return `${label}区域 · 未识别内容`;
    case "text":
      return `${label}区域 · 约 ${block.lines} 行 · 未识别文字`;
    default:
      return `${label}区域 · 未识别文字`;
  }
}

export async function demoParse(
  buffer: Buffer,
  filename: string,
  sizeBytes: number,
): Promise<DemoParseOutput> {
  const imageInfo = await readImageInfo(buffer);
  const document: ParseDocumentInfo = {
    filename,
    mimeType: imageInfo.mimeType,
    width: imageInfo.width,
    height: imageInfo.height,
    sizeBytes,
    page: 1,
    pages: 1,
  };

  const warnings = [
    "演示引擎：仅基于墨迹密度给出版面估计，未执行文字识别。",
    "在环境变量中配置模型上游密钥后，同一接口会返回真实解析结果。",
  ];

  const { data, info } = await sharp(buffer)
    .rotate()
    .greyscale()
    .resize({ width: ANALYSIS_WIDTH, withoutEnlargement: true })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width;
  const h = info.height;
  const channels = info.channels;

  if (w < 32 || h < 32) {
    warnings.push("图片过小，无法进行版面估计。");
    return { document, markdown: "（图片过小，未检测到版面元素）", elements: [], warnings };
  }

  const ink = new Uint8Array(w * h);
  let inkTotal = 0;
  for (let i = 0; i < w * h; i++) {
    if (data[i * channels] < INK_THRESHOLD) {
      ink[i] = 1;
      inkTotal++;
    }
  }

  if (inkTotal / (w * h) < 0.002) {
    warnings.push("未检测到明显的文字或图形区域。");
    return { document, markdown: "（未检测到明显的文字或图形区域）", elements: [], warnings };
  }

  const rowInk = new Float32Array(h);
  for (let y = 0; y < h; y++) {
    let count = 0;
    for (let x = 0; x < w; x++) count += ink[y * w + x];
    rowInk[y] = count / w;
  }

  const bands = detectBands(rowInk);
  const lineHeight = Math.max(2, median(bands.map((band) => band.y1 - band.y0 + 1)));
  const blocks = groupBlocks(bands, lineHeight);
  for (const block of blocks) measureBlock(block, ink, w);

  const { ordered, multiColumn } = orderBlocks(blocks);
  if (multiColumn) {
    warnings.push("检测到多栏版面，已按「先栏后行」排序，建议人工复核阅读顺序。");
  }

  const elements: ParseElement[] = ordered.map((block, index) => {
    const type = classify(block, lineHeight);
    return {
      id: `el-${index + 1}`,
      type,
      order: index + 1,
      bbox: [
        round4(block.x0 / w),
        round4(block.y0 / h),
        round4((block.x1 - block.x0 + 1) / w),
        round4((block.y1 - block.y0 + 1) / h),
      ],
      text: describe(type, block),
    };
  });

  const markdown = elements
    .map((element) => {
      const heading = element.type === "title" ? "##" : "";
      return `${heading} [${element.text}]`.trim();
    })
    .join("\n\n");

  return { document, markdown, elements, warnings };
}
