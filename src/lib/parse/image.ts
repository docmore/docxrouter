import sharp from "sharp";

export { ACCEPTED_IMAGE_TYPES, MAX_UPLOAD_BYTES, isAcceptedImageType } from "@/lib/parse/limits";

export interface ImageInfo {
  width: number;
  height: number;
  mimeType: string;
}

/** 读取图片尺寸（按 EXIF 方向校正） */
export async function readImageInfo(buffer: Buffer): Promise<ImageInfo> {
  const meta = await sharp(buffer).metadata();
  if (!meta.width || !meta.height) {
    throw new Error("无法读取图片尺寸");
  }
  const swapped = (meta.orientation ?? 1) >= 5;
  return {
    width: swapped ? meta.height : meta.width,
    height: swapped ? meta.width : meta.height,
    mimeType: meta.format ? `image/${meta.format}` : "image/png",
  };
}

/** 上游推理前把长边限制在 2048 像素，避免超限并控制视觉 Token 数量 */
export async function normalizeForUpstream(
  buffer: Buffer,
  mimeType: string,
): Promise<{ base64: string; mimeType: string }> {
  const image = sharp(buffer).rotate();
  const meta = await image.metadata();
  const longSide = Math.max(meta.width ?? 0, meta.height ?? 0);
  const keepPng = mimeType === "image/png";
  let pipeline = image;
  if (longSide > 2048) {
    pipeline = pipeline.resize({ width: 2048, height: 2048, fit: "inside", withoutEnlargement: true });
  }
  const output = keepPng
    ? await pipeline.png({ compressionLevel: 9 }).toBuffer()
    : await pipeline.jpeg({ quality: 90 }).toBuffer();
  return {
    base64: output.toString("base64"),
    mimeType: keepPng ? "image/png" : "image/jpeg",
  };
}
