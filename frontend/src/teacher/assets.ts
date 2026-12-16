import type { ComponentType } from 'react'
import { Gamepad2, Pencil } from 'lucide-react'
import { FishIcon } from '../games/FishIcon'
import { TiradorIcon } from '../games/TiradorIcon'
import { JeepIcon } from '../games/JeepIcon'
import { TalonIcon } from '../games/TalonIcon'
import { EggIcon } from '../games/EggIcon'
import { DropIcon } from '../games/DropIcon'
import { SipaIcon } from '../games/SipaIcon'
import { FlappyIcon } from '../games/FlappyIcon'
import type { BuddyHead, CardGameId, GameId } from './data/types'
import gBlank from '../assets/teacher/g-blank.png'
import gLata from '../assets/teacher/g-lata.webp'
import gJeep from '../assets/teacher/g-jeep.webp'
import gTalon from '../assets/teacher/g-talon.webp'
import gHabulan from '../assets/teacher/g-habulan.webp'
import gBasaan from '../assets/teacher/g-basaan.webp'
import gSipa from '../assets/teacher/g-sipa.webp'
import gFlappy from '../assets/teacher/g-flappy.webp'
import gFish from '../assets/teacher/g-fish.webp'
import gQuiz from '../assets/teacher/g-quiz.png'
import hAxolotl from '../assets/teacher/h_axolotl.png'
import hDog from '../assets/teacher/h_dog.png'
import hFox from '../assets/teacher/h_fox.png'
import hKitty from '../assets/teacher/h_kitty.png'
import hMonkey from '../assets/teacher/h_monkey.png'
import hOtter from '../assets/teacher/h_otter.png'
import hRaccoon from '../assets/teacher/h_raccoon.png'
import hRam from '../assets/teacher/h_ram.png'

/** Buddy heads for the student list. */
export const buddyHeads: Record<BuddyHead, string> = {
  axolotl: hAxolotl,
  dog: hDog,
  fox: hFox,
  kitty: hKitty,
  monkey: hMonkey,
  otter: hOtter,
  raccoon: hRaccoon,
  ram: hRam,
}

/** Mini game thumbnails. */
export const gameThumbs: Record<GameId, string> = { 'quiz-show': gQuiz, 'match-up': gFish, 'fill-blank': gBlank, 'tumbang-lata': gLata, jeepney: gJeep, talon: gTalon, habulan: gHabulan, basaan: gBasaan, sipa: gSipa, flappy: gFlappy }

/**
 * Every mini game. Quiz Show, Pamingwit and Fill the Blank are the templates the
 * questions go into; Tumbang Lata, Jeepney, Talon, Habulan and Basaan play the Quiz Show questions (`uses`).
 * 'match-up' is Pamingwit's id: it replaced the Match Up screen (Dec 2026) and makes the
 * same pair cards, so lessons, assignments and saved rounds keep working.
 * tone: each game's color (Quiz orange, Match blue, Blank green, Lata orange).
 * unit / units: what one card is called in that game ("pair" for Pamingwit).
 */
export const GAME_INFO: Record<GameId, { name: string; how: string; tag: string; tone: 'warn' | 'info' | 'ok'; unit: string; units: string }> = {
  'quiz-show': { name: 'Quiz Show', how: 'Pick the right answer', tag: 'Quiz', tone: 'warn', unit: 'question', units: 'questions' },
  'match-up': { name: 'Pamingwit', how: 'Catch the right fish', tag: 'Fish', tone: 'info', unit: 'pair', units: 'pairs' },
  'fill-blank': { name: 'Fill the Blank', how: 'Word bank', tag: 'Blank', tone: 'ok', unit: 'question', units: 'questions' },
  'tumbang-lata': { name: 'Tirador', how: 'Knock down the tower with the right answer', tag: 'Tirador', tone: 'warn', unit: 'question', units: 'questions' },
  jeepney: { name: 'Jeepney', how: 'Drive through the right answer', tag: 'Jeep', tone: 'warn', unit: 'question', units: 'questions' },
  talon: { name: 'Talon', how: 'Jump to the right answer', tag: 'Talon', tone: 'ok', unit: 'question', units: 'questions' },
  habulan: { name: 'Eggscape!', how: 'Bring home the right egg', tag: 'Eggscape', tone: 'ok', unit: 'question', units: 'questions' },
  basaan: { name: 'Basaan', how: 'Wash the right mud blob', tag: 'Basaan', tone: 'info', unit: 'question', units: 'questions' },
  sipa: { name: 'Sipa', how: 'Bounce the sipa to break the right brick', tag: 'Sipa', tone: 'info', unit: 'question', units: 'questions' },
  flappy: { name: 'Flappy Buddy', how: 'Fly through the gap with the right answer', tag: 'Flappy', tone: 'info', unit: 'question', units: 'questions' },
}

/** A game that makes no cards of its own: the game whose questions it plays (they share one set). */
export const USES_CARDS_OF: Partial<Record<GameId, CardGameId>> = { 'tumbang-lata': 'quiz-show', jeepney: 'quiz-show', talon: 'quiz-show', habulan: 'quiz-show', basaan: 'quiz-show', sipa: 'quiz-show', flappy: 'quiz-show' }

/** Every game, in the usual order: the upload picker, the Games page and every list of games. */
export const GAME_ORDER: GameId[] = ['quiz-show', 'match-up', 'fill-blank', 'tumbang-lata', 'jeepney', 'talon', 'habulan', 'basaan', 'sipa', 'flappy']

/** An icon component (a Lucide icon or the tin can). */
export type GameIconComponent = ComponentType<{ size?: number; strokeWidth?: number; className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>

/** Each game's icon, for its tag and chips. */
export const GAME_ICON: Record<GameId, GameIconComponent> = { 'quiz-show': Gamepad2, 'match-up': FishIcon, 'fill-blank': Pencil, 'tumbang-lata': TiradorIcon, jeepney: JeepIcon, talon: TalonIcon, habulan: EggIcon, basaan: DropIcon, sipa: SipaIcon, flappy: FlappyIcon }
