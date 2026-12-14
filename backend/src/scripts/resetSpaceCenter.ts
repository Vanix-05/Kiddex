// `npm run reset-space-center -- --school-id "2026-0144"`
// For testing: takes away one Student's Space Center badges ("space" and every "space:<station>"),
// so they play all 6 stations again and earn Sparky again. If Sparky was following them,
// their first buddy follows again. Other badges (the Health Center's) and stars/XP stay.
// Their device forgets its Space Center progress by itself the next time they open it.
import { parseArgs } from "node:util";
import type { Prisma } from "../generated/prisma/client";
import { dbProblem } from "../db/dbProblem";
import { prisma } from "../db/prisma";
import { cleanSchoolId, showSchoolId } from "../sections/schoolId";
import { stop } from "./accountArgs";

const isSpaceBadge = (badge: string) => badge === "space" || badge.startsWith("space:");

async function main() {
  let typed: string | undefined;
  try {
    typed = parseArgs({ options: { "school-id": { type: "string" } }, allowPositionals: false }).values["school-id"];
  } catch {
    stop('Unknown option. Use: npm run reset-space-center -- --school-id "2026-0144"');
  }
  if (!typed) stop('The School ID is missing. Use: npm run reset-space-center -- --school-id "2026-0144"');
  const schoolId = cleanSchoolId(typed);
  if (!schoolId) stop("That School ID does not look right (8 digits, like 2026-0144). Nothing changed.");

  const student = await prisma.student.findUnique({ where: { schoolId }, select: { id: true, badges: true, look: true } });
  if (!student) stop(`No Student has the School ID ${showSchoolId(schoolId)}. Nothing changed.`);

  const removed = student.badges.filter(isSpaceBadge);
  const look = student.look && typeof student.look === "object" && !Array.isArray(student.look) ? (student.look as Record<string, unknown>) : null;
  const sparkyFollowed = look?.follower === "sparky";
  if (!removed.length && !sparkyFollowed) {
    console.log(`${showSchoolId(schoolId)} has no Space Center badges. Nothing changed.`);
    return;
  }

  await prisma.student.update({
    where: { id: student.id },
    data: {
      badges: student.badges.filter((b) => !isSpaceBadge(b)),
      // Sparky leaves with the badge; his saved extra stays for when he is earned again.
      ...(sparkyFollowed ? { look: { ...look, follower: "buddy" } as Prisma.InputJsonValue } : {}),
    },
  });
  console.log(`Space Center reset for ${showSchoolId(schoolId)}: ${removed.length} badge(s) taken away${sparkyFollowed ? ", first buddy follows again" : ""}.`);
  console.log("Log in again on that Student's device: the Space Center starts over (the cutscene is skipped).");
}

main()
  .catch((err) => {
    console.error(`Could not reset the Space Center: ${dbProblem(err)}.`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
