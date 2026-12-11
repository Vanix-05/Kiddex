// What every reader gives back: raw text per page or slide, plus the extra counts.
export interface ReaderResult {
  units: string[];
  tablesRead: number | null;
  /** Pictures the AI can read later (Word / PowerPoint), or pages with a picture, chart or
   *  scan (PDF). Icons and logos are not counted. The AI reads at most MAX_PICTURES of them. */
  picturesSkipped: number | null;
  /** Word / PowerPoint charts (Insert > Chart) written into the text from their own numbers. */
  chartsRead: number | null;
}
