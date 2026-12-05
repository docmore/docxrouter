export const ACCEPTED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;

/** Vercel Functions 的请求体上限为 4.5 MB，留出表单字段余量 */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export function isAcceptedImageType(value: string): boolean {
  return (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(value);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}
