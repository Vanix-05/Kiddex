// The Star Shop (My Room): what a Student can buy with stars, and the furniture
// level unlocks. A COPY of frontend/src/screens/Lobby/shop/shopItems.ts: change both
// sides together (`npm run test-students` compares them when the frontend folder is
// next to the backend). Stars buy items only, never hints, answers or XP.
import type { LookKey } from "./studentSetup";

export interface ShopItem {
  kind: "furniture" | "look";
  /** Bought for this many stars (unset = free, or free from `level`). */
  stars?: number;
  /** Free from this level (furniture only; look levels are in LOCKED_ITEMS). */
  level?: number;
}

export const SHOP_ITEMS = {
  // Furniture for My Room (Decorate).
  rug: { kind: "furniture" },
  stool: { kind: "furniture" },
  plant: { kind: "furniture", level: 2 },
  bookshelf: { kind: "furniture", level: 3 },
  chest: { kind: "furniture", level: 4 },
  banig: { kind: "furniture", stars: 5 },
  beanbag: { kind: "furniture", stars: 10 },
  bench: { kind: "furniture", stars: 15 },
  // Looks for the kid (Dress Up).
  bigbow: { kind: "look", stars: 5 },
  flowercrown: { kind: "look", stars: 10 },
  buckethat: { kind: "look", stars: 12 },
  partytop: { kind: "look", stars: 15 },
  starsneakers: { kind: "look", stars: 20 },
} as const satisfies Record<string, ShopItem>;

export type ShopItemId = keyof typeof SHOP_ITEMS;
export const isShopItem = (id: string): id is ShopItemId => Object.hasOwn(SHOP_ITEMS, id);

const item = (id: ShopItemId): ShopItem => SHOP_ITEMS[id];

/** The look items bought in the Star Shop: look key -> item id (same ids as SHOP_ITEMS). */
export const STAR_LOOK_ITEMS: Partial<Record<LookKey, readonly ShopItemId[]>> = {
  youExtra: ["bigbow", "flowercrown", "buckethat"],
  top: ["partytop"],
  shoes: ["starsneakers"],
};

/** The first Star Shop item in a look this Student hasn't bought yet, or null when it's all theirs. */
export function starItemIn(look: Partial<Record<LookKey, string>>, owned: readonly string[]): { key: LookKey; id: ShopItemId } | null {
  for (const [key, ids] of Object.entries(STAR_LOOK_ITEMS) as [LookKey, readonly ShopItemId[]][]) {
    const id = look[key];
    if (id && (ids as readonly string[]).includes(id) && !owned.includes(id)) return { key, id: id as ShopItemId };
  }
  return null;
}

/** Furniture a Student may put in their room: free, unlocked by their level, or bought. */
export function canUseFurniture(id: string, level: number, owned: readonly string[]): boolean {
  if (!isShopItem(id)) return false;
  const it = item(id);
  if (it.kind !== "furniture") return false;
  if (it.stars) return owned.includes(id);
  return !it.level || level >= it.level;
}

/** Why a Student can't buy an item, or null when they can. */
export type BuyProblem = "NOT_FOR_SALE" | "OWNED" | "NOT_ENOUGH_STARS";
export function buyProblem(id: ShopItemId, owned: readonly string[], starsLeft: number): BuyProblem | null {
  const price = item(id).stars;
  if (!price) return "NOT_FOR_SALE"; // free and level items are never bought
  if (owned.includes(id)) return "OWNED";
  if (starsLeft < price) return "NOT_ENOUGH_STARS";
  return null;
}

// ---------- The room layout ----------

/** One placed piece: center in floor tiles, and 0 (as drawn) or 1 (flipped left-right). */
export interface PlacedFurniture {
  id: ShopItemId;
  x: number;
  y: number;
  turn: 0 | 1;
}

/** The room's floor in tiles (frontend locker/lockerRoom.ts LOCKER_RW / LOCKER_RD are smaller). */
export const ROOM_MAX_TILES = 20;
