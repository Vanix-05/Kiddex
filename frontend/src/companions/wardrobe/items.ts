import { ITEMS, kidLook } from '../../setup/customizeData'
import type { RigParts } from '../TracedRig'

/**
 * The kids' wardrobe: every hairstyle, top, bottom and pair of shoes, and the
 * look each kid starts with. Hand-written data: edit freely.
 *
 * Each piece's shapes are traced by `npm run rig:wardrobe` into
 * generated/<file>.generated.ts and loaded only when a kid wears it.
 */

export type Kid = 'girl' | 'boy'
export const KIDS: readonly Kid[] = ['girl', 'boy']

/** A traced piece: the name of its generated file (e.g. "top-hoodie"). */
export type PieceFile = string

export interface HairItem {
  id: string
  label: string
  kid: Kid
  /** In front of the face (none for Bald). */
  front?: PieceFile
  /** Behind the head. */
  back?: PieceFile
}

export interface ClothItem {
  id: string
  label: string
  /** None: the bald body's own shorts. */
  file?: PieceFile
  /** Drawn in its own colors (Star Shop pieces): the top / shoes color is not used. */
  fixed?: true
}

/** A hat, glasses or headphones drawn over the head (Gemini art, its own colors). */
export interface ExtraItem {
  id: string
  label: string
  file: PieceFile
}

export const HAIR: readonly HairItem[] = [
  { id: 'bob', label: 'Bob', kid: 'girl', front: 'hair-girl-bob-front' },
  { id: 'soft', label: 'Soft', kid: 'girl', front: 'hair-girl-soft-front', back: 'hair-girl-soft-back' },
  { id: 'bangs', label: 'Bangs', kid: 'girl', front: 'hair-girl-bangs-front', back: 'hair-girl-bangs-back' },
  { id: 'pigtails', label: 'Pigtails', kid: 'girl', front: 'hair-girl-pigtails-front', back: 'hair-girl-pigtails-back' },
  { id: 'bald', label: 'Bald', kid: 'boy' },
  { id: 'classic', label: 'Classic', kid: 'boy', front: 'hair-boy-classic-front' },
  { id: 'sideswept', label: 'Side-swept', kid: 'boy', front: 'hair-boy-sideswept-front' },
  { id: 'curly', label: 'Curly', kid: 'boy', front: 'hair-boy-curly-front' },
  { id: 'curtain', label: 'Curtain', kid: 'boy', front: 'hair-boy-curtain-front' },
  // My Room Dress Up only (customizeData marks them room: true).
  { id: 'spacebuns', label: 'Space buns', kid: 'girl', front: 'hair-girl-spacebuns-front' },
  { id: 'sidebraid', label: 'Side braid', kid: 'girl', front: 'hair-girl-sidebraid-front' },
  { id: 'highpony', label: 'High pony', kid: 'girl', front: 'hair-girl-highpony-front' },
  { id: 'spiky', label: 'Spiky', kid: 'boy', front: 'hair-boy-spiky-front' },
  { id: 'bowlcut', label: 'Bowl cut', kid: 'boy', front: 'hair-boy-bowlcut-front' },
  { id: 'minihawk', label: 'Mini hawk', kid: 'boy', front: 'hair-boy-minihawk-front' },
]

export const TOPS: readonly ClothItem[] = [
  { id: 'polo', label: 'Polo', file: 'top-polo' },
  { id: 'blouse', label: 'Blouse', file: 'top-blouse' },
  { id: 'layered', label: 'Layered', file: 'top-layered' },
  { id: 'hoodie', label: 'Hoodie', file: 'top-hoodie' },
  { id: 'jersey', label: 'Jersey', file: 'top-jersey' },
  { id: 'sailor', label: 'Sailor', file: 'top-sailor' },
  { id: 'raincoat', label: 'Raincoat', file: 'top-raincoat' },
  { id: 'doctorcoat', label: 'Doctor coat', file: 'top-doctorcoat' },
  { id: 'partytop', label: 'Party top', file: 'top-partytop', fixed: true },
]

export const BOTTOMS: readonly ClothItem[] = [
  { id: 'skirt', label: 'Skirt', file: 'bottom-skirt' },
  { id: 'shorts', label: 'Shorts' },
  { id: 'pants', label: 'Pants', file: 'bottom-pants' },
  { id: 'cargo', label: 'Cargo', file: 'bottom-cargo' },
  { id: 'joggers', label: 'Joggers', file: 'bottom-joggers' },
  { id: 'boardshorts', label: 'Board shorts', file: 'bottom-boardshorts' },
  { id: 'tutu', label: 'Tutu', file: 'bottom-tutu' },
]

export const SHOES: readonly ClothItem[] = [
  { id: 'maryjanes', label: 'Mary Janes', file: 'shoes-maryjanes' },
  { id: 'school', label: 'School', file: 'shoes-school' },
  { id: 'sneakers', label: 'Sneakers', file: 'shoes-sneakers' },
  { id: 'sandals', label: 'Sandals', file: 'shoes-sandals' },
  { id: 'tsinelas', label: 'Tsinelas', file: 'shoes-tsinelas' },
  { id: 'rainboots', label: 'Rain boots', file: 'shoes-rainboots' },
  { id: 'bunnyslippers', label: 'Bunny slippers', file: 'shoes-bunnyslippers' },
  { id: 'starsneakers', label: 'Star sneakers', file: 'shoes-starsneakers', fixed: true },
]

/** The kid's art extras (customizeData youExtra items with these ids). Same ids as there. */
export const EXTRAS: readonly ExtraItem[] = [
  { id: 'cap', label: 'Cap', file: 'extra-cap' },
  { id: 'sunglasses', label: 'Sunglasses', file: 'extra-sunglasses' },
  { id: 'headphones', label: 'Headphones', file: 'extra-headphones' },
  { id: 'crown', label: 'Crown', file: 'extra-crown' },
  { id: 'bigbow', label: 'Big bow', file: 'extra-bigbow' },
  { id: 'flowercrown', label: 'Flower crown', file: 'extra-flowercrown' },
  { id: 'buckethat', label: 'Bucket hat', file: 'extra-buckethat' },
]

/** What each kid can pick, in the order the tray shows them. */
export const WARDROBE: Record<Kid, { hair: readonly HairItem[]; tops: readonly ClothItem[]; bottoms: readonly ClothItem[]; shoes: readonly ClothItem[] }> = {
  girl: {
    hair: HAIR.filter((h) => h.kid === 'girl'),
    tops: TOPS,
    bottoms: ['skirt', 'shorts', 'pants', 'joggers', 'boardshorts', 'tutu'].map((id) => BOTTOMS.find((b) => b.id === id)!),
    shoes: SHOES,
  },
  boy: {
    hair: HAIR.filter((h) => h.kid === 'boy'),
    tops: TOPS,
    bottoms: ['pants', 'shorts', 'cargo', 'joggers', 'boardshorts'].map((id) => BOTTOMS.find((b) => b.id === id)!),
    shoes: SHOES,
  },
}

/** An eye style: Round is the eyes as drawn; Sparkly adds shine, Lashes adds lashes. */
export type EyeStyle = 'round' | 'sparkly' | 'lashes'

/** Everything a kid wears, and every color. Colors are hex; skin and eyeColor undefined = as drawn. */
export interface KidLook {
  hair: string
  hairColor: string
  top: string
  topColor: string
  bottom: string
  bottomColor: string
  shoes: string
  shoesColor: string
  skin?: string
  eyeColor?: string
  /** Undefined = round. */
  eyes?: EyeStyle
  /** An art extra's id (EXTRAS: cap, sunglasses, ...). Undefined = none. */
  extra?: string
}

/** The colors the Customize Bridge offers (setup/customizeData.ts). */
const swatches = (key: 'hair' | 'shirt' | 'eyeColor') => ITEMS[key].map((i) => i.swatch!.toUpperCase())
export const HAIR_COLORS: readonly string[] = swatches('hair')
export const CLOTH_COLORS: readonly string[] = swatches('shirt')
export const EYE_COLORS: readonly string[] = swatches('eyeColor')

/** Each kid's first look (customizeData's DEFAULT_PICKS): together these look like the kids before the wardrobe. */
export const DEFAULT_LOOK: Record<Kid, KidLook> = { girl: kidLook({}, 'girl'), boy: kidLook({}, 'boy') }

export const findHair = (id: string) => HAIR.find((h) => h.id === id)
export const findTop = (id: string) => TOPS.find((t) => t.id === id)
export const findBottom = (id: string) => BOTTOMS.find((b) => b.id === id)
export const findShoes = (id: string) => SHOES.find((s) => s.id === id)
export const findExtra = (id: string | undefined) => (id ? EXTRAS.find((e) => e.id === id) : undefined)

// ---- Loading the traced pieces -------------------------------------------------------

type PieceModule = { default: Partial<RigParts> }
const loaders = import.meta.glob<PieceModule>('./generated/*.generated.ts')
const fileOf = (path: string) => path.replace(/^.*\/(.+)\.generated\.ts$/, '$1')
const LOADERS = new Map(Object.entries(loaders).map(([path, load]) => [fileOf(path), load]))

const loaded = new Map<PieceFile, Partial<RigParts>>()
const pending = new Map<PieceFile, Promise<Partial<RigParts>>>()

/** A piece's traced parts if it's already downloaded. */
export const loadedPiece = (file: PieceFile) => loaded.get(file)

/** Downloads one piece (once; later calls share it). */
export function loadPiece(file: PieceFile): Promise<Partial<RigParts>> {
  const done = loaded.get(file)
  if (done) return Promise.resolve(done)
  let p = pending.get(file)
  if (!p) {
    const load = LOADERS.get(file)
    if (!load) return Promise.reject(new Error(`No traced wardrobe piece "${file}" (npm run rig:wardrobe)`))
    p = load().then((m) => {
      loaded.set(file, m.default)
      pending.delete(file)
      return m.default
    })
    pending.set(file, p)
  }
  return p
}

/**
 * The bald body to draw: with its own shorts only for Shorts. Skirt, Pants and
 * Cargo use the body with bare thighs, so no shorts stick out at their sides.
 */
export const baseFile = (look: KidLook): PieceFile => (findBottom(look.bottom)?.file ? 'base-noshorts' : 'base')

/** Every piece file a kid wearing `look` needs: the base body, the kid's face, then the clothes. */
export function lookFiles(kid: Kid, look: KidLook): PieceFile[] {
  const hair = findHair(look.hair)
  return [
    baseFile(look),
    `face-${kid}`,
    hair?.back,
    hair?.front,
    findBottom(look.bottom)?.file,
    findTop(look.top)?.file,
    findShoes(look.shoes)?.file,
    findExtra(look.extra)?.file,
  ].filter((f): f is PieceFile => !!f)
}

/**
 * Downloads every piece a kid wearing `look` needs. KidRig waits for it, and so do
 * the Lobby's flat pictures (they must never snapshot a kid whose pieces are missing).
 */
export const loadKidPieces = (kid: Kid, look: KidLook): Promise<void> =>
  Promise.all(lookFiles(kid, look).map(loadPiece)).then(() => {})
