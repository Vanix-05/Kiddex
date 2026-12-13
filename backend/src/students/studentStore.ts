// The Student's own row in the database: the login's store, the login check
// behind requireStudent, and the profile the Student app gets. The profile never
// holds a hash, a code or a classmate's School ID. Never log any of those.
import { fromDb } from "../auth/authErrors";
import { SPACE_STATION_REWARDS, type SpaceStationId } from "../content/studentSetup";
import { levelFromXp, starsLeft } from "../games/rewards";
import { phDay, shownStreak } from "../games/streak";
import { prisma } from "../db/prisma";
import type { Prisma } from "../generated/prisma/client";
import { showSchoolId } from "../sections/schoolId";
import { islandOf } from "../sections/limits";
import type { StudentLoginStore } from "./studentLogin";

const LOGIN_FIELDS = {
  id: true,
  tokenVersion: true,
  oneTimeCode: true,
  pinHash: true,
  failedLogins: true,
  lockedUntil: true,
  pinLockedAt: true,
  registeredAt: true,
} satisfies Prisma.StudentSelect;

/** The login's store, on the real database (a waking database gets one more try). */
export const studentLoginStore: StudentLoginStore = {
  // A removed Student is not found: the same WRONG_LOGIN as an unknown School ID, and
  // no wrong try is counted. They are never told they were removed.
  find: (schoolId) =>
    fromDb(() => prisma.student.findUnique({ where: { schoolId, removedAt: null }, select: LOGIN_FIELDS })),
  update: async (id, changes) => {
    await fromDb(() => prisma.student.update({ where: { id }, data: changes, select: { id: true } }));
  },
  useCode: async (id, code, changes) => {
    // Not tried twice: it saves a new PIN code hash.
    const { count } = await fromDb(() => prisma.student.updateMany({ where: { id, oneTimeCode: code, removedAt: null }, data: changes }), {
      retry: false,
    });
    return count === 1;
  },
};

/** For requireStudent: is the Student still there, not removed, with this tokenVersion? */
export const findStudentForCheck = (id: string) =>
  fromDb(() => prisma.student.findUnique({ where: { id, removedAt: null }, select: { id: true, tokenVersion: true } }));

/** What the Student app gets about the logged-in Student (GET /api/student/me and the login answers). */
export interface StudentProfile {
  /** "2026-0144" (their own; never a classmate's). */
  schoolId: string;
  /** islandName: the island the Student sails to, e.g. "Sampaguita Island" (never empty). */
  section: { grade: number; name: string; islandName: string };
  avatar: string | null;
  buddy: string | null;
  buddyName: string | null;
  /** The character's name (null until typed on the boat ticket, or after the Teacher's Reset name). */
  name: string | null;
  /** Classmates see the name in the Lobby. Off at first. */
  nameShown: boolean;
  look: Prisma.JsonValue | null;
  seenIntroClip: boolean;
  seenBridgeCutscene: boolean;
  /** Island buildings finished ("health", ...): their Dress Up items are unlocked. */
  badges: string[];
  /** Star Shop items bought (src/content/shop.ts ids). */
  owned: string[];
  /** My Room furniture layout (null = the starting layout). */
  room: Prisma.JsonValue | null;
}

const PROFILE_FIELDS = {
  schoolId: true,
  section: { select: { grade: true, name: true, islandName: true } },
  avatar: true,
  buddy: true,
  buddyName: true,
  name: true,
  nameShown: true,
  look: true,
  seenIntroClip: true,
  seenBridgeCutscene: true,
  badges: true,
  owned: true,
  room: true,
} satisfies Prisma.StudentSelect;

type ProfileRow = Prisma.StudentGetPayload<{ select: typeof PROFILE_FIELDS }>;

const toProfile = (row: ProfileRow): StudentProfile => ({
  ...row,
  schoolId: showSchoolId(row.schoolId),
  section: { grade: row.section.grade, name: row.section.name, islandName: islandOf(row.section) },
});

export async function studentProfile(id: string): Promise<StudentProfile | null> {
  const row = await fromDb(() => prisma.student.findUnique({ where: { id }, select: PROFILE_FIELDS }));
  return row && toProfile(row);
}

/** Saves setup or look changes and answers the new profile. */
/** A Student's XP (for what their level unlocks), or null if they're gone. */
export async function studentXp(id: string): Promise<number | null> {
  const row = await fromDb(() => prisma.student.findUnique({ where: { id }, select: { xp: true } }));
  return row?.xp ?? null;
}

/** The island building badges a Student has (for what Dress Up lets them wear), or null if they're gone. */
export async function studentBadges(id: string): Promise<string[] | null> {
  const row = await fromDb(() => prisma.student.findUnique({ where: { id }, select: { badges: true } }));
  return row?.badges ?? null;
}

/** Saves a finished island building's badge (once: finishing again changes nothing) and answers the new profile. */
export async function addStudentBadge(id: string, badge: string): Promise<StudentProfile | null> {
  const now = await studentBadges(id);
  if (now === null) return null;
  if (now.includes(badge)) return studentProfile(id);
  return updateStudentProfile(id, { badges: { push: badge } });
}

export async function updateStudentProfile(id: string, data: Prisma.StudentUpdateInput): Promise<StudentProfile> {
  const row = await fromDb(() => prisma.student.update({ where: { id }, data, select: PROFILE_FIELDS }));
  return toProfile(row);
}

// ---------- Star Shop ----------

/** What buying and decorating need: the level (from XP), the stars left and what's owned. Null if they're gone. */
export async function studentShopState(id: string): Promise<{ xp: number; starsLeft: number; starsSpent: number; owned: string[] } | null> {
  const row = await fromDb(() => prisma.student.findUnique({ where: { id, removedAt: null }, select: { xp: true, stars: true, wheelStars: true, starsSpent: true, owned: true } }));
  return row && { xp: row.xp, starsLeft: starsLeft(row), starsSpent: row.starsSpent, owned: row.owned };
}

/**
 * Buys one item: adds its price to starsSpent and the item to owned, in one write
 * that only happens if nothing changed since `spentBefore` was read (two taps or
 * two tabs at once can't spend the same stars twice). False = it changed: try again.
 */
export async function buyShopItemOnce(id: string, itemId: string, price: number, spentBefore: number): Promise<boolean> {
  const { count } = await fromDb(() =>
    prisma.student.updateMany({
      where: { id, removedAt: null, starsSpent: spentBefore, NOT: { owned: { has: itemId } } },
      data: { starsSpent: { increment: price }, owned: { push: itemId } },
    }),
  );
  return count === 1;
}

export interface SpaceStationCompletionResult {
  student: StudentProfile;
  progress: { xp: number; level: number; xpIntoLevel: number; xpGoal: number; stars: number; streakDays: number };
  rewarded: boolean;
  xpAdded: number;
  starsAdded: number;
}

/**
 * Completes a Space Center station idempotently using existing Student columns (`badges`, `xp`, `stars`).
 * Prevents out-of-order jumps and prevents duplicate reward claims atomically.
 */
export async function completeSpaceStation(
  id: string,
  stationId: SpaceStationId,
): Promise<SpaceStationCompletionResult | { locked: true } | null> {
  const spec = SPACE_STATION_REWARDS[stationId];
  const badges = await studentBadges(id);
  if (badges === null) return null;

  if (spec.prevBadgeKey && !badges.includes(spec.prevBadgeKey) && !badges.includes(spec.badgeKey)) {
    return { locked: true };
  }

  let rewarded = false;
  if (!badges.includes(spec.badgeKey)) {
    const pushBadges = stationId === "challenge" && !badges.includes("space") ? [spec.badgeKey, "space"] : [spec.badgeKey];
    const { count } = await fromDb(() =>
      prisma.student.updateMany({
        where: { id, removedAt: null, NOT: { badges: { has: spec.badgeKey } } },
        data: {
          badges: { push: pushBadges },
          xp: { increment: spec.xp },
          stars: { increment: spec.coins },
        },
      }),
    );
    rewarded = count === 1;
  }

  const row = await fromDb(() =>
    prisma.student.findUnique({
      where: { id, removedAt: null },
      select: {
        ...PROFILE_FIELDS,
        xp: true,
        stars: true,
        wheelStars: true,
        starsSpent: true,
        streakDays: true,
        lastPlayDay: true,
      },
    }),
  );
  if (!row) return null;

  return {
    student: toProfile(row),
    progress: {
      xp: row.xp,
      ...levelFromXp(row.xp),
      stars: starsLeft(row),
      streakDays: shownStreak(row.lastPlayDay, row.streakDays, phDay(new Date())),
    },
    rewarded,
    xpAdded: rewarded ? spec.xp : 0,
    starsAdded: rewarded ? spec.coins : 0,
  };
}
