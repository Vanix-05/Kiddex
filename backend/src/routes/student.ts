// Student login and the Student's own data.
//   POST  /api/auth/student/check-code   { schoolId, code }       → { ok: true } (does NOT log in)
//   POST  /api/auth/student/first-login  { schoolId, code, pin }  → { token, student }
//   POST  /api/auth/student/login        { schoolId, pin }        → { token, student }
//   GET   /api/student/me                (Student token)          → { student }
//   PUT   /api/student/setup             { avatar, buddy, buddyName }  → { student }
//   PATCH /api/student/me                any of { look, name, nameShown, buddyName, seenIntroClip, seenBridgeCutscene, seenPrivacyNote } → { student }
//                                         seenPrivacyNote: true = "I understand" on the privacy note (step 1b): saves the version + time
//                                         look: 403 ITEM_LOCKED (a level item too early, or a building item not earned)
//                                         look: 403 STAR_ITEM_NOT_OWNED (a Star Shop item not bought yet)
//   POST  /api/student/shop/buy    { id }  (Student token) → { student, starsLeft }  buys one Star Shop item
//                                         404 NOT_FOUND unknown item; 409 NOT_FOR_SALE / OWNED / NOT_ENOUGH_STARS
//   PUT   /api/student/room        { placed: [{ id, x, y, turn }] } → { student }  My Room furniture layout
//                                         403 FURNITURE_LOCKED (not free, not unlocked by level, not bought)
//   POST  /api/student/buildings/:building/finish  (Student token) → { student }  saves that building's badge (once)
//                                         404 NOT_FOUND for an unknown building
//                                         name: 400 BAD_NAME / NAME_NOT_KIND (src/content/studentName.ts)
//   POST  /api/student/space-center/complete (Student token) { stationId } → { student, rewarded }  saves that
//                                         station's badge (once, no stars or XP); 409 STATION_LOCKED out of order
// School ID + PIN code are two credentials, like a username and a password (rules in
// src/students/studentLogin.ts). A Student only ever reads and changes their own row.
// Never log a School ID, code, PIN code, hash or token.
import { Router, type RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { tooManyTries } from "../auth/authErrors";
import { currentStudentId, requireStudent } from "../auth/requireStudent";
import { makeStudentToken } from "../auth/tokens";
import { AVATARS, BUDDY_IDS, BUILDING_NAMES, LOOK_ITEMS, MAX_NICKNAME, SPACE_STATION_IDS, badgeItemIn, isBuilding, lockedItemIn } from "../content/studentSetup";
import { checkName, MAX_NAME } from "../content/studentName";
import { PRIVACY_NOTE_VERSION } from "../content/privacyVersions";
import { nameInLobby } from "../lobby/lobbyKick";
import { AppError } from "../middleware/AppError";
import { studentLogin, studentWrongLogin, type StudentLoginRow } from "../students/studentLogin";
import { addStudentBadge, buyShopItemOnce, completeSpaceStation, studentBadges, studentLoginStore, studentProfile, studentShopState, studentXp, updateStudentProfile } from "../students/studentStore";
import { ROOM_MAX_TILES, SHOP_ITEMS, buyProblem, canUseFurniture, isShopItem, starItemIn } from "../content/shop";
import { levelFromXp } from "../games/rewards";

export const studentRouter = Router();

const badRequest = (message: string) => new AppError(400, "BAD_REQUEST", message);

function parse<T>(schema: z.ZodType<T>, body: unknown, message?: string): T {
  const parsed = schema.safeParse(body ?? {});
  if (!parsed.success) throw badRequest(message ?? parsed.error.issues[0]?.message ?? "Something in the request is missing.");
  return parsed.data;
}

// ---------- Login ----------

// A whole class logs in from ONE school internet address at the same time, so the
// Teacher login's 20-per-15-minutes limit would block them. These three addresses
// share their own, bigger limit; the per-Student lock (5 wrong tries) is what
// protects each PIN code.
const studentLoginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, _res, next) => next(tooManyTries()),
});

const login = studentLogin(studentLoginStore);

const text = (max: number) => z.string().max(max);
const LOGIN_MESSAGE = "Please type your School ID and code.";
const CheckCodeBody = z.object({ schoolId: text(40), code: text(20) });
const FirstLoginBody = z.object({ schoolId: text(40), code: text(20), pin: text(20) });
const LoginBody = z.object({ schoolId: text(40), pin: text(20) });

/** `{ token, student }` for a Student whose code or PIN code was right. */
const loggedIn = async (row: StudentLoginRow) => {
  const student = await studentProfile(row.id);
  if (!student) throw studentWrongLogin();
  return { token: makeStudentToken(row), student };
};

studentRouter.post("/api/auth/student/check-code", studentLoginLimit, async (req, res) => {
  await login.checkCode(parse(CheckCodeBody, req.body, LOGIN_MESSAGE));
  res.json({ ok: true });
});

studentRouter.post("/api/auth/student/first-login", studentLoginLimit, async (req, res) => {
  const row = await login.firstLogin(parse(FirstLoginBody, req.body, LOGIN_MESSAGE));
  console.log("[students] first login: PIN code made");
  res.json(await loggedIn(row));
});

studentRouter.post("/api/auth/student/login", studentLoginLimit, async (req, res) => {
  const row = await login.login(parse(LoginBody, req.body, LOGIN_MESSAGE));
  res.json(await loggedIn(row));
});

// ---------- The Student's own data ----------

const nickname = z
  .string({ error: "The buddy’s name must be text." })
  .trim()
  .max(MAX_NICKNAME, `The buddy’s name can be at most ${MAX_NICKNAME} letters.`)
  .regex(/^[\p{L} ]*$/u, "The buddy’s name can only have letters and spaces.")
  .nullable()
  // Empty = the buddy's own name.
  .transform((name) => (name ? name.replace(/ {2,}/g, " ") : null));

const lookSchema = z
  .object({
    skin: z.enum(LOOK_ITEMS.skin),
    hair: z.enum(LOOK_ITEMS.hair),
    shirt: z.enum(LOOK_ITEMS.shirt),
    hairStyle: z.enum(LOOK_ITEMS.hairStyle),
    eyes: z.enum(LOOK_ITEMS.eyes),
    eyeColor: z.enum(LOOK_ITEMS.eyeColor),
    top: z.enum(LOOK_ITEMS.top),
    bottom: z.enum(LOOK_ITEMS.bottom),
    bottomColor: z.enum(LOOK_ITEMS.bottomColor),
    shoes: z.enum(LOOK_ITEMS.shoes),
    shoesColor: z.enum(LOOK_ITEMS.shoesColor),
    youExtra: z.enum(LOOK_ITEMS.youExtra),
    buddyColor: z.enum(LOOK_ITEMS.buddyColor),
    buddyExtra: z.enum(LOOK_ITEMS.buddyExtra),
    follower: z.enum(LOOK_ITEMS.follower),
    sparkyExtra: z.enum(LOOK_ITEMS.sparkyExtra),
  })
  .partial()
  .strict();

const SetupBody = z.object({
  avatar: z.enum(AVATARS, { error: "Please pick Boy or Girl." }),
  buddy: z.enum(BUDDY_IDS, { error: "Please pick a buddy." }),
  buddyName: nickname.optional(),
});

const PatchBody = z
  .object({
    look: lookSchema,
    buddyName: nickname,
    // The character's name: checked below (checkName) so the answer can say why.
    name: z.string({ error: "The name must be text." }).max(MAX_NAME * 3),
    nameShown: z.boolean(),
    seenIntroClip: z.boolean(),
    seenBridgeCutscene: z.boolean(),
    // Step 1b: "I understand" on the privacy note. Only true: it can't be un-seen.
    seenPrivacyNote: z.literal(true, { error: "Send seenPrivacyNote: true." }),
  })
  .partial()
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, "Nothing to save.");

const ownData: RequestHandler[] = [requireStudent];

studentRouter.get("/api/student/me", ...ownData, async (req, res) => {
  const student = await studentProfile(currentStudentId(req));
  if (!student) throw new AppError(401, "LOGIN_NEEDED", "Please log in again.");
  res.json({ student });
});

studentRouter.put("/api/student/setup", ...ownData, async (req, res) => {
  const { avatar, buddy, buddyName } = parse(SetupBody, req.body);
  const student = await updateStudentProfile(currentStudentId(req), { avatar, buddy, buddyName: buddyName ?? null });
  console.log("[students] setup saved");
  res.json({ student });
});

studentRouter.patch("/api/student/me", ...ownData, async (req, res) => {
  const patch = parse(PatchBody, req.body);
  const id = currentStudentId(req);
  // My Room Dress Up: an item locked to a higher level can't be saved (the screen locks it too).
  if (patch.look && lockedItemIn(patch.look, 0)) {
    const xp = await studentXp(id);
    if (xp === null) throw new AppError(401, "LOGIN_NEEDED", "Please log in again.");
    const locked = lockedItemIn(patch.look, levelFromXp(xp).level);
    if (locked) throw new AppError(403, "ITEM_LOCKED", `That one unlocks at level ${locked.level}. Keep playing to get there!`);
  }
  // Island building items (the doctor coat, ...): only after finishing that building.
  if (patch.look && badgeItemIn(patch.look, [])) {
    const badges = await studentBadges(id);
    if (badges === null) throw new AppError(401, "LOGIN_NEEDED", "Please log in again.");
    const missing = badgeItemIn(patch.look, badges);
    if (missing) throw new AppError(403, "ITEM_LOCKED", `Finish the ${BUILDING_NAMES[missing.badge]} to get that one!`);
  }
  // Star Shop looks (big bow, party top, ...): only once bought.
  if (patch.look && starItemIn(patch.look, [])) {
    const shop = await studentShopState(id);
    if (!shop) throw new AppError(401, "LOGIN_NEEDED", "Please log in again.");
    if (starItemIn(patch.look, shop.owned)) throw new AppError(403, "STAR_ITEM_NOT_OWNED", "Get that one in the Star Shop first!");
  }
  const { name: typed, seenPrivacyNote, ...rest } = patch;
  const changes: typeof rest & { name?: string; privacyNoteVersion?: number; privacyNoteSeenAt?: Date } = rest;
  if (seenPrivacyNote) {
    changes.privacyNoteVersion = PRIVACY_NOTE_VERSION;
    changes.privacyNoteSeenAt = new Date();
  }
  if (typed !== undefined) {
    const checked = checkName(typed);
    if (!checked.ok) {
      throw checked.reason === "NAME_NOT_KIND"
        ? new AppError(400, "NAME_NOT_KIND", "That word isn’t kind. Please type another name.")
        : new AppError(400, "BAD_NAME", `Please type 2 to ${MAX_NAME} letters. Spaces and . - ' are OK too.`);
    }
    changes.name = checked.name;
  }
  const student = await updateStudentProfile(id, changes);
  // Classmates in the Lobby see the change right away (only a shown name is ever sent).
  if (typed !== undefined || patch.nameShown !== undefined) nameInLobby(id, student.nameShown && student.name ? student.name : "");
  res.json({ student });
});

// An island building finished: its badge is saved for good, which unlocks
// its Dress Up items.
studentRouter.post("/api/student/buildings/:building/finish", ...ownData, async (req, res) => {
  const building = String(req.params.building);
  if (!isBuilding(building)) throw new AppError(404, "NOT_FOUND", "That building isn’t open yet.");
  const student = await addStudentBadge(currentStudentId(req), building);
  if (!student) throw new AppError(401, "LOGIN_NEEDED", "Please log in again.");
  console.log(`[students] building finished: ${building}`);
  res.json({ student });
});

// Space Center station completion: saves the station badge once (badge only, no stars or XP), stations in order.
const SpaceStationBody = z.object({ stationId: z.enum(SPACE_STATION_IDS) }).strict();

studentRouter.post("/api/student/space-center/complete", ...ownData, async (req, res) => {
  const { stationId } = parse(SpaceStationBody, req.body);
  const result = await completeSpaceStation(currentStudentId(req), stationId);
  if (!result) throw new AppError(401, "LOGIN_NEEDED", "Please log in again.");
  if ("locked" in result) {
    throw new AppError(409, "STATION_LOCKED", "Finish the previous Space Center station first!");
  }
  console.log(`[students] space station completed: ${stationId} (new badge=${result.rewarded})`);
  res.json(result);
});

// ---------- Star Shop (My Room) ----------

const BuyBody = z.object({ id: z.string().max(40) }).strict();

const BUY_MESSAGES = {
  NOT_FOR_SALE: "That one isn’t sold: it unlocks by itself.",
  OWNED: "You already have that one!",
  NOT_ENOUGH_STARS: "Not enough stars yet. Win more in your games!",
} as const;

studentRouter.post("/api/student/shop/buy", ...ownData, async (req, res) => {
  const { id: itemId } = parse(BuyBody, req.body);
  if (!isShopItem(itemId)) throw new AppError(404, "NOT_FOUND", "That item isn’t in the Star Shop.");
  const id = currentStudentId(req);
  // Two tries: if another tap spent stars in between, read again and check again.
  for (let attempt = 0; attempt < 2; attempt++) {
    const shop = await studentShopState(id);
    if (!shop) throw new AppError(401, "LOGIN_NEEDED", "Please log in again.");
    const problem = buyProblem(itemId, shop.owned, shop.starsLeft);
    if (problem) throw new AppError(409, problem, BUY_MESSAGES[problem]);
    const price = (SHOP_ITEMS[itemId] as { stars?: number }).stars!;
    if (await buyShopItemOnce(id, itemId, price, shop.starsSpent)) {
      const student = await studentProfile(id);
      if (!student) throw new AppError(401, "LOGIN_NEEDED", "Please log in again.");
      console.log(`[students] star shop: bought ${itemId}`);
      res.json({ student, starsLeft: shop.starsLeft - price });
      return;
    }
  }
  throw new AppError(409, "TRY_AGAIN", "Something changed. Please tap Buy again.");
});

const tile = z.number().finite().min(0).max(ROOM_MAX_TILES);
const RoomBody = z
  .object({
    placed: z
      .array(z.object({ id: z.string().max(40), x: tile, y: tile, turn: z.union([z.literal(0), z.literal(1)]) }).strict())
      .max(Object.keys(SHOP_ITEMS).length),
  })
  .strict();

studentRouter.put("/api/student/room", ...ownData, async (req, res) => {
  const { placed } = parse(RoomBody, req.body);
  if (new Set(placed.map((p) => p.id)).size !== placed.length) throw badRequest("Each piece can be placed once.");
  const id = currentStudentId(req);
  const shop = await studentShopState(id);
  if (!shop) throw new AppError(401, "LOGIN_NEEDED", "Please log in again.");
  const level = levelFromXp(shop.xp).level;
  const locked = placed.find((p) => !canUseFurniture(p.id, level, shop.owned));
  if (locked) throw new AppError(403, "FURNITURE_LOCKED", "That one isn’t yours yet. Check the Star Shop!");
  const student = await updateStudentProfile(id, { room: placed });
  res.json({ student });
});
