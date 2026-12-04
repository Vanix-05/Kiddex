// Student login and the Student's own data.
//   POST  /api/auth/student/check-code   { schoolId, code }       → { ok: true } (does NOT log in)
//   POST  /api/auth/student/first-login  { schoolId, code, pin }  → { token, student }
//   POST  /api/auth/student/login        { schoolId, pin }        → { token, student }
//   GET   /api/student/me                (Student token)          → { student }
//   PUT   /api/student/setup             { avatar, buddy, buddyName }  → { student }
//   PATCH /api/student/me                any of { look, name, nameShown, buddyName, seenIntroClip, seenBridgeCutscene } → { student }
//                                         look: 403 ITEM_LOCKED (a level item too early, or a building item not earned)
//   POST  /api/student/buildings/:building/finish  (Student token) → { student }  saves that building's badge (once)
//                                         404 NOT_FOUND for an unknown building
//                                         name: 400 BAD_NAME / NAME_NOT_KIND (src/content/studentName.ts)
// School ID + PIN code are two credentials, like a username and a password (rules in
// src/students/studentLogin.ts). A Student only ever reads and changes their own row.
// Never log a School ID, code, PIN code, hash or token.
import { Router, type RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { tooManyTries } from "../auth/authErrors";
import { currentStudentId, requireStudent } from "../auth/requireStudent";
import { makeStudentToken } from "../auth/tokens";
import { AVATARS, BUDDY_IDS, BUILDING_NAMES, LOOK_ITEMS, MAX_NICKNAME, badgeItemIn, isBuilding, lockedItemIn } from "../content/studentSetup";
import { checkName, MAX_NAME } from "../content/studentName";
import { nameInLobby } from "../lobby/lobbyKick";
import { AppError } from "../middleware/AppError";
import { studentLogin, studentWrongLogin, type StudentLoginRow } from "../students/studentLogin";
import { addStudentBadge, studentBadges, studentLoginStore, studentProfile, studentXp, updateStudentProfile } from "../students/studentStore";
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
  const { name: typed, ...rest } = patch;
  const changes: typeof rest & { name?: string } = rest;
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

// An island building finished (free practice): its badge is saved for good, which unlocks
// its Dress Up items. No stars or XP here (those stay with the Teacher's lessons).
studentRouter.post("/api/student/buildings/:building/finish", ...ownData, async (req, res) => {
  const building = String(req.params.building);
  if (!isBuilding(building)) throw new AppError(404, "NOT_FOUND", "That building isn’t open yet.");
  const student = await addStudentBadge(currentStudentId(req), building);
  if (!student) throw new AppError(401, "LOGIN_NEEDED", "Please log in again.");
  console.log(`[students] building finished: ${building}`);
  res.json({ student });
});
