// Adds what the AI read in the pictures to the lesson text, at the end of the page or slide
// each picture is on, as "[Picture] ..." blocks. The Teacher sees them in "The text we read".
import type { PictureNote } from "../../ai/describePictures";

export const PICTURE_MARK = "[Picture]";

export function addPictureNotes<U extends { number: number; text: string }>(units: U[], notes: PictureNote[]): U[] {
  return units.map((unit) => {
    const mine = notes.filter((note) => note.unit === unit.number).map((note) => `${PICTURE_MARK} ${note.text}`);
    return mine.length ? { ...unit, text: [unit.text, ...mine].filter(Boolean).join("\n\n") } : unit;
  });
}
