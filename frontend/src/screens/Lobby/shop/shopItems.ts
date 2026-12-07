/**
 * The Star Shop: what a Student can buy with stars, and the furniture level unlocks.
 * A COPY of backend/src/content/shop.ts (SHOP_ITEMS): change both sides together.
 * Look prices also sit on the Dress Up items (setup/customizeData.ts `stars`).
 * Stars buy items only, never hints, answers or XP.
 */
import banig from '../../../assets/furniture/banig.webp'
import beanbag from '../../../assets/furniture/beanbag.webp'
import bench from '../../../assets/furniture/bench.webp'
import bookshelf from '../../../assets/furniture/bookshelf.webp'
import chest from '../../../assets/furniture/chest.webp'
import plant from '../../../assets/furniture/plant.webp'
import rug from '../../../assets/furniture/rug.webp'
import stool from '../../../assets/furniture/stool.webp'
import type { LookKey } from '../../../setup/customizeData'

export interface ShopItem {
  id: string
  label: string
  kind: 'furniture' | 'look'
  /** Bought for this many stars (unset = free, or free from `level`). */
  stars?: number
  /** Furniture only: free from this level. */
  level?: number
  /** Looks only: the Dress Up slot it goes in. */
  lookKey?: LookKey
}

export const SHOP_ITEMS = {
  rug: { id: 'rug', label: 'Cream rug', kind: 'furniture' },
  stool: { id: 'stool', label: 'Wooden stool', kind: 'furniture' },
  plant: { id: 'plant', label: 'Potted plant', kind: 'furniture', level: 2 },
  bookshelf: { id: 'bookshelf', label: 'Low bookshelf', kind: 'furniture', level: 3 },
  chest: { id: 'chest', label: 'Toy chest', kind: 'furniture', level: 4 },
  banig: { id: 'banig', label: 'Banig mat', kind: 'furniture', stars: 5 },
  beanbag: { id: 'beanbag', label: 'Bean bag', kind: 'furniture', stars: 10 },
  bench: { id: 'bench', label: 'Bamboo bench', kind: 'furniture', stars: 15 },
  bigbow: { id: 'bigbow', label: 'Big bow', kind: 'look', stars: 5, lookKey: 'youExtra' },
  flowercrown: { id: 'flowercrown', label: 'Flower crown', kind: 'look', stars: 10, lookKey: 'youExtra' },
  buckethat: { id: 'buckethat', label: 'Bucket hat', kind: 'look', stars: 12, lookKey: 'youExtra' },
  partytop: { id: 'partytop', label: 'Party top', kind: 'look', stars: 15, lookKey: 'top' },
  starsneakers: { id: 'starsneakers', label: 'Star sneakers', kind: 'look', stars: 20, lookKey: 'shoes' },
} as const satisfies Record<string, ShopItem>

export type ShopItemId = keyof typeof SHOP_ITEMS
export type FurnitureId = { [K in ShopItemId]: (typeof SHOP_ITEMS)[K]['kind'] extends 'furniture' ? K : never }[ShopItemId]

const all = Object.values(SHOP_ITEMS) as ShopItem[]
export const FURNITURE_ITEMS = all.filter((i) => i.kind === 'furniture')
export const LOOK_SHOP_ITEMS = all.filter((i) => i.kind === 'look')

/** Furniture pictures (Gemini art, cut out), drawn at the room's angle. */
export const FURNITURE_ART: Record<FurnitureId, string> = { rug, stool, plant, bookshelf, chest, banig, beanbag, bench }

/** Whether a Student can put a piece of furniture in their room: free, unlocked by level, or bought. */
export function canUseFurniture(id: FurnitureId, level: number, owned: readonly string[]): boolean {
  const it: ShopItem = SHOP_ITEMS[id]
  if (it.stars) return owned.includes(id)
  return !it.level || level >= it.level
}
