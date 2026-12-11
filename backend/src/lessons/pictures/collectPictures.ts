// Takes the pictures out of a lesson file for the AI (gq-4), at most MAX_PICTURES:
//   - Word / PowerPoint: the picture files the document shows, biggest first. Icons and
//     logos, unknown formats (EMF, SVG...) and copies of the same picture are skipped.
//   - PDF: scanned pages, then pages with a big picture, then pages with a drawn chart or
//     diagram. Each chosen page is drawn as one picture (its text included, which helps).
// Every picture is sent as a JPEG, at most MAX_SENT_SIDE pixels on its longest side.
import { createHash } from "node:crypto";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import JSZip from "jszip";
import { getDocumentProxy, renderPageAsImage } from "unpdf";
import type { LessonFileType } from "../readLessonFile";
import { picturePaths } from "../readers/officeParts";
import { slidePathsInOrder } from "../readers/readPptx";
import { pdfPicturePages, type PictureKind } from "./pdfPicturePages";
import { isReadablePicture, MAX_PICTURES, MAX_SENT_SIDE, MIN_PICTURE_SIDE } from "./pictureRules";

export interface LessonPicture {
  /** The page or slide it is on (Word files are one block: 1). */
  unit: number;
  kind: PictureKind;
  jpeg: Buffer;
  width: number;
  height: number;
}

export async function collectPictures(fileType: LessonFileType, buffer: Buffer): Promise<LessonPicture[]> {
  return fileType === "pdf" ? pdfPictures(buffer) : officePictures(fileType, buffer);
}

async function officePictures(fileType: "docx" | "pptx", buffer: Buffer): Promise<LessonPicture[]> {
  const zip = await JSZip.loadAsync(buffer);
  const parts = fileType === "pptx" ? await slidePathsInOrder(zip) : ["word/document.xml"];

  const seen = new Set<string>();
  const found: (LessonPicture & { area: number; order: number })[] = [];
  for (const [index, partPath] of parts.entries()) {
    const xml = (await zip.file(partPath)?.async("string")) ?? "";
    for (const picturePath of await picturePaths(zip, partPath, xml)) {
      const bytes = await zip.file(picturePath)?.async("nodebuffer");
      if (!bytes || !isReadablePicture(picturePath, bytes.length)) continue;
      const hash = createHash("sha1").update(bytes).digest("hex");
      if (seen.has(hash)) continue;
      seen.add(hash);
      const picture = await toJpeg(bytes).catch(() => null); // a broken picture is skipped
      if (!picture || Math.min(picture.sourceWidth, picture.sourceHeight) < MIN_PICTURE_SIDE) continue;
      found.push({
        unit: index + 1,
        kind: "picture",
        jpeg: picture.jpeg,
        width: picture.width,
        height: picture.height,
        area: picture.sourceWidth * picture.sourceHeight,
        order: found.length,
      });
    }
  }

  // The biggest ones, then back in lesson order.
  return found
    .sort((a, b) => b.area - a.area)
    .slice(0, MAX_PICTURES)
    .sort((a, b) => a.order - b.order)
    .map(({ area: _area, order: _order, ...picture }) => picture);
}

async function pdfPictures(buffer: Buffer): Promise<LessonPicture[]> {
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  try {
    const chosen = (await pdfPicturePages(pdf))
      .sort((a, b) => b.rank - a.rank)
      .slice(0, MAX_PICTURES)
      .sort((a, b) => a.page - b.page);

    const pictures: LessonPicture[] = [];
    for (const { page, kind } of chosen) {
      const pdfPage = await pdf.getPage(page);
      const viewport = pdfPage.getViewport({ scale: 1 });
      pdfPage.cleanup();
      const scale = MAX_SENT_SIDE / Math.max(viewport.width, viewport.height);
      const png = await renderPageAsImage(pdf, page, {
        canvasImport: () => import("@napi-rs/canvas"),
        scale,
      });
      const picture = await toJpeg(Buffer.from(png));
      pictures.push({ unit: page, kind, jpeg: picture.jpeg, width: picture.width, height: picture.height });
    }
    return pictures;
  } finally {
    await pdf.loadingTask.destroy();
  }
}

/** Any picture file -> a JPEG on white, at most MAX_SENT_SIDE pixels on its longest side. */
async function toJpeg(bytes: Buffer) {
  const image = await loadImage(bytes);
  const sourceWidth = image.width;
  const sourceHeight = image.height;
  const shrink = Math.min(1, MAX_SENT_SIDE / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * shrink));
  const height = Math.max(1, Math.round(sourceHeight * shrink));
  const canvas = createCanvas(width, height);
  const draw = canvas.getContext("2d");
  draw.fillStyle = "#ffffff"; // see-through parts become white, not black
  draw.fillRect(0, 0, width, height);
  draw.drawImage(image, 0, 0, width, height);
  return { jpeg: await canvas.encode("jpeg", 82), width, height, sourceWidth, sourceHeight };
}
