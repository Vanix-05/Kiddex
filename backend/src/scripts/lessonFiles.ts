// `npm run lesson-files`: how full the lesson file store is, for this server's prefix
// (LESSON_FILES_PREFIX: "dev" here, "live" on Render).
//
//   npm run lesson-files                              counts, total MB, orphans (files no lesson points to)
//   npm run lesson-files -- --remove-orphans          shows what would be removed (removes nothing)
//   npm run lesson-files -- --remove-orphans --yes    removes the orphans
//   npm run lesson-files -- --selftest                puts a 1 KB file under <prefix>/selftest/, reads it back, deletes it
//
// Prints counts and sizes only: never a file name, path, key, id or the token.
import { env } from "../config/env";
import { dbProblem } from "../db/dbProblem";
import { prisma } from "../db/prisma";
import { deleteLessonFiles, lessonFilesOn, lessonFilesStatus, listLessonFiles, selfTestLessonFiles } from "../lessons/lessonFiles";

/** Vercel Blob's free (Hobby) plan. */
const FREE_PLAN_MB = 1024;
const mb = (bytes: number) => (bytes / (1024 * 1024)).toFixed(1);

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const known = ["--remove-orphans", "--yes", "--selftest"];
  const unknown = args.filter((arg) => !known.includes(arg));
  if (unknown.length) {
    console.log(`Unknown option. Use: --remove-orphans [--yes], --selftest`);
    process.exitCode = 1;
    return;
  }

  console.log(lessonFilesStatus());
  if (!lessonFilesOn()) {
    console.log("Set BLOB_READ_WRITE_TOKEN in backend/.env to keep lesson files.");
    return;
  }
  console.log(`Prefix: ${env.lessonFilesPrefix}`);

  if (args.includes("--selftest")) {
    console.log(`Self-test (1 KB under ${env.lessonFilesPrefix}/selftest/): ${await selfTestLessonFiles()}`);
    return;
  }

  let files: { key: string; size: number }[];
  try {
    files = await listLessonFiles();
  } catch (err) {
    console.log(`Could not read the store (${err instanceof Error ? err.constructor.name || err.name : "error"}).`);
    process.exitCode = 1;
    return;
  }
  const total = files.reduce((sum, file) => sum + file.size, 0);
  console.log(`Files: ${files.length}, ${mb(total)} MB of ${FREE_PLAN_MB} MB (Vercel Blob free plan)`);
  console.log("(The free plan counts every prefix in the store together: dev and live.)");

  const pointedTo = new Set(
    (await prisma.lesson.findMany({ where: { fileKey: { not: null } }, select: { fileKey: true } })).map((row) => row.fileKey),
  );
  const orphans = files.filter((file) => !pointedTo.has(file.key));
  const orphanBytes = orphans.reduce((sum, file) => sum + file.size, 0);
  console.log(`Orphans (no lesson points to them): ${orphans.length}, ${mb(orphanBytes)} MB`);
  const missing = [...pointedTo].filter((key) => key?.startsWith(`${env.lessonFilesPrefix}/`) && !files.some((f) => f.key === key));
  if (missing.length) console.log(`Lessons whose file is gone from the store: ${missing.length}`);

  if (!args.includes("--remove-orphans") || !orphans.length) return;
  if (!args.includes("--yes")) {
    console.log("Nothing was removed. Run again with --remove-orphans --yes to remove the orphans.");
    return;
  }
  const removed = await deleteLessonFiles(orphans.map((file) => file.key));
  console.log(`Removed ${removed} of ${orphans.length} orphan file(s).`);
  if (removed < orphans.length) process.exitCode = 1;
}

main()
  .catch((err) => {
    console.log(`npm run lesson-files stopped: ${dbProblem(err)}`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
