// `npm run read-pictures -- "C:\path\to\lesson.pdf"`            finds the pictures, no AI
// `npm run read-pictures -- "C:\path\to\lesson.pdf" --describe` also asks Groq what they show
//
// Test for gq-4 (picture reading). It reads the file like the upload does, prints the charts
// written as text, takes out the pictures the AI would get (at most 3) and saves them as
// JPEGs in backend/picture-test-out/ so you can look at them. With --describe it sends them to
// GROQ_PICTURE_MODEL (one request, about 2,000 tokens per picture) and prints the answer.
// Use only lesson files: never a file with Student names, photos or grades.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { describePictures } from "../ai/describePictures";
import { AiError } from "../ai/aiError";
import { env } from "../config/env";
import { AppError } from "../middleware/AppError";
import { collectPictures } from "../lessons/pictures/collectPictures";
import { readLessonFile } from "../lessons/readLessonFile";

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const filePath = args.find((a) => !a.startsWith("--"));
  const describe = args.includes("--describe");
  if (!filePath) {
    console.log('Usage: npm run read-pictures -- "C:\\path\\to\\lesson.pdf" [--describe]');
    process.exitCode = 1;
    return;
  }

  try {
    const buffer = await readFile(filePath);
    const name = path.basename(filePath);
    const lesson = await readLessonFile(buffer, name);
    console.log(`File: ${name} (${lesson.fileType}), ${lesson.wordCount} words, text level ${lesson.textLevel}`);
    console.log(`Charts read as text: ${lesson.chartsRead ?? "-"}   Pictures found: ${lesson.picturesSkipped ?? "-"}`);
    for (const unit of lesson.units) {
      for (const chart of unit.text.split("\n\n").filter((block) => block.startsWith("Chart: "))) {
        console.log(`\n--- chart on ${lesson.unitLabel} ${unit.number} ---\n${chart}`);
      }
    }

    const started = Date.now();
    const pictures = await collectPictures(lesson.fileType, buffer);
    console.log(`\nPictures the AI would get: ${pictures.length} (took ${Date.now() - started} ms)`);
    const outDir = path.resolve("picture-test-out");
    await mkdir(outDir, { recursive: true });
    for (const [i, p] of pictures.entries()) {
      const out = path.join(outDir, `${path.parse(name).name}-${i + 1}.jpg`);
      await writeFile(out, p.jpeg);
      console.log(`  ${i + 1}. ${lesson.unitLabel} ${p.unit}, ${p.kind}, ${p.width}x${p.height}, ${Math.round(p.jpeg.length / 1024)} KB -> ${out}`);
    }

    if (!describe) {
      console.log("\nAdd --describe to ask Groq what the pictures show.");
      return;
    }
    console.log(`\nAsking ${env.groqPictureModel ?? "(picture reading is off)"} ...`);
    const result = await describePictures(pictures, { unitLabel: lesson.unitLabel });
    console.log(`Answer in ${result.seconds} s. Useful pictures: ${result.notes.length} of ${pictures.length}`);
    for (const note of result.notes) {
      console.log(`\n--- [Picture] on ${lesson.unitLabel} ${note.unit} ---\n${note.text}`);
    }
  } catch (err) {
    if (err instanceof AiError) console.log(`AI error: ${err.kind} (${err.detail})`);
    else if (err instanceof AppError) console.log(`${err.code}: ${err.message}`);
    else if ((err as NodeJS.ErrnoException)?.code === "ENOENT") console.log("File not found. Check the path.");
    else console.log("Could not read the pictures:", err);
    process.exitCode = 1;
  }
}

main();
