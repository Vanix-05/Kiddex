// Finds the PDF pages worth showing to the AI as a picture: scanned pages, pages with a
// picture, and pages with a drawn chart or diagram (PDF charts are often lines and shapes,
// not pictures, so we count the drawing commands too).
import { getResolvedPDFJS, inspectPages } from "unpdf";

type PdfDocument = Parameters<typeof inspectPages>[0] & { numPages: number; getPage(n: number): Promise<PdfPage> };
interface PdfPage {
  getOperatorList(): Promise<{ fnArray: number[] }>;
  cleanup(): void;
}

export type PictureKind = "scan" | "picture" | "drawing";
export interface PicturePage {
  page: number;
  kind: PictureKind;
  /** Higher = read first (scans, then big pictures, then drawings). */
  rank: number;
}

/** A page with almost no text that is mostly one picture = a scanned page. */
const SCAN_COVERAGE = 0.5;
const SCAN_MAX_TEXT = 100;
/** A picture that covers at least this much of the page counts. */
const PICTURE_COVERAGE = 0.08;
/** This many drawn shapes or more = a chart or diagram (a few lines are just underlines). */
const DRAWING_PATHS = 20;

export async function pdfPicturePages(pdf: PdfDocument): Promise<PicturePage[]> {
  const { OPS } = await getResolvedPDFJS();
  const { pages } = await inspectPages(pdf);
  const found: PicturePage[] = [];

  for (let index = 0; index < pages.length; index++) {
    const info = pages[index]!;
    const page = index + 1;
    if (info.imageCoverage >= SCAN_COVERAGE && info.textLength < SCAN_MAX_TEXT) {
      found.push({ page, kind: "scan", rank: 3 + info.imageCoverage });
      continue;
    }
    if (info.imageCoverage >= PICTURE_COVERAGE) {
      found.push({ page, kind: "picture", rank: 2 + info.imageCoverage });
      continue;
    }
    const pdfPage = await pdf.getPage(page);
    const { fnArray } = await pdfPage.getOperatorList();
    pdfPage.cleanup();
    const paths = fnArray.filter((fn) => fn === OPS.constructPath).length;
    if (paths >= DRAWING_PATHS) found.push({ page, kind: "drawing", rank: 1 + Math.min(paths, 900) / 1000 });
  }
  return found;
}
