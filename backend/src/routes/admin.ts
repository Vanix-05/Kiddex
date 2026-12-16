// The Admin page: admin login and Teacher accounts. For sections, Students and
// lessons it shows TOTALS ONLY (numbers, never names, School IDs, scores or lists).
//   POST  /api/admin/login                         { email, password } -> { token, admin }
//   GET   /api/admin/me                            -> { admin }
//   GET   /api/admin/stats                         -> the 7 totals (src/admin/adminStats.ts)
//   GET   /api/admin/overview                      -> School overview, numbers only (src/admin/schoolOverview.ts)
//   GET   /api/admin/teachers                      all Teachers, newest first
//   POST  /api/admin/teachers                      { name, email } -> 201 { teacher, temporaryPassword }
//   POST  /api/admin/teachers/:id/reset-password   -> { teacher, temporaryPassword }
//   PATCH /api/admin/teachers/:id                  { active } -> { teacher }
//   POST  /api/admin/teachers/:id/admin-mode       "Open as Teacher" -> { token, teacher, endsAt }
//   GET   /api/admin/log                           the Activity log, newest first (at most 300 rows)
//   GET   /api/admin/games                         every game: on or off, packs using it
//   PATCH /api/admin/games/:gameId                 { off } -> turn a game off or on for the whole school
// Revision step 7 (Admin as "game master"): the Admin can open any Teacher's classes
// for 30 minutes (Admin mode, routes/adminMode.ts) and every change is in the
// Activity log (src/admin/adminLog.ts). Rows can't be edited or deleted.
// Everything except the login needs requireAdmin. There is no delete address on
// purpose (it can't be undone). A temporary password is only ever in the answer:
// never logged (the error log only has the code and the address).
import { Router } from "express";
import { z } from "zod";
import { loginHandlers } from "../auth/accountLogin";
import { addLog, readLog } from "../admin/adminLog";
import { readAdminStats } from "../admin/adminStats";
import { schoolOverview } from "../admin/schoolOverview";
import { loadRounds } from "../store/reportStore";
import { accountTables } from "../auth/accounts";
import { ADMIN_MODE_MINUTES, makeAdminModeToken } from "../auth/tokens";
import { createAccount, resetAccountPassword } from "../auth/accounts";
import { fromDb } from "../auth/authErrors";
import { cleanEmail } from "../auth/passwords";
import { requireAdmin } from "../auth/requireAdmin";
import { GAME_IDS, type GameId } from "../content/questionCard";
import { offGames, setGameOff } from "../games/gameSwitches";
import { GAME_NAMES } from "../store/assignmentStore";
import { prisma } from "../db/prisma";
import { AppError } from "../middleware/AppError";

export const adminRouter = Router();

const teacherNotFound = () => new AppError(404, "TEACHER_NOT_FOUND", "We could not find this Teacher.");
const badRequest = (message: string) => new AppError(400, "BAD_REQUEST", message);

/** The fields the Admin page shows for a Teacher. Never the hash. */
const TEACHER_FIELDS = {
  id: true,
  name: true,
  email: true,
  active: true,
  lastLoginAt: true,
  createdAt: true,
  _count: { select: { lessons: true } },
} as const;

type TeacherRow = {
  id: string;
  name: string;
  email: string;
  active: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  _count: { lessons: number };
};

function teacherView({ _count, ...teacher }: TeacherRow) {
  return { ...teacher, lessonCount: _count.lessons };
}

async function findTeacher(id: string) {
  const teacher = await fromDb(() => prisma.teacher.findUnique({ where: { id }, select: TEACHER_FIELDS }));
  if (!teacher) throw teacherNotFound();
  return teacher;
}

// ---------- Admin login ----------

adminRouter.post("/api/admin/login", ...loginHandlers("admin"));

adminRouter.get("/api/admin/me", requireAdmin, (req, res) => {
  res.json({ admin: req.admin });
});

// ---------- Totals (numbers only) ----------

adminRouter.get("/api/admin/stats", requireAdmin, async (_req, res) => {
  const stats = await fromDb(() =>
    readAdminStats({
      teachers: () => prisma.teacher.count(),
      activeTeachers: () => prisma.teacher.count({ where: { active: true } }),
      sections: () => prisma.section.count(),
      // Active Students only: removed ones don't count.
      students: () => prisma.student.count({ where: { removedAt: null } }),
      // Active Students who finished making their PIN code.
      registeredStudents: () => prisma.student.count({ where: { removedAt: null, pinHash: { not: null } } }),
      lessons: () => prisma.lesson.count(),
      approvedLessons: () => prisma.lesson.count({ where: { status: "approved" } }),
    }),
  );
  res.json(stats);
});

// ---------- School overview (numbers only) ----------

// Every section with its registered Students (the same rule as the Teacher's Progress
// page), then all their rounds + answers in 2 queries. Fine for one school in the MVP;
// if it gets slow later, the next step is a saved mastery table.
adminRouter.get("/api/admin/overview", requireAdmin, async (_req, res) => {
  const sections = await fromDb(() =>
    prisma.section.findMany({
      orderBy: [{ grade: "asc" }, { name: "asc" }],
      select: {
        id: true,
        grade: true,
        name: true,
        teacher: { select: { id: true, name: true, active: true } },
        students: {
          where: { removedAt: null, OR: [{ registeredAt: { not: null } }, { gameRounds: { some: {} } }] },
          select: { id: true },
        },
      },
    }),
  );
  const input = sections.map(({ students, ...s }) => ({ ...s, studentIds: students.map((st) => st.id) }));
  const rounds = await fromDb(() => loadRounds(input.flatMap((s) => s.studentIds)));
  res.json(schoolOverview(input, rounds));
});

// ---------- Teacher accounts ----------

adminRouter.use("/api/admin/teachers", requireAdmin);

adminRouter.get("/api/admin/teachers", async (_req, res) => {
  const teachers = await fromDb(() => prisma.teacher.findMany({ orderBy: { createdAt: "desc" }, select: TEACHER_FIELDS }));
  res.json(teachers.map(teacherView));
});

const NewTeacherSchema = z.object({
  name: z
    .string({ error: "Please type the Teacher's name." })
    .trim()
    .min(2, "The name needs at least 2 characters.")
    .max(60, "The name can be at most 60 characters."),
  email: z.string({ error: "Please type the Teacher's email." }).max(320, "This email is too long."),
});

adminRouter.post("/api/admin/teachers", async (req, res) => {
  const parsed = NewTeacherSchema.safeParse(req.body ?? {});
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Please check the name and email.");
  const email = cleanEmail(parsed.data.email);
  if (!email) throw badRequest("This email does not look right. Please check it.");

  // One try only: it makes a password (409 EMAIL_TAKEN passes through).
  const { account, temporaryPassword } = await fromDb(() => createAccount("teacher", { name: parsed.data.name, email }), {
    retry: false,
  });
  console.log("[admin] Teacher account made");
  await addLog({
    adminId: req.admin!.id,
    kind: "account",
    action: "account_add",
    teacherId: account.id,
    teacherName: parsed.data.name,
    text: `Added Teacher ${parsed.data.name}`,
    detail: email,
  });
  res.status(201).json({ teacher: teacherView(await findTeacher(account.id)), temporaryPassword });
});

adminRouter.post("/api/admin/teachers/:id/reset-password", async (req, res) => {
  const { id, name, email } = await findTeacher(req.params.id);
  const { temporaryPassword } = await fromDb(() => resetAccountPassword("teacher", id), { retry: false });
  console.log("[admin] Teacher password reset");
  await addLog({
    adminId: req.admin!.id,
    kind: "account",
    action: "account_reset",
    teacherId: id,
    teacherName: name,
    text: `Reset the password of ${name}`,
    detail: email,
  });
  res.json({ teacher: teacherView(await findTeacher(id)), temporaryPassword });
});

const ActiveSchema = z.object({ active: z.boolean({ error: "Send active: true or false." }) });

adminRouter.patch("/api/admin/teachers/:id", async (req, res) => {
  const parsed = ActiveSchema.safeParse(req.body ?? {});
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Send active: true or false.");
  const { id } = await findTeacher(req.params.id);
  const { active } = parsed.data;

  const teacher = await fromDb(() =>
    prisma.teacher.update({
      where: { id },
      // Turning off also signs the Teacher out everywhere. Lessons are kept.
      data: active ? { active: true } : { active: false, tokenVersion: { increment: 1 } },
      select: TEACHER_FIELDS,
    }),
  );
  console.log(`[admin] Teacher account turned ${active ? "on" : "off"}`);
  await addLog({
    adminId: req.admin!.id,
    kind: "account",
    action: active ? "account_on" : "account_off",
    teacherId: id,
    teacherName: teacher.name,
    text: `Turned ${active ? "on" : "off"} ${teacher.name}`,
    detail: teacher.email,
  });
  res.json({ teacher: teacherView(teacher) });
});

// ---------- Admin mode: "Open as Teacher" (revision step 7) ----------

// A 30-minute Teacher token that also names the Admin (src/auth/tokens.ts). Works for a
// Teacher who is turned off too, so the Admin can look after their Students. It never
// changes the Teacher's own login (last login, password, other devices).
adminRouter.post("/api/admin/teachers/:id/admin-mode", async (req, res) => {
  const { id, name, email } = await findTeacher(req.params.id);
  const teacher = await fromDb(() => accountTables.teacher.findForCheck(id));
  const admin = await fromDb(() => accountTables.admin.findForCheck(req.admin!.id));
  if (!teacher) throw teacherNotFound();
  if (!admin) throw new AppError(401, "LOGIN_NEEDED", "Please log in again.");
  const token = makeAdminModeToken(teacher, admin);
  const endsAt = new Date(Date.now() + ADMIN_MODE_MINUTES * 60_000).toISOString();
  await addLog({
    adminId: admin.id,
    kind: "mode",
    action: "mode_open",
    teacherId: id,
    teacherName: name,
    text: `Opened ${name}’s classes`,
    detail: "Admin mode started",
  });
  console.log("[admin] Admin mode opened");
  res.json({ token, teacher: { id, name, email }, endsAt });
});

// ---------- Games: on or off for the whole school ----------

const OffSchema = z.object({ off: z.boolean({ error: "Send off: true or false." }) });

/** Every game in the usual order: off or on, and how many packs (of lessons not archived) use it. */
async function gameList() {
  const [off, packs] = await Promise.all([
    offGames(),
    prisma.assignment.findMany({ where: { lesson: { archivedAt: null } }, select: { games: true } }),
  ]);
  return GAME_IDS.map((id) => ({ id, off: off.has(id), packs: packs.filter((p) => p.games.includes(id)).length }));
}

adminRouter.get("/api/admin/games", requireAdmin, async (_req, res) => {
  res.json(await fromDb(() => gameList()));
});

adminRouter.patch("/api/admin/games/:gameId", requireAdmin, async (req, res) => {
  const parsed = OffSchema.safeParse(req.body ?? {});
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Send off: true or false.");
  const gameId = req.params.gameId as GameId;
  if (!(GAME_IDS as readonly string[]).includes(gameId)) throw new AppError(404, "GAME_NOT_FOUND", "We could not find this game.");
  const { off } = parsed.data;
  const now = await fromDb(() => offGames());
  // At least one game stays on, so Teachers can always make a pack.
  if (off && !now.has(gameId) && GAME_IDS.every((g) => g === gameId || now.has(g)))
    throw new AppError(409, "LAST_GAME", "Keep at least one game on, so Teachers can still make packs.");
  await fromDb(() => setGameOff(gameId, off));
  console.log(`[admin] game turned ${off ? "off" : "on"}`);
  await addLog({
    adminId: req.admin!.id,
    kind: "games",
    action: off ? "game_off" : "game_on",
    text: `Turned ${off ? "off" : "on"} ${GAME_NAMES[gameId]}`,
    detail: off ? "Hidden from Teachers and Students" : "Back for Teachers and Students",
  });
  res.json(await fromDb(() => gameList()));
});

// ---------- Activity log ----------

adminRouter.get("/api/admin/log", requireAdmin, async (_req, res) => {
  res.json(await fromDb(() => readLog(300)));
});
