// The Admin's game switches (the Admin page's Games tab): a game can be turned off for
// the whole school. An off game leaves the Teacher's game list and every pack the
// Students see (src/games/packs.ts leaves it out, so a pack is done without it).
// Turning it back on brings it back. Rounds already played are kept.
// Only off games have a row (GameSwitch). Read on almost every Student and Teacher page,
// so the list is kept in memory and read again after a change (one server on Render).
import { GAME_IDS, type GameId } from "../content/questionCard";
import { prisma } from "../db/prisma";

const isGame = (g: string): g is GameId => (GAME_IDS as readonly string[]).includes(g);

/** How long the remembered list is trusted (a second server would catch up after this). */
const KEEP_MS = 60_000;
let kept: { at: number; off: Set<GameId> } | null = null;

/** The games the Admin turned off. */
export async function offGames(): Promise<Set<GameId>> {
  if (kept && Date.now() - kept.at < KEEP_MS) return kept.off;
  const rows = await prisma.gameSwitch.findMany({ where: { off: true }, select: { gameId: true } });
  const off = new Set(rows.map((r) => r.gameId).filter(isGame));
  kept = { at: Date.now(), off };
  return off;
}

/** Turns a game off or on for the whole school. */
export async function setGameOff(gameId: GameId, off: boolean): Promise<Set<GameId>> {
  if (off) await prisma.gameSwitch.upsert({ where: { gameId }, create: { gameId, off: true }, update: { off: true } });
  else await prisma.gameSwitch.deleteMany({ where: { gameId } });
  kept = null;
  return offGames();
}

/** For tests: forget the remembered list. */
export function forgetOffGames() {
  kept = null;
}
