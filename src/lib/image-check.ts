/**
 * Server-side check for uploaded product photos. The browser's file type and
 * name can be faked, so we look at the file's first bytes instead and accept
 * only JPEG, PNG and WebP (no SVG: it can carry scripts).
 */

export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;

export type CheckedImage = { contentType: "image/jpeg" | "image/png" | "image/webp"; ext: "jpg" | "png" | "webp"; bytes: Uint8Array };

/** The real image type from the file's magic bytes, or null if it isn't a JPEG, PNG or WebP. */
export function sniffImage(b: Uint8Array): Pick<CheckedImage, "contentType" | "ext"> | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { contentType: "image/jpeg", ext: "jpg" };
  if (b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return { contentType: "image/png", ext: "png" };
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (b.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { contentType: "image/webp", ext: "webp" };
  return null;
}

/** Checks size and real type. Throws a sentence for the staff member if the file isn't allowed. */
export async function checkImage(file: File): Promise<CheckedImage> {
  if (file.size > MAX_PHOTO_BYTES) throw new Error("Each photo must be under 3 MB");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length > MAX_PHOTO_BYTES) throw new Error("Each photo must be under 3 MB");
  const type = sniffImage(bytes);
  if (!type) throw new Error("Photos must be JPEG, PNG or WebP images");
  return { ...type, bytes };
}
