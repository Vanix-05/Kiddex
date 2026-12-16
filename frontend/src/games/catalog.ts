// Every mini game, for the All games page. Add a new game here (with its card
// picture) and the page lists it; nothing else on the page needs to change.
import blankThumb from '../assets/games/thumbs/fill-blank.webp'
import fishThumb from '../assets/games/thumbs/pamingwit.webp'
import quizThumb from '../assets/games/thumbs/quiz-show.webp'
import lataThumb from '../assets/games/thumbs/tumbang-lata.webp'
import jeepThumb from '../assets/games/thumbs/jeepney.webp'
import talonThumb from '../assets/games/thumbs/talon.webp'
import habulanThumb from '../assets/games/thumbs/habulan.webp'
import basaanThumb from '../assets/games/thumbs/basaan.webp'
import sipaThumb from '../assets/games/thumbs/sipa.webp'
import flappyThumb from '../assets/games/thumbs/flappy.webp'
import type { CardType } from '../content/questionCard'
import type { PlayLesson } from './studentData'
import type { GameId } from './types'

export interface CatalogGame {
  id: GameId
  name: string
  /** How to play, in a few words. */
  line: string
  /** The question cards it plays with. */
  cardType: CardType
  /** The card picture. */
  thumb: string
}

export const CATALOG: readonly CatalogGame[] = [
  { id: 'quiz-show', name: 'Quiz Show', line: 'Pick the best answer', cardType: 'multiple_choice', thumb: quizThumb },
  // 'match-up' is Pamingwit (it replaced Match Up and plays the same pair cards).
  { id: 'match-up', name: 'Pamingwit', line: 'Catch the right fish', cardType: 'matching_pair', thumb: fishThumb },
  { id: 'fill-blank', name: 'Fill the Blank', line: 'Tap the word that fits', cardType: 'fill_blank', thumb: blankThumb },
  { id: 'tumbang-lata', name: 'Tirador', line: 'Knock down the right tower', cardType: 'multiple_choice', thumb: lataThumb },
  { id: 'jeepney', name: 'Jeepney', line: 'Drive through the right answer', cardType: 'multiple_choice', thumb: jeepThumb },
  { id: 'talon', name: 'Talon', line: 'Jump to the right answer', cardType: 'multiple_choice', thumb: talonThumb },
  { id: 'habulan', name: 'Eggscape!', line: 'Bring home the right egg', cardType: 'multiple_choice', thumb: habulanThumb },
  { id: 'basaan', name: 'Basaan', line: 'Wash the right mud blob', cardType: 'multiple_choice', thumb: basaanThumb },
  { id: 'sipa', name: 'Sipa', line: 'Bounce the sipa to break the right brick', cardType: 'multiple_choice', thumb: sipaThumb },
  { id: 'flappy', name: 'Flappy Buddy', line: 'Fly through the gap with the right answer', cardType: 'multiple_choice', thumb: flappyThumb },
]

export const catalogGame = (id: GameId) => CATALOG.find((g) => g.id === id)

export type CanPlay = { ok: true } | { ok: false; reason: string }

/**
 * Can this lesson play the game? Only a game in the lesson's assignment that is
 * 'playable' (enough approved questions, says the backend); else its reason.
 */
export function canPlay(game: Pick<CatalogGame, 'id'>, lesson: PlayLesson | undefined): CanPlay {
  const entry = lesson?.games.find((g) => g.id === game.id)
  if (!entry) return { ok: false, reason: 'Not in this lesson' }
  return entry.playable ? { ok: true } : { ok: false, reason: entry.reason ?? 'Not ready yet' }
}
