import type { ComponentType } from 'react'
import { Gamepad2, Link2, Pencil } from 'lucide-react'
import { TinCanIcon } from '../games/TinCanIcon'
import type { BuddyHead, CardGameId, GameId } from './data/types'
import gBlank from '../assets/teacher/g-blank.png'
import gLata from '../assets/teacher/g-lata.webp'
import gMatch from '../assets/teacher/g-match.png'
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
export const gameThumbs: Record<GameId, string> = { 'quiz-show': gQuiz, 'match-up': gMatch, 'fill-blank': gBlank, 'tumbang-lata': gLata }

/**
 * Every mini game. Quiz Show, Match Up and Fill the Blank are the templates the
 * questions go into; Tumbang Lata plays the Quiz Show questions (`uses`).
 * tone: each game's color (Quiz orange, Match blue, Blank green, Lata orange).
 * unit / units: what one card is called in that game ("pair" for Match Up).
 */
export const GAME_INFO: Record<GameId, { name: string; how: string; tag: string; tone: 'warn' | 'info' | 'ok'; unit: string; units: string }> = {
  'quiz-show': { name: 'Quiz Show', how: 'Pick the right answer', tag: 'Quiz', tone: 'warn', unit: 'question', units: 'questions' },
  'match-up': { name: 'Match Up', how: 'Match pairs', tag: 'Match', tone: 'info', unit: 'pair', units: 'pairs' },
  'fill-blank': { name: 'Fill the Blank', how: 'Word bank', tag: 'Blank', tone: 'ok', unit: 'question', units: 'questions' },
  'tumbang-lata': { name: 'Tumbang Lata', how: 'Knock down the right can', tag: 'Lata', tone: 'warn', unit: 'question', units: 'questions' },
}

/** A game that makes no cards of its own: the game whose questions it plays (they share one set). */
export const USES_CARDS_OF: Partial<Record<GameId, CardGameId>> = { 'tumbang-lata': 'quiz-show' }

/** Every game, in the usual order: the upload picker, the Games page and every list of games. */
export const GAME_ORDER: GameId[] = ['quiz-show', 'match-up', 'fill-blank', 'tumbang-lata']

/** An icon component (a Lucide icon or the tin can). */
export type GameIconComponent = ComponentType<{ size?: number; strokeWidth?: number; className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>

/** Each game's icon, for its tag and chips. */
export const GAME_ICON: Record<GameId, GameIconComponent> = { 'quiz-show': Gamepad2, 'match-up': Link2, 'fill-blank': Pencil, 'tumbang-lata': TinCanIcon }
