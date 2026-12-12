/**
 * The Star Shop: what a Student can buy with stars, and the furniture level unlocks.
 * A COPY of backend/src/content/shop.ts (SHOP_ITEMS): change both sides together.
 * Look prices also sit on the Dress Up items (setup/customizeData.ts `stars`).
 * Stars buy items only, never hints, answers or XP.
 */
import type { LookKey } from '../../../setup/customizeData'

export type FurnitureCategory =
  | 'seating'
  | 'study-and-tables'
  | 'storage-and-display'
  | 'rugs-and-mats'
  | 'lighting-and-greenery'

export const FURNITURE_CATEGORIES: readonly { id: FurnitureCategory; label: string }[] = [
  { id: 'seating', label: 'Seating' },
  { id: 'study-and-tables', label: 'Study and Tables' },
  { id: 'storage-and-display', label: 'Storage and Display' },
  { id: 'rugs-and-mats', label: 'Rugs and Mats' },
  { id: 'lighting-and-greenery', label: 'Lighting and Greenery' },
]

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
  // 50 catalog furniture pieces (ZIP order by category).
  'room-rattan-reading-chair': { id: 'room-rattan-reading-chair', label: 'Rattan Reading Chair', kind: 'furniture', stars: 14 },
  'room-sage-tufted-ottoman': { id: 'room-sage-tufted-ottoman', label: 'Sage Tufted Ottoman', kind: 'furniture', stars: 10 },
  'room-teal-rocking-chair': { id: 'room-teal-rocking-chair', label: 'Teal Rocking Chair', kind: 'furniture', stars: 18 },
  'room-peach-floor-cushion': { id: 'room-peach-floor-cushion', label: 'Peach Floor Cushion', kind: 'furniture', stars: 6 },
  'room-honey-step-stool': { id: 'room-honey-step-stool', label: 'Honey Step Stool', kind: 'furniture', stars: 8 },
  'room-cream-loveseat': { id: 'room-cream-loveseat', label: 'Cream Loveseat', kind: 'furniture', stars: 24 },
  'room-lilac-desk-chair': { id: 'room-lilac-desk-chair', label: 'Lilac Desk Chair', kind: 'furniture', stars: 12 },
  'room-flip-seat-piano-bench': { id: 'room-flip-seat-piano-bench', label: 'Flip-Seat Piano Bench', kind: 'furniture', stars: 14 },
  'room-mini-hammock-chair': { id: 'room-mini-hammock-chair', label: 'Mini Hammock Chair', kind: 'furniture', stars: 20 },
  'room-cloud-pouf': { id: 'room-cloud-pouf', label: 'Cloud Pouf', kind: 'furniture', stars: 8 },
  'room-flip-top-school-desk': { id: 'room-flip-top-school-desk', label: 'Flip-Top School Desk', kind: 'furniture', stars: 16 },
  'room-rounded-study-desk': { id: 'room-rounded-study-desk', label: 'Rounded Study Desk', kind: 'furniture', stars: 20 },
  'room-bamboo-writing-table': { id: 'room-bamboo-writing-table', label: 'Bamboo Writing Table', kind: 'furniture', stars: 18 },
  'room-round-activity-table': { id: 'room-round-activity-table', label: 'Round Activity Table', kind: 'furniture', stars: 18 },
  'room-clover-craft-table': { id: 'room-clover-craft-table', label: 'Clover Craft Table', kind: 'furniture', stars: 18 },
  'room-fold-out-drawing-desk': { id: 'room-fold-out-drawing-desk', label: 'Fold-Out Drawing Desk', kind: 'furniture', stars: 20 },
  'room-maple-side-table': { id: 'room-maple-side-table', label: 'Maple Side Table', kind: 'furniture', stars: 10 },
  'room-low-puzzle-table': { id: 'room-low-puzzle-table', label: 'Low Puzzle Table', kind: 'furniture', stars: 12 },
  'room-rolling-art-cart': { id: 'room-rolling-art-cart', label: 'Rolling Art Cart', kind: 'furniture', stars: 14 },
  'room-mini-easel': { id: 'room-mini-easel', label: 'Mini Easel', kind: 'furniture', stars: 12 },
  'room-three-cubby-organizer': { id: 'room-three-cubby-organizer', label: 'Three-Cubby Organizer', kind: 'furniture', stars: 14 },
  'room-tall-library-bookcase': { id: 'room-tall-library-bookcase', label: 'Tall Library Bookcase', kind: 'furniture', stars: 22 },
  'room-open-shoe-rack': { id: 'room-open-shoe-rack', label: 'Open Shoe Rack', kind: 'furniture', stars: 12 },
  'room-woven-storage-basket': { id: 'room-woven-storage-basket', label: 'Woven Storage Basket', kind: 'furniture', stars: 8 },
  'room-map-drawer-cabinet': { id: 'room-map-drawer-cabinet', label: 'Map Drawer Cabinet', kind: 'furniture', stars: 18 },
  'room-teal-filing-cabinet': { id: 'room-teal-filing-cabinet', label: 'Teal Filing Cabinet', kind: 'furniture', stars: 16 },
  'room-sliding-door-sideboard': { id: 'room-sliding-door-sideboard', label: 'Sliding-Door Sideboard', kind: 'furniture', stars: 20 },
  'room-tiered-display-stand': { id: 'room-tiered-display-stand', label: 'Tiered Display Stand', kind: 'furniture', stars: 14 },
  'room-glass-trophy-cabinet': { id: 'room-glass-trophy-cabinet', label: 'Glass Trophy Cabinet', kind: 'furniture', stars: 25 },
  'room-rolling-book-bin': { id: 'room-rolling-book-bin', label: 'Rolling Book Bin', kind: 'furniture', stars: 10 },
  'room-sunflower-round-rug': { id: 'room-sunflower-round-rug', label: 'Sunflower Round Rug', kind: 'furniture', stars: 8 },
  'room-cloud-outline-rug': { id: 'room-cloud-outline-rug', label: 'Cloud Outline Rug', kind: 'furniture', stars: 8 },
  'room-teal-checker-rug': { id: 'room-teal-checker-rug', label: 'Teal Checker Rug', kind: 'furniture', stars: 10 },
  'room-pebble-gray-oval-rug': { id: 'room-pebble-gray-oval-rug', label: 'Pebble Gray Oval Rug', kind: 'furniture', stars: 8 },
  'room-hopscotch-runner': { id: 'room-hopscotch-runner', label: 'Hopscotch Runner', kind: 'furniture', stars: 12 },
  'room-soft-rainbow-rug': { id: 'room-soft-rainbow-rug', label: 'Soft Rainbow Rug', kind: 'furniture', stars: 10 },
  'room-starburst-rug': { id: 'room-starburst-rug', label: 'Starburst Rug', kind: 'furniture', stars: 12 },
  'room-lilac-paw-mat': { id: 'room-lilac-paw-mat', label: 'Lilac Paw Mat', kind: 'furniture', stars: 8 },
  'room-ocean-wave-runner': { id: 'room-ocean-wave-runner', label: 'Ocean Wave Runner', kind: 'furniture', stars: 12 },
  'room-solihiya-diamond-mat': { id: 'room-solihiya-diamond-mat', label: 'Solihiya Diamond Mat', kind: 'furniture', stars: 10 },
  'room-mushroom-desk-lamp': { id: 'room-mushroom-desk-lamp', label: 'Mushroom Desk Lamp', kind: 'furniture', stars: 8 },
  'room-brass-reading-lamp': { id: 'room-brass-reading-lamp', label: 'Brass Reading Lamp', kind: 'furniture', stars: 12 },
  'room-capiz-floor-lamp': { id: 'room-capiz-floor-lamp', label: 'Capiz Floor Lamp', kind: 'furniture', stars: 18 },
  'room-paper-lantern-stand': { id: 'room-paper-lantern-stand', label: 'Paper Lantern Stand', kind: 'furniture', stars: 14 },
  'room-mini-globe-lamp': { id: 'room-mini-globe-lamp', label: 'Mini Globe Lamp', kind: 'furniture', stars: 10 },
  'room-fern-on-stand': { id: 'room-fern-on-stand', label: 'Fern on Stand', kind: 'furniture', stars: 14 },
  'room-hanging-pothos': { id: 'room-hanging-pothos', label: 'Hanging Pothos', kind: 'furniture', stars: 12 },
  'room-succulent-tray': { id: 'room-succulent-tray', label: 'Succulent Tray', kind: 'furniture', stars: 8 },
  'room-bamboo-planter-box': { id: 'room-bamboo-planter-box', label: 'Bamboo Planter Box', kind: 'furniture', stars: 16 },
  'room-window-herb-box': { id: 'room-window-herb-box', label: 'Window Herb Box', kind: 'furniture', stars: 12 },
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

export const FURNITURE_CATEGORY_BY_ID: Record<FurnitureId, FurnitureCategory> = {
  rug: 'rugs-and-mats',
  stool: 'seating',
  plant: 'lighting-and-greenery',
  bookshelf: 'storage-and-display',
  chest: 'storage-and-display',
  banig: 'rugs-and-mats',
  beanbag: 'seating',
  bench: 'seating',
  'room-rattan-reading-chair': 'seating',
  'room-sage-tufted-ottoman': 'seating',
  'room-teal-rocking-chair': 'seating',
  'room-peach-floor-cushion': 'seating',
  'room-honey-step-stool': 'seating',
  'room-cream-loveseat': 'seating',
  'room-lilac-desk-chair': 'seating',
  'room-flip-seat-piano-bench': 'seating',
  'room-mini-hammock-chair': 'seating',
  'room-cloud-pouf': 'seating',
  'room-flip-top-school-desk': 'study-and-tables',
  'room-rounded-study-desk': 'study-and-tables',
  'room-bamboo-writing-table': 'study-and-tables',
  'room-round-activity-table': 'study-and-tables',
  'room-clover-craft-table': 'study-and-tables',
  'room-fold-out-drawing-desk': 'study-and-tables',
  'room-maple-side-table': 'study-and-tables',
  'room-low-puzzle-table': 'study-and-tables',
  'room-rolling-art-cart': 'study-and-tables',
  'room-mini-easel': 'study-and-tables',
  'room-three-cubby-organizer': 'storage-and-display',
  'room-tall-library-bookcase': 'storage-and-display',
  'room-open-shoe-rack': 'storage-and-display',
  'room-woven-storage-basket': 'storage-and-display',
  'room-map-drawer-cabinet': 'storage-and-display',
  'room-teal-filing-cabinet': 'storage-and-display',
  'room-sliding-door-sideboard': 'storage-and-display',
  'room-tiered-display-stand': 'storage-and-display',
  'room-glass-trophy-cabinet': 'storage-and-display',
  'room-rolling-book-bin': 'storage-and-display',
  'room-sunflower-round-rug': 'rugs-and-mats',
  'room-cloud-outline-rug': 'rugs-and-mats',
  'room-teal-checker-rug': 'rugs-and-mats',
  'room-pebble-gray-oval-rug': 'rugs-and-mats',
  'room-hopscotch-runner': 'rugs-and-mats',
  'room-soft-rainbow-rug': 'rugs-and-mats',
  'room-starburst-rug': 'rugs-and-mats',
  'room-lilac-paw-mat': 'rugs-and-mats',
  'room-ocean-wave-runner': 'rugs-and-mats',
  'room-solihiya-diamond-mat': 'rugs-and-mats',
  'room-mushroom-desk-lamp': 'lighting-and-greenery',
  'room-brass-reading-lamp': 'lighting-and-greenery',
  'room-capiz-floor-lamp': 'lighting-and-greenery',
  'room-paper-lantern-stand': 'lighting-and-greenery',
  'room-mini-globe-lamp': 'lighting-and-greenery',
  'room-fern-on-stand': 'lighting-and-greenery',
  'room-hanging-pothos': 'lighting-and-greenery',
  'room-succulent-tray': 'lighting-and-greenery',
  'room-bamboo-planter-box': 'lighting-and-greenery',
  'room-window-herb-box': 'lighting-and-greenery',
}

const artModules = import.meta.glob<string>('../../../assets/furniture/*.webp', { eager: true, import: 'default' })

/** Furniture pictures (trimmed WebP art), drawn at the room's angle. */
export const FURNITURE_ART = Object.fromEntries(
  FURNITURE_ITEMS.map((item) => [item.id, artModules[`../../../assets/furniture/${item.id}.webp`] ?? '']),
) as Record<FurnitureId, string>

/** Whether a Student can put a piece of furniture in their room: free, unlocked by level, or bought. */
export function canUseFurniture(id: FurnitureId, level: number, owned: readonly string[]): boolean {
  const it: ShopItem = SHOP_ITEMS[id]
  if (it.stars) return owned.includes(id)
  return !it.level || level >= it.level
}
