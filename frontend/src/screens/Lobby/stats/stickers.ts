/**
 * My Room's Stats: the 15 stickers, in page order (5 groups of 3).
 * The ids and their order must match backend/src/games/stats.ts, which decides
 * when each one is earned (`npm run test-stats` in backend/ checks it).
 */
export const STICKERS = [
  // Playing
  { id: 'first-game', name: 'First game', hint: 'Play your first game' },
  { id: 'tried-them-all', name: 'Tried them all', hint: 'Play all 3 games' },
  { id: 'games-25', name: '25 games', hint: 'Play 25 games' },
  // Streaks
  { id: 'streak-3', name: '3-day streak', hint: 'Play 3 days in a row' },
  { id: 'streak-7', name: '7-day streak', hint: 'Play 7 days in a row' },
  { id: 'streak-14', name: '14-day streak', hint: 'Play 14 days in a row' },
  // Right answers
  { id: 'right-50', name: '50 right', hint: 'Get 50 answers right' },
  { id: 'right-250', name: '250 right', hint: 'Get 250 answers right' },
  { id: 'right-1000', name: '1,000 right', hint: 'Get 1,000 answers right' },
  // Stars
  { id: 'first-3-stars', name: 'First 3 stars', hint: 'Get 3 stars in a game' },
  { id: 'stars-250', name: '250 stars', hint: 'Win 250 stars' },
  { id: 'stars-everywhere', name: '3 stars everywhere', hint: 'Get 3 stars in all 3 games' },
  // Smart moves
  { id: 'on-my-own', name: 'On my own', hint: 'Finish a game with no Buddy Help' },
  { id: 'perfect-round', name: 'Perfect round', hint: 'Get every answer right with no Buddy Help' },
  { id: 'topic-master', name: 'Topic master', hint: 'Reach Hard in a topic' },
] as const

export type StickerId = (typeof STICKERS)[number]['id']

export interface StickerGroup {
  title: string
  ids: readonly StickerId[]
}

/** The 5 groups on the Stickers page, in order (3 stickers each, in STICKERS order). */
export const STICKER_GROUPS: readonly StickerGroup[] = [
  { title: 'Playing', ids: ['first-game', 'tried-them-all', 'games-25'] },
  { title: 'Streaks', ids: ['streak-3', 'streak-7', 'streak-14'] },
  { title: 'Right answers', ids: ['right-50', 'right-250', 'right-1000'] },
  { title: 'Stars', ids: ['first-3-stars', 'stars-250', 'stars-everywhere'] },
  { title: 'Smart moves', ids: ['on-my-own', 'perfect-round', 'topic-master'] },
]

export const stickerOf = (id: StickerId) => STICKERS.find((s) => s.id === id)!
