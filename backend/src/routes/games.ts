// The games the Admin turned off (src/games/gameSwitches.ts), for the Teacher's game
// lists and the Teacher's previews:
//   GET /api/games/off   -> { off: GameId[] }
// No login needed: it only names games, nothing about anyone.
import { Router } from "express";
import { GAME_IDS } from "../content/questionCard";
import { fromDb } from "../auth/authErrors";
import { offGames } from "../games/gameSwitches";

export const gamesRouter = Router();

gamesRouter.get("/api/games/off", async (_req, res) => {
  const off = await fromDb(() => offGames());
  res.json({ off: GAME_IDS.filter((g) => off.has(g)) });
});
