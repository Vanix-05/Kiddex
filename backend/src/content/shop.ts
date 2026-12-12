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
  // 50 catalog furniture pieces (ZIP order by category).
  "room-rattan-reading-chair": { kind: "furniture", stars: 14 },
  "room-sage-tufted-ottoman": { kind: "furniture", stars: 10 },
  "room-teal-rocking-chair": { kind: "furniture", stars: 18 },
  "room-peach-floor-cushion": { kind: "furniture", stars: 6 },
  "room-honey-step-stool": { kind: "furniture", stars: 8 },
  "room-cream-loveseat": { kind: "furniture", stars: 24 },
  "room-lilac-desk-chair": { kind: "furniture", stars: 12 },
  "room-flip-seat-piano-bench": { kind: "furniture", stars: 14 },
  "room-mini-hammock-chair": { kind: "furniture", stars: 20 },
  "room-cloud-pouf": { kind: "furniture", stars: 8 },
  "room-flip-top-school-desk": { kind: "furniture", stars: 16 },
  "room-rounded-study-desk": { kind: "furniture", stars: 20 },
  "room-bamboo-writing-table": { kind: "furniture", stars: 18 },
  "room-round-activity-table": { kind: "furniture", stars: 18 },
  "room-clover-craft-table": { kind: "furniture", stars: 18 },
  "room-fold-out-drawing-desk": { kind: "furniture", stars: 20 },
  "room-maple-side-table": { kind: "furniture", stars: 10 },
  "room-low-puzzle-table": { kind: "furniture", stars: 12 },
  "room-rolling-art-cart": { kind: "furniture", stars: 14 },
  "room-mini-easel": { kind: "furniture", stars: 12 },
  "room-three-cubby-organizer": { kind: "furniture", stars: 14 },
  "room-tall-library-bookcase": { kind: "furniture", stars: 22 },
  "room-open-shoe-rack": { kind: "furniture", stars: 12 },
  "room-woven-storage-basket": { kind: "furniture", stars: 8 },
  "room-map-drawer-cabinet": { kind: "furniture", stars: 18 },
  "room-teal-filing-cabinet": { kind: "furniture", stars: 16 },
  "room-sliding-door-sideboard": { kind: "furniture", stars: 20 },
  "room-tiered-display-stand": { kind: "furniture", stars: 14 },
  "room-glass-trophy-cabinet": { kind: "furniture", stars: 25 },
  "room-rolling-book-bin": { kind: "furniture", stars: 10 },
  "room-sunflower-round-rug": { kind: "furniture", stars: 8 },
  "room-cloud-outline-rug": { kind: "furniture", stars: 8 },
  "room-teal-checker-rug": { kind: "furniture", stars: 10 },
  "room-pebble-gray-oval-rug": { kind: "furniture", stars: 8 },
  "room-hopscotch-runner": { kind: "furniture", stars: 12 },
  "room-soft-rainbow-rug": { kind: "furniture", stars: 10 },
  "room-starburst-rug": { kind: "furniture", stars: 12 },
  "room-lilac-paw-mat": { kind: "furniture", stars: 8 },
  "room-ocean-wave-runner": { kind: "furniture", stars: 12 },
  "room-solihiya-diamond-mat": { kind: "furniture", stars: 10 },
  "room-mushroom-desk-lamp": { kind: "furniture", stars: 8 },
  "room-brass-reading-lamp": { kind: "furniture", stars: 12 },
  "room-capiz-floor-lamp": { kind: "furniture", stars: 18 },
  "room-paper-lantern-stand": { kind: "furniture", stars: 14 },
  "room-mini-globe-lamp": { kind: "furniture", stars: 10 },
  "room-fern-on-stand": { kind: "furniture", stars: 14 },
  "room-hanging-pothos": { kind: "furniture", stars: 12 },
  "room-succulent-tray": { kind: "furniture", stars: 8 },
  "room-bamboo-planter-box": { kind: "furniture", stars: 16 },
  "room-window-herb-box": { kind: "furniture", stars: 12 },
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
