/**
 * The dev Lobby's Star Students board (/dev/lobby?board=week|new|first|hidden): a class of
 * 31 with the Student at #14, so every part of the card shows. No backend here.
 */
import type { BoardKid, StarBoard } from '../Lobby/board/starBoard'
import type { Avatar } from '../../setup/avatar'
import type { Look } from '../../setup/customizeData'

type Row = [name: string, avatar: Avatar, look: Look, xp: number]
const g = (hair: string, hairStyle: string, shirt: string, skin: string): [Avatar, Look] => ['girl', { hair, hairStyle, shirt, skin } as Look]
const b = (hair: string, hairStyle: string, shirt: string, skin: string): [Avatar, Look] => ['boy', { hair, hairStyle, shirt, skin } as Look]
const row = (name: string, [avatar, look]: [Avatar, Look], xp: number): Row => [name, avatar, look, xp]

const CLASS: Row[] = [
  row('Mia', g('black', 'pigtails', 'pink', 'skin4'), 345),
  row('Jomar', b('black', 'curly', 'teal', 'skin5'), 310),
  row('', g('dark', 'bob', 'purple', 'skin3'), 290),
  row('Leo', b('brown', 'sideswept', 'blue', 'skin4'), 265),
  row('Kaye', g('auburn', 'bangs', 'green', 'skin2'), 240),
  row('', b('black', 'classic', 'red', 'skin6'), 225),
  row('Andrea', g('black', 'soft', 'yellow', 'skin5'), 210),
  row('', b('dark', 'curtain', 'navy', 'skin3'), 195),
  row('Rica', g('brown', 'pigtails', 'mint', 'skin4'), 190),
  row('', b('black', 'curly', 'peach', 'skin5'), 180),
  row('Carlo', b('brown', 'classic', 'green', 'skin4'), 175),
  row('', g('black', 'bangs', 'rose', 'skin3'), 170),
  row('Joshua', b('dark', 'sideswept', 'grey', 'skin5'), 160),
  row('Ana', ['girl', { hair: 'ginger', shirt: 'mint', youExtra: 'flower' } as Look], 150),
  row('', b('black', 'curtain', 'teal', 'skin4'), 140),
  row('Sofia', g('dark', 'soft', 'blue', 'skin2'), 130),
  row('', g('black', 'bob', 'peach', 'skin5'), 120),
  row('Nico', b('brown', 'curly', 'yellow', 'skin3'), 110),
  row('', b('black', 'classic', 'purple', 'skin6'), 100),
  row('Trixie', g('auburn', 'pigtails', 'teal', 'skin3'), 95),
  row('', g('dark', 'bangs', 'green', 'skin4'), 85),
  row('Kyle', b('dark', 'sideswept', 'red', 'skin4'), 75),
  row('Jasmine', g('black', 'soft', 'pink', 'skin6'), 60),
  row('Marco', b('black', 'curtain', 'grey', 'skin4'), 30),
  row('', b('brown', 'classic', 'blue', 'skin3'), 15),
  row('', b('black', 'sideswept', 'teal', 'skin5'), 0),
  row('Patty', g('dark', 'bangs', 'purple', 'skin4'), 0),
  row('', b('dark', 'curly', 'green', 'skin6'), 0),
  row('', g('black', 'soft', 'red', 'skin3'), 0),
]
const ME = 13

const kid = (i: number): BoardKid => ({ name: CLASS[i][0], avatar: CLASS[i][1], look: CLASS[i][2], me: i === ME })
const byName = (a: BoardKid, z: BoardKid) => (a.name ? 0 : 1) - (z.name ? 0 : 1) || a.name.localeCompare(z.name)

export type SampleBoardMode = 'week' | 'new' | 'first' | 'hidden'

export function sampleBoard(mode: SampleBoardMode): StarBoard {
  if (mode === 'hidden') return { hidden: true }
  const lastWeek = { top: [{ ...kid(2), place: 1 }, { ...kid(0), place: 2 }, { ...kid(5), place: 3 }], improved: [kid(3)] }
  const played = CLASS.map((_, i) => i).filter((i) => CLASS[i][3] > 0)
  // Monday before anyone plays: last week's final board ('first' = the very first week, nothing to show).
  if (mode === 'new' || mode === 'first')
    return {
      hidden: false,
      week: { from: '2026-12-21', to: '2026-12-27' },
      top: [],
      others: [],
      notPlayed: CLASS.map((_, i) => kid(i)).sort(byName),
      me: { rank: null, xp: 0, lastWeekXp: 150, xpToTop: 1 },
      lastWeek: mode === 'first' ? { top: [], improved: [] } : lastWeek,
      lastWeekBoard:
        mode === 'first'
          ? null
          : {
              top: played.slice(0, 10).map((i, n) => ({ ...kid(i), rank: n + 1, xp: CLASS[i][3] })),
              others: played.slice(10).map(kid).sort(byName),
              myRank: 14,
            },
    }
  return {
    hidden: false,
    week: { from: '2026-12-14', to: '2026-12-20' },
    top: played.slice(0, 10).map((i, n) => ({ ...kid(i), rank: n + 1, xp: CLASS[i][3] })),
    others: played.slice(10).map(kid).sort(byName),
    notPlayed: CLASS.map((_, i) => i).filter((i) => CLASS[i][3] === 0).map(kid).sort(byName),
    me: { rank: 14, xp: 150, lastWeekXp: 95, xpToTop: 31 },
    lastWeek,
    lastWeekBoard: null,
  }
}
