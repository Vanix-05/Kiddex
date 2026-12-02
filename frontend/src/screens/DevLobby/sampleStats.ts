/**
 * Dev only (/dev/lobby): sample Stats, the same Student as SAMPLE_PROGRESS.
 * `all`: every sticker earned (&allStickers), to see all 15 designs.
 */
import { SAMPLE_PROGRESS } from '../../games/dev/sampleCards'
import { STICKERS } from '../Lobby/stats/stickers'
import type { StudentStats } from '../Lobby/stats/studentStats'

const GOT = new Set(['first-game', 'tried-them-all', 'streak-3', 'right-50', 'first-3-stars', 'on-my-own', 'perfect-round'])
const DAYS = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']
const PLAYED = [true, false, true, true, true, false, false]

export const sampleStats = (all = false): StudentStats => ({
  progress: SAMPLE_PROGRESS,
  bestStreak: 5,
  week: { days: DAYS.map((day, i) => ({ day, played: PLAYED[i]! })), today: 4 },
  totals: { rightAnswers: 142, rounds: 23, topics: 4 },
  stickers: STICKERS.map((s) => ({ id: s.id, got: all || GOT.has(s.id) })),
})
