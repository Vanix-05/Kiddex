// Teacher login and the Teacher's own password.
//   POST  /api/auth/teacher/login          { email, password } -> { token, teacher: { id, name, email } }
//   GET   /api/auth/me                     (needs a token) -> { teacher: { id, name, email },
//                                                              password: { temporary, noteHidden } }
//   POST  /api/auth/teacher/password       (needs a token) { currentPassword, newPassword } -> { token }
//   PATCH /api/auth/teacher/password-note  (needs a token) { hidden: true } -> { ok: true }
//   PATCH /api/auth/teacher/admin-visit-note (needs a token) { seen: true } -> { ok: true }
//   POST  /api/auth/teacher/terms          (needs a token) { version } -> { ok: true }   "I agree" (step 1b)
// Revision step 1b: /api/auth/me also answers `terms: { version, accepted }`. accepted is
// false until the Teacher agreed to this version (then the planner shows "Before you start").
// In Admin mode it is always true: only the Teacher can agree, never the Admin for them.
// Revision step 7: /api/auth/me also answers `adminVisit` = the newest time the Admin
// opened this Teacher's classes (Admin mode) since the Teacher last closed that note:
// { at, minutes, count } or null. In Admin mode it answers `adminMode: true` instead.
// The login rules (wrong login, lock, per-computer limit) are shared with the admin
// login: src/auth/accountLogin.ts. A wrong current password counts toward the same
// 5-tries lock as the login.
//
// There is no logout address: the browser simply forgets the token (it lives in
// sessionStorage, so closing the tab also logs out). Old tokens stop working when
// the password is changed or reset (tokenVersion goes up) or an admin turns the
// account off. Never log a password, a hash or a token.
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { isLockedNow, loginHandlers, loginNeeded, wrongTryChanges } from "../auth/accountLogin";
import { fromDb, tooManyTries } from "../auth/authErrors";
import { checkPassword, hashPassword, MAX_PASSWORD_LENGTH, passwordProblem } from "../auth/passwords";
import { requireTeacher } from "../auth/requireTeacher";
import { makeTeacherToken } from "../auth/tokens";
import { TERMS_VERSION } from "../content/privacyVersions";
import { prisma } from "../db/prisma";
import { AppError } from "../middleware/AppError";

export const authRouter = Router();

const accountOff = () =>
  new AppError(403, "ACCOUNT_OFF", "This account is turned off. Please ask your school's KIDDEX admin.");

authRouter.post(
  "/api/auth/teacher/login",
  ...loginHandlers("teacher", {
    // Checked only after a right password, so a wrong one still gets WRONG_LOGIN.
    afterRightPassword: (teacher) => {
      if (!teacher.active) throw accountOff();
    },
  }),
);

// In Admin mode (the Admin's "Open as Teacher" token) the Teacher's own password is
// off limits: no change, no sticky note, and `adminMode: true` tells the planner.
const adminModeNoPassword = () =>
  new AppError(403, "ADMIN_MODE", "In Admin mode you can't change this Teacher's password. Use Reset password on the Admin page.");

authRouter.get("/api/auth/me", requireTeacher, async (req, res) => {
  const teacher = req.teacher!;
  const flags = await fromDb(() =>
    prisma.teacher.findUnique({
      where: { id: teacher.id },
      select: { passwordIsTemporary: true, passwordNoteHidden: true, adminVisitSeenAt: true, termsVersion: true },
    }),
  );
  if (!flags) throw loginNeeded();
  const { adminId, ...shown } = teacher;
  if (adminId) {
    res.json({
      teacher: shown,
      password: { temporary: false, noteHidden: true },
      terms: { version: TERMS_VERSION, accepted: true },
      adminMode: true,
    });
    return;
  }
  res.json({
    teacher: shown,
    password: { temporary: flags.passwordIsTemporary, noteHidden: flags.passwordNoteHidden },
    terms: { version: TERMS_VERSION, accepted: (flags.termsVersion ?? 0) >= TERMS_VERSION },
    adminVisit: await fromDb(() => adminVisitSince(teacher.id, flags.adminVisitSeenAt)),
  });
});

// ---------- Terms and privacy (step 1b) ----------

const TermsSchema = z.object({ version: z.number({ error: "Send the version you agreed to." }).int() }).strict();

// "I agree": saves the version and the time (RA 10173 Sec. 3(b); NPC Circular 2023-04:
// consent kept on record). Only the current version can be agreed to, so an old open
// tab can't agree to text the Teacher never saw. Only the Teacher, never the Admin.
authRouter.post("/api/auth/teacher/terms", requireTeacher, async (req, res) => {
  const parsed = TermsSchema.safeParse(req.body ?? {});
  if (!parsed.success) throw new AppError(400, "BAD_REQUEST", parsed.error.issues[0]?.message ?? "Send the version you agreed to.");
  if (req.teacher!.adminId) throw new AppError(403, "ADMIN_MODE", "Only the Teacher can agree to the terms.");
  if (parsed.data.version !== TERMS_VERSION) {
    throw new AppError(409, "TERMS_CHANGED", "The terms were updated. Please reload the page and read them again.");
  }
  await fromDb(() =>
    prisma.teacher.update({
      where: { id: req.teacher!.id },
      data: { termsVersion: TERMS_VERSION, termsAcceptedAt: new Date() },
      select: { id: true },
    }),
  );
  console.log("[auth] Teacher agreed to the terms");
  res.json({ ok: true });
});

// ---------- The Teacher's own password ----------

/** Per computer (IP), on this address only: at most 20 tries per 15 minutes (like the login). */
const passwordLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, _res, next) => next(tooManyTries()),
});

const ChangePasswordSchema = z.object({
  currentPassword: z.string().max(MAX_PASSWORD_LENGTH),
  // Its length rule (8 to 200) is checked by passwordProblem, for a friendly message.
  newPassword: z.string(),
});

const badPassword = (message: string) => new AppError(400, "BAD_PASSWORD", message);
// 400, not 401: the login did not end, the Teacher only typed the wrong password.
const wrongCurrentPassword = () => new AppError(400, "WRONG_CURRENT_PASSWORD", "That's not your current password.");
const samePassword = () => new AppError(400, "SAME_PASSWORD", "Pick a new password, not the one you have now.");

authRouter.post("/api/auth/teacher/password", passwordLimit, requireTeacher, async (req, res) => {
  const parsed = ChangePasswordSchema.safeParse(req.body ?? {});
  if (!parsed.success) throw new AppError(400, "BAD_REQUEST", "Please type your current and new password.");
  const { currentPassword, newPassword } = parsed.data;
  if (!currentPassword) throw new AppError(400, "BAD_REQUEST", "Type your current password.");
  if (req.teacher!.adminId) throw adminModeNoPassword();
  const problem = passwordProblem(newPassword);
  if (problem) throw badPassword(problem);
  const id = req.teacher!.id;

  const account = await fromDb(() =>
    prisma.teacher.findUnique({ where: { id }, select: { passwordHash: true, failedLogins: true, lockedUntil: true } }),
  );
  if (!account) throw loginNeeded();

  // Locked (by wrong logins or wrong current passwords): even the right password waits.
  if (isLockedNow(account.lockedUntil)) throw tooManyTries();

  if (!(await checkPassword(currentPassword, account.passwordHash))) {
    await fromDb(() => prisma.teacher.update({ where: { id }, data: wrongTryChanges(account.failedLogins), select: { id: true } }));
    throw wrongCurrentPassword();
  }
  if (newPassword === currentPassword) throw samePassword();

  const passwordHash = await hashPassword(newPassword);
  const updated = await fromDb(
    () =>
      prisma.teacher.update({
        where: { id },
        data: {
          passwordHash,
          // Every other computer logged in as this Teacher is logged out.
          tokenVersion: { increment: 1 },
          failedLogins: 0,
          lockedUntil: null,
          passwordIsTemporary: false,
          passwordNoteHidden: true,
        },
        select: { id: true, tokenVersion: true },
      }),
    { retry: false },
  );
  console.log("[auth] Teacher changed their password");
  // A new token for this tab only, made from the updated account.
  res.json({ token: makeTeacherToken(updated) });
});

/**
 * The Admin's visits to this Teacher's classes since the Teacher closed the note:
 * the newest one (when, how long) and how many. Transparency for the Teacher
 * (RA 10173): the Admin never enters quietly.
 */
async function adminVisitSince(teacherId: string, seenAt: Date | null) {
  const where = { teacherId, kind: "mode", ...(seenAt ? { createdAt: { gt: seenAt } } : {}) };
  const [latest, count] = await Promise.all([
    prisma.adminLog.findFirst({ where: { ...where, action: "mode_open" }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
    prisma.adminLog.count({ where: { ...where, action: "mode_open" } }),
  ]);
  if (!latest) return null;
  const exit = await prisma.adminLog.findFirst({
    where: { teacherId, action: "mode_exit", createdAt: { gte: latest.createdAt } },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
  });
  const minutes = exit ? Math.max(1, Math.round((exit.createdAt.getTime() - latest.createdAt.getTime()) / 60_000)) : null;
  return { at: latest.createdAt.toISOString(), minutes, count };
}

const VisitNoteSchema = z.object({ seen: z.literal(true, { error: "Send seen: true." }) });

authRouter.patch("/api/auth/teacher/admin-visit-note", requireTeacher, async (req, res) => {
  const parsed = VisitNoteSchema.safeParse(req.body ?? {});
  if (!parsed.success) throw new AppError(400, "BAD_REQUEST", parsed.error.issues[0]?.message ?? "Send seen: true.");
  // Only the Teacher closes it: the Admin can't hide their own visit.
  if (req.teacher!.adminId) throw new AppError(403, "ADMIN_MODE", "Only the Teacher can close this note.");
  await fromDb(() =>
    prisma.teacher.update({ where: { id: req.teacher!.id }, data: { adminVisitSeenAt: new Date() }, select: { id: true } }),
  );
  res.json({ ok: true });
});

const NoteSchema = z.object({ hidden: z.literal(true, { error: "Send hidden: true." }) });

authRouter.patch("/api/auth/teacher/password-note", requireTeacher, async (req, res) => {
  const parsed = NoteSchema.safeParse(req.body ?? {});
  if (!parsed.success) throw new AppError(400, "BAD_REQUEST", parsed.error.issues[0]?.message ?? "Send hidden: true.");
  if (req.teacher!.adminId) throw adminModeNoPassword();
  await fromDb(() =>
    prisma.teacher.update({ where: { id: req.teacher!.id }, data: { passwordNoteHidden: true }, select: { id: true } }),
  );
  res.json({ ok: true });
});
