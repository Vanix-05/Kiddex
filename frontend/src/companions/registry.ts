import dogImage from '../assets/companions/web/pet_dog.webp'
import { dogAnchors } from './dog/anchors'
import { DogRig } from './dog/DogRig'
import foxImage from '../assets/companions/web/pet_fox.webp'
import { foxAnchors } from './fox/anchors'
import { FoxRig } from './fox/FoxRig'
import boyImage from '../assets/companions/web/human_boy.webp'
import { boyAnchors } from './boy/anchors'
import { BoyRig } from './boy/BoyRig'
import girlImage from '../assets/companions/web/human_girl.webp'
import { girlAnchors } from './girl/anchors'
import { GirlRig } from './girl/GirlRig'
import kittyImage from '../assets/companions/web/pet_kitty.webp'
import { kittyAnchors } from './kitty/anchors'
import { KittyRig } from './kitty/KittyRig'
import axolotlImage from '../assets/companions/web/pet_axolotl.webp'
import { axolotlAnchors } from './axolotl/anchors'
import { AxolotlRig } from './axolotl/AxolotlRig'
import raccoonImage from '../assets/companions/web/pet_raccoon.webp'
import { raccoonAnchors } from './raccoon/anchors'
import { RaccoonRig } from './raccoon/RaccoonRig'
import ramImage from '../assets/companions/web/pet_ram.webp'
import { ramAnchors } from './ram/anchors'
import { RamRig } from './ram/RamRig'
import monkeyImage from '../assets/companions/web/pet_monkey.webp'
import { monkeyAnchors } from './monkey/anchors'
import { MonkeyRig } from './monkey/MonkeyRig'
import otterImage from '../assets/companions/web/pet_otter.webp'
import { otterAnchors } from './otter/anchors'
import { OtterRig } from './otter/OtterRig'
import sparkyImage from '../assets/companions/web/pet_sparky.webp'
import { sparkyAnchors } from './sparky/anchors'
import { SparkyRig } from './sparky/SparkyRig'
import type { CompanionDefinition } from './types'

/**
 * Every companion that <Companion id="..." /> can show.
 * To add one: make a folder with its PNG and an anchors.ts, then add a line here.
 * A companion with a traced rig (fox, boy, girl, kitty, axolotl, raccoon, ram,
 * monkey, otter, dog) also passes `Rig`.
 */
export const companionRegistry = {
  dog: { name: 'Dog', image: dogImage, anchors: dogAnchors, Rig: DogRig },
  fox: { name: 'Fox', image: foxImage, anchors: foxAnchors, Rig: FoxRig },
  boy: { name: 'Boy', image: boyImage, anchors: boyAnchors, Rig: BoyRig },
  girl: { name: 'Girl', image: girlImage, anchors: girlAnchors, Rig: GirlRig },
  kitty: { name: 'Kitty', image: kittyImage, anchors: kittyAnchors, Rig: KittyRig },
  axolotl: { name: 'Axolotl', image: axolotlImage, anchors: axolotlAnchors, Rig: AxolotlRig },
  raccoon: { name: 'Raccoon', image: raccoonImage, anchors: raccoonAnchors, Rig: RaccoonRig },
  ram: { name: 'Ram', image: ramImage, anchors: ramAnchors, Rig: RamRig },
  monkey: { name: 'Monkey', image: monkeyImage, anchors: monkeyAnchors, Rig: MonkeyRig },
  otter: { name: 'Otter', image: otterImage, anchors: otterAnchors, Rig: OtterRig },
  // Not pickable at setup: earned at the Space Center (reward buddy).
  sparky: { name: 'Sparky', image: sparkyImage, anchors: sparkyAnchors, Rig: SparkyRig },
} satisfies Record<string, CompanionDefinition>

export type CompanionId = keyof typeof companionRegistry

export const isCompanionId = (id: string | null | undefined): id is CompanionId =>
  !!id && Object.hasOwn(companionRegistry, id)
