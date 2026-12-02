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
 * the Customize Bridge's and the My Room Dress Up's. Only LOCKED_ITEMS need a level.
 */
const CLOTH_COLORS = ["yellow", "red", "rose", "blue", "teal", "green", "grey", "peach", "pink", "purple", "navy", "mint", "white", "charcoal"] as const;

export const LOOK_ITEMS = {
  skin: ["skin1", "skin2", "skin3", "skin4", "skin5", "skin6", "skin7"],
  /** Hair color. */
  hair: ["brown", "black", "ginger", "platinum", "purple", "dark", "auburn", "blond", "pink", "blue"],
  /** Top color (bottomColor and shoesColor use the same colors). */
  shirt: CLOTH_COLORS,
  hairStyle: ["bob", "soft", "bangs", "pigtails", "bald", "classic", "sideswept", "curly", "curtain", "spacebuns", "sidebraid", "highpony", "spiky", "bowlcut", "minihawk"],
  eyes: ["round", "sparkly", "lashes"],
  eyeColor: ["brown", "black", "blue", "green", "amber", "grey", "violet"],
  top: ["polo", "blouse", "layered", "hoodie", "jersey", "sailor", "raincoat"],
  bottom: ["skirt", "shorts", "pants", "cargo", "joggers", "boardshorts", "tutu"],
  bottomColor: CLOTH_COLORS,
  shoes: ["maryjanes", "school", "sneakers", "sandals", "tsinelas", "rainboots", "bunnyslippers"],
  shoesColor: CLOTH_COLORS,
  youExtra: ["none", "glasses", "starClip", "flower", "cap", "sunglasses", "headphones", "crown"],
  buddyColor: ["original", "pink", "blue", "mint", "purple", "gold"],
  buddyExtra: ["none", "scarf", "bow", "flower", "glasses", "cap", "sunglasses", "headphones", "crown"],
} as const;

export type LookKey = keyof typeof LOOK_ITEMS;

/**
 * Dress Up items a Student can only wear from a level (same as the `level:` of
 * these items in frontend/src/setup/customizeData.ts). Everything else is free.
 */
export const LOCKED_ITEMS: Partial<Record<LookKey, Record<string, number>>> = {
  top: { raincoat: 4 },
  youExtra: { cap: 3, sunglasses: 5, headphones: 7, crown: 10 },
  buddyExtra: { cap: 3, sunglasses: 5, headphones: 7, crown: 10 },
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
