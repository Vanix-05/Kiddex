// The rules for which pictures the AI reads (gq-4). Kept in one place so the upload count
// and the making step agree.

/** Most pictures the AI reads per lesson: Groq's vision model takes 3 per request, and each
 *  picture costs 2,048 tokens of the 8,000-per-minute budget, so one request is the limit. */
export const MAX_PICTURES = 3;

/** Smaller files are icons, logos and bullets, not lesson pictures. */
export const MIN_PICTURE_BYTES = 4 * 1024;
/** Smaller than this (width or height, in pixels) is skipped when the picture is opened. */
export const MIN_PICTURE_SIDE = 120;
/** Pictures are made smaller than this (longest side, pixels) before they are sent. */
export const MAX_SENT_SIDE = 1280;

/** Picture files we can open. EMF, WMF, SVG and TIFF are skipped. */
const READABLE = /\.(png|jpe?g|gif|bmp|webp)$/i;

export function isReadablePicture(path: string, sizeBytes: number): boolean {
  return READABLE.test(path) && sizeBytes >= MIN_PICTURE_BYTES;
}
