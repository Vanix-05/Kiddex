// What a Student may save as their setup and look. These lists are COPIES of the
// frontend's and must match them (`npm run test-students` compares them when the
// frontend folder is next to the backend):
//   AVATARS       → frontend/src/setup/avatar.ts        (Avatar)
//   BUDDY_IDS     → frontend/src/setup/quizData.ts      (buddyIds)
//   MAX_NICKNAME  → frontend/src/setup/petData.ts       (MAX_NICKNAME, cleanNickname)
//   LOOK_ITEMS    → frontend/src/setup/customizeData.ts (ITEMS: every look key; bottomColor and shoesColor share shirt's)
// Change both sides together.

export const AVATARS = ["boy", "girl"] as const;

export const BUDDY_IDS = ["otter", "fox", "kitty", "axolotl", "dog", "monkey", "raccoon", "ram"] as const;

/** A buddy name: letters and spaces only, at most this many characters (trimmed; empty = the buddy's own name). */
export const MAX_NICKNAME = 12;

/**
 * Every look item id, per look key (same as frontend/src/setup/customizeData.ts):
 * the Customize Bridge's and the My Room Dress Up's. Only LOCKED_ITEMS need a level,
 * and only BADGE_ITEMS need a finished island building.
 */
const CLOTH_COLORS = ["yellow", "red", "rose", "blue", "teal", "green", "grey", "peach", "pink", "purple", "navy", "mint", "white", "charcoal"] as const;

const BUDDY_EXTRAS = ["none", "scarf", "bow", "flower", "glasses", "cap", "sunglasses", "headphones", "crown", "stethoscope"] as const;

export const LOOK_ITEMS = {
  skin: ["skin1", "skin2", "skin3", "skin4", "skin5", "skin6", "skin7"],
  /** Hair color. */
  hair: ["brown", "black", "ginger", "platinum", "purple", "dark", "auburn", "blond", "pink", "blue"],
  /** Top color (bottomColor and shoesColor use the same colors). */
  shirt: CLOTH_COLORS,
  hairStyle: ["bob", "soft", "bangs", "pigtails", "bald", "classic", "sideswept", "curly", "curtain", "spacebuns", "sidebraid", "highpony", "spiky", "bowlcut", "minihawk"],
  eyes: ["round", "sparkly", "lashes"],
  eyeColor: ["brown", "black", "blue", "green", "amber", "grey", "violet"],
  top: ["polo", "blouse", "layered", "hoodie", "jersey", "sailor", "raincoat", "doctorcoat", "partytop"],
  bottom: ["skirt", "shorts", "pants", "cargo", "joggers", "boardshorts", "tutu"],
  bottomColor: CLOTH_COLORS,
  shoes: ["maryjanes", "school", "sneakers", "sandals", "tsinelas", "rainboots", "bunnyslippers", "starsneakers"],
  shoesColor: CLOTH_COLORS,
  youExtra: ["none", "glasses", "starClip", "flower", "cap", "sunglasses", "headphones", "crown", "bigbow", "flowercrown", "buckethat"],
  buddyColor: ["original", "pink", "blue", "mint", "purple", "gold"],
  buddyExtra: BUDDY_EXTRAS,
  /** Who follows the kid (one at a time): their first buddy, or Sparky once the Space Center is finished. */
  follower: ["buddy", "sparky"],
  /** Sparky's extra: the same extras as every buddy. */
  sparkyExtra: BUDDY_EXTRAS,
} as const;

export type LookKey = keyof typeof LOOK_ITEMS;

/**
 * Dress Up items a Student can only wear from a level (same as the `level:` of
 * these items in frontend/src/setup/customizeData.ts). Everything else is free.
 */
export const LOCKED_ITEMS: Partial<Record<LookKey, Record<string, number>>> = {
  top: { raincoat: 3 },
  youExtra: { cap: 2, sunglasses: 3, headphones: 4, crown: 5 },
  buddyExtra: { cap: 2, sunglasses: 3, headphones: 4, crown: 5 },
  sparkyExtra: { cap: 2, sunglasses: 3, headphones: 4, crown: 5 },
};

/** The first locked item in a look this level can't wear yet, or null when it's all allowed. */
export function lockedItemIn(look: Partial<Record<LookKey, string>>, level: number): { key: LookKey; id: string; level: number } | null {
  for (const [key, levels] of Object.entries(LOCKED_ITEMS) as [LookKey, Record<string, number>][]) {
    const id = look[key];
    const needs = id ? levels[id] : undefined;
    if (needs !== undefined && level < needs) return { key, id: id!, level: needs };
  }
  return null;
}

// ---------- Island buildings ----------

/**
 * The island buildings a Student can finish.
 * Finishing one saves its badge for good (Student.badges).
 */
export const BUILDINGS = ["health", "space"] as const;
export type BuildingId = (typeof BUILDINGS)[number];
export const isBuilding = (id: string): id is BuildingId => (BUILDINGS as readonly string[]).includes(id);

/** What each building is called on screen (for messages). */
export const BUILDING_NAMES: Record<BuildingId, string> = {
  health: "Health Center",
  space: "Space Center",
};

/**
 * Space Center exhibit stations in mandatory unlock order.
 * Rewards credit directly into Student.xp, Student.stars, and Student.badges
 * so no duplicate currency/progression system exists.
 */
export const SPACE_STATION_IDS = ["origins", "sun", "planets", "earth-moon", "gravity", "challenge"] as const;
export type SpaceStationId = (typeof SPACE_STATION_IDS)[number];
export const isSpaceStation = (id: string): id is SpaceStationId => (SPACE_STATION_IDS as readonly string[]).includes(id);

/**
 * Space Center stations, in play order. Finishing one gives its badge only: no stars, no XP
 * (island buildings never give stars or XP; those come from Teacher lessons only).
 */
export const SPACE_STATION_BADGES: Record<SpaceStationId, { order: number; badgeKey: string; prevBadgeKey: string | null }> = {
  origins: { order: 1, badgeKey: "space:origins", prevBadgeKey: null },
  sun: { order: 2, badgeKey: "space:sun", prevBadgeKey: "space:origins" },
  planets: { order: 3, badgeKey: "space:planets", prevBadgeKey: "space:sun" },
  "earth-moon": { order: 4, badgeKey: "space:earth-moon", prevBadgeKey: "space:planets" },
  gravity: { order: 5, badgeKey: "space:gravity", prevBadgeKey: "space:earth-moon" },
  challenge: { order: 6, badgeKey: "space:challenge", prevBadgeKey: "space:gravity" },
};

/**
 * Dress Up items a Student only gets by finishing an island building (same as the
 * `badge:` of these items in frontend/src/setup/customizeData.ts).
 */
export const BADGE_ITEMS: Partial<Record<LookKey, Record<string, BuildingId>>> = {
  top: { doctorcoat: "health" },
  buddyExtra: { stethoscope: "health" },
  sparkyExtra: { stethoscope: "health" },
  // Sparky the dragon, the Space Center's reward buddy.
  follower: { sparky: "space" },
};

/** The first building item in a look this Student hasn't earned yet, or null when it's all allowed. */
export function badgeItemIn(look: Partial<Record<LookKey, string>>, badges: readonly string[]): { key: LookKey; id: string; badge: BuildingId } | null {
  for (const [key, items] of Object.entries(BADGE_ITEMS) as [LookKey, Record<string, BuildingId>][]) {
    const id = look[key];
    const badge = id ? items[id] : undefined;
    if (badge !== undefined && !badges.includes(badge)) return { key, id: id!, badge };
  }
  return null;
}
