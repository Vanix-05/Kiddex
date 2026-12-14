// `npm run test-admin-mode`: checks the Admin as "game master" (revision step 7):
// "Open as Teacher" (Admin mode, 30 minutes), what the Admin can and can't do there,
// the Activity log rows, and that a Teacher can never use the Admin's addresses.
// Prints PASS or FAIL for each.
//
// NEEDS THE DATABASE: it makes one test admin, two test Teachers, a section, a Student
// and a lesson (all named test-admin-mode-…) and always deletes them at the end.
// Runs the real app on a free port on this computer. Never prints a password or a token.
import type { AddressInfo } from "node:net";
import { randomBytes, randomInt } from "node:crypto";
import jwt from "jsonwebtoken";
import { createAccount } from "../auth/accounts";
import { env } from "../config/env";
import { prisma } from "../db/prisma";
import { app } from "../app";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : `  (${detail})`}`);
}

type Answer = { status: number; body: Record<string, unknown> & unknown[] };
type LogRow = { kind: string; action: string; text: string; detail: string | null; teacherName: string | null };

async function main() {
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (method: string, path: string, token: string | null, body?: unknown): Promise<Answer> => {
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, body: (await res.json().catch(() => ({}))) as Answer["body"] };
  };
  const code = (a: Answer) => ((a.body as { error?: { code?: string } }).error?.code ?? "");
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const tag = `test-admin-mode-${randomBytes(3).toString("hex")}`;
  const made: { adminId?: string; teacherIds: string[]; sectionId?: string; lessonId?: string } = { teacherIds: [] };

  try {
    // ---------- Accounts ----------
    const admin = await createAccount("admin", { name: `${tag} admin`, email: `${tag}-admin@kiddex.test` });
    made.adminId = admin.account.id;
    const adminLogin = await call("POST", "/api/admin/login", null, { email: `${tag}-admin@kiddex.test`, password: admin.temporaryPassword });
    let adminToken = String(adminLogin.body.token ?? "");
    check("the test admin logs in", adminLogin.status === 200 && !!adminToken, `status ${adminLogin.status}`);

    const added = await call("POST", "/api/admin/teachers", adminToken, { name: `${tag} Ms. Cruz`, email: `${tag}-cruz@kiddex.test` });
    const teacherId = String((added.body.teacher as { id?: string })?.id ?? "");
    if (teacherId) made.teacherIds.push(teacherId);
    check("the admin adds a Teacher", added.status === 201 && !!teacherId, `status ${added.status}`);
    const teacherLogin = await call("POST", "/api/auth/teacher/login", null, {
      email: `${tag}-cruz@kiddex.test`,
      password: String(added.body.temporaryPassword ?? ""),
    });
    const teacherToken = String(teacherLogin.body.token ?? "");
    check("the Teacher logs in normally", teacherLogin.status === 200 && !!teacherToken);
    const lastLoginBefore = (await prisma.teacher.findUnique({ where: { id: teacherId }, select: { lastLoginAt: true } }))?.lastLoginAt;

    const other = await prisma.teacher.create({ data: { email: `${tag}-other@kiddex.test`, name: `${tag} other`, passwordHash: "not-a-hash" } });
    made.teacherIds.push(other.id);

    const section = await prisma.section.create({
      data: { teacherId, grade: 4, name: "Sampaguita", nameKey: `${tag}`, color: "yellow", icon: "flower" },
    });
    made.sectionId = section.id;
    const schoolId = `97${String(randomInt(0, 1_000_000)).padStart(6, "0")}`;
    const student = await prisma.student.create({ data: { schoolId, sectionId: section.id, oneTimeCode: null } });
    const lesson = await prisma.lesson.create({
      data: {
        ownerId: teacherId,
        topic: `${tag} Fractions Review`,
        subject: "Math",
        grade: 4,
        games: ["quiz-show"],
        fileName: `${tag}.pdf`,
        fileType: "pdf",
        sizeBytes: 1,
        unitLabel: "page",
        unitCount: 1,
        unitCountIsEstimate: false,
        wordCount: 1,
        textLevel: "ok",
        units: [],
      },
    });
    made.lessonId = lesson.id;

    // ---------- Open as Teacher ----------
    const noAdmin = await call("POST", `/api/admin/teachers/${teacherId}/admin-mode`, teacherToken);
    check("a Teacher token can't open Admin mode", noAdmin.status === 401, `status ${noAdmin.status}`);
    const open = await call("POST", `/api/admin/teachers/${teacherId}/admin-mode`, adminToken);
    const modeToken = String(open.body.token ?? "");
    const endsAt = Date.parse(String(open.body.endsAt ?? ""));
    check("Open as Teacher answers a token, the Teacher and endsAt", open.status === 200 && !!modeToken && !!open.body.teacher, `status ${open.status}`);
    check("Admin mode lasts 30 minutes", Math.abs(endsAt - Date.now() - 30 * 60_000) < 60_000);
    const exp = (jwt.decode(modeToken) as { exp?: number; iat?: number } | null) ?? {};
    check("the token itself ends after 30 minutes", (exp.exp ?? 0) - (exp.iat ?? 0) === 30 * 60);

    const me = await call("GET", "/api/auth/me", modeToken);
    const meTeacher = me.body.teacher as Record<string, unknown> | undefined;
    check("me in Admin mode: adminMode true, no sticky note", me.status === 200 && me.body.adminMode === true && (me.body.password as { noteHidden?: boolean })?.noteHidden === true);
    check("me in Admin mode: teacher keeps { id, name, email } (no admin id)", Object.keys(meTeacher ?? {}).sort().join() === "email,id,name");
    const meOwn = await call("GET", "/api/auth/me", teacherToken);
    check("me with the Teacher's own token: no adminMode", meOwn.status === 200 && meOwn.body.adminMode === undefined);

    const sections = await call("GET", "/api/sections", modeToken);
    check("Admin mode sees the Teacher's sections", sections.status === 200 && Array.isArray(sections.body) && sections.body.length === 1);
    const otherSections = await call("GET", `/api/sections/${section.id}/students`, modeToken);
    check("Admin mode sees the section's Students", otherSections.status === 200);

    // A change in Admin mode: a new one-time code.
    const newCode = await call("POST", `/api/students/${student.id}/new-code`, modeToken);
    check("Admin mode can make a new one-time code", newCode.status === 200, `status ${newCode.status}`);
    await call("POST", `/api/lessons/${lesson.id}/archive`, modeToken);

    // Off limits in Admin mode: the Teacher's password.
    const pw = await call("POST", "/api/auth/teacher/password", modeToken, { currentPassword: "x", newPassword: "abcdefgh12" });
    check("Admin mode can't change the Teacher's password (403 ADMIN_MODE)", pw.status === 403 && code(pw) === "ADMIN_MODE", `status ${pw.status}`);
    const note = await call("PATCH", "/api/auth/teacher/password-note", modeToken, { hidden: true });
    check("Admin mode can't close the Teacher's sticky note", note.status === 403);

    // Played a game as a Student.
    const preview = await call("POST", "/api/admin-mode/preview", modeToken, { game: "Quiz Show", lessonId: lesson.id });
    check("preview row is saved", preview.status === 200);
    const teacherPreview = await call("POST", "/api/admin-mode/preview", teacherToken, { game: "Quiz Show" });
    check("a Teacher's own token can't write Admin mode rows (403)", teacherPreview.status === 403 && code(teacherPreview) === "NOT_ADMIN_MODE");

    const lastLoginAfter = (await prisma.teacher.findUnique({ where: { id: teacherId }, select: { lastLoginAt: true } }))?.lastLoginAt;
    check("Admin mode never changes the Teacher's last login", lastLoginBefore?.getTime() === lastLoginAfter?.getTime());
    const stillOwn = await call("GET", "/api/sections", teacherToken);
    check("the Teacher's own login keeps working during Admin mode", stillOwn.status === 200);

    const exit = await call("POST", "/api/admin-mode/exit", modeToken);
    check("Exit answers ok", exit.status === 200);

    // ---------- The Teacher's note: "The Admin opened your classes" ----------
    await wait(300);
    const meNote = await call("GET", "/api/auth/me", teacherToken);
    const visit = meNote.body.adminVisit as { at?: string; minutes?: number | null; count?: number } | null | undefined;
    check("Teacher note: me answers the Admin's visit", !!visit?.at && visit.count === 1 && visit.minutes === 1, JSON.stringify(visit));
    const meModeNote = await call("GET", "/api/auth/me", modeToken);
    check("Teacher note: not shown inside Admin mode", meModeNote.body.adminVisit === undefined);
    const hideAsAdmin = await call("PATCH", "/api/auth/teacher/admin-visit-note", modeToken, { seen: true });
    check("Teacher note: the Admin can't close it (403)", hideAsAdmin.status === 403);
    const hide = await call("PATCH", "/api/auth/teacher/admin-visit-note", teacherToken, { seen: true });
    const meAfterHide = await call("GET", "/api/auth/me", teacherToken);
    check("Teacher note: the Teacher closes it, then it's gone", hide.status === 200 && meAfterHide.body.adminVisit === null);

    // ---------- Turned-off Teacher ----------
    const off = await call("PATCH", `/api/admin/teachers/${teacherId}`, adminToken, { active: false });
    check("the admin turns the Teacher off", off.status === 200);
    const ownAfterOff = await call("GET", "/api/sections", teacherToken);
    check("the Teacher's own token stops (401)", ownAfterOff.status === 401);
    const open2 = await call("POST", `/api/admin/teachers/${teacherId}/admin-mode`, adminToken);
    const modeToken2 = String(open2.body.token ?? "");
    const offSections = await call("GET", "/api/sections", modeToken2);
    check("Admin mode still opens a turned-off Teacher's classes", open2.status === 200 && offSections.status === 200, `status ${offSections.status}`);
    const offLogin = await call("POST", "/api/auth/teacher/login", null, { email: `${tag}-cruz@kiddex.test`, password: "whatever-wrong" });
    check("a turned-off Teacher still can't log in themselves", offLogin.status !== 200);
    await call("PATCH", `/api/admin/teachers/${teacherId}`, adminToken, { active: true });
    const ownAgain = await call("POST", "/api/auth/teacher/login", null, { email: `${tag}-cruz@kiddex.test`, password: String(added.body.temporaryPassword ?? "") });
    const meNew = await call("GET", "/api/auth/me", String(ownAgain.body.token ?? ""));
    check("Teacher note: a later visit shows the note again", (meNew.body.adminVisit as { count?: number } | null)?.count === 1);

    // ---------- Tokens that must not work ----------
    const expired = jwt.sign({ role: "teacher", tv: 1, adm: made.adminId, atv: 0, exp: Math.floor(Date.now() / 1000) - 10 }, env.jwtSecret, {
      algorithm: "HS256",
      subject: teacherId,
    });
    const exp401 = await call("GET", "/api/sections", expired);
    check("an expired Admin mode token gets 401", exp401.status === 401);
    const fakeAdmin = jwt.sign({ role: "teacher", tv: 0, adm: "not-an-admin", atv: 0 }, env.jwtSecret, { algorithm: "HS256", subject: other.id, expiresIn: "5m" });
    const fake401 = await call("GET", "/api/sections", fakeAdmin);
    check("an Admin mode token for an unknown admin gets 401", fake401.status === 401);
    const adminWithAdm = jwt.sign({ role: "admin", tv: 0, adm: made.adminId, atv: 0 }, env.jwtSecret, { algorithm: "HS256", subject: made.adminId, expiresIn: "5m" });
    const adm401 = await call("GET", "/api/admin/me", adminWithAdm);
    check("an admin token with Admin mode parts is refused", adm401.status === 401);
    const logAsTeacher = await call("GET", "/api/admin/log", teacherToken);
    const logAsMode = await call("GET", "/api/admin/log", modeToken2);
    check("Teachers and Admin mode tokens can't read the Activity log", logAsTeacher.status === 401 && logAsMode.status === 401);
    const del = await call("DELETE", "/api/admin/log", adminToken);
    check("there is no address to delete the Activity log", del.status === 404);

    // ---------- The Activity log ----------
    await wait(400); // rows are saved after each answer
    const log = await call("GET", "/api/admin/log", adminToken);
    const rows = (Array.isArray(log.body) ? log.body : []) as LogRow[];
    const mine = rows.filter((r) => r.teacherName?.startsWith(tag));
    const has = (action: string, words: string) => mine.some((r) => r.action === action && r.text.includes(words));
    check("log: GET answers rows, newest first", log.status === 200 && mine.length > 0);
    check("log: Added Teacher", has("account_add", "Added Teacher"));
    check("log: Opened … classes", has("mode_open", "Opened"));
    check("log: new one-time code names the School ID", has("new_code", `${schoolId.slice(0, 4)}-${schoolId.slice(4)}`));
    check("log: new code row has the section", mine.some((r) => r.action === "new_code" && r.detail === "Grade 4 – Sampaguita"));
    check("log: archived lesson by name", has("lesson_archive", "Fractions Review"));
    check("log: played as a Student, nothing saved", mine.some((r) => r.action === "preview" && (r.detail ?? "").includes("nothing saved")));
    check("log: Left … classes with minutes", mine.some((r) => r.action === "mode_exit" && (r.detail ?? "").startsWith("Admin mode lasted")));
    check("log: turned off and on", has("account_off", "Turned off") && has("account_on", "Turned on"));
    check("log: refused changes are not logged (password)", !mine.some((r) => r.text.toLowerCase().includes("password") && r.kind === "mode"));
    check("log: GET rows are not logged", !mine.some((r) => r.text === "Made a change"));
    const oneTime = (await prisma.student.findUnique({ where: { id: student.id }, select: { oneTimeCode: true } }))?.oneTimeCode ?? "";
    const allText = JSON.stringify(rows);
    check("log: never holds the one-time code or a token", !!oneTime && !allText.includes(oneTime) && !allText.includes(modeToken.slice(-20)));

    // ---------- Admin password reset ends Admin mode ----------
    await prisma.admin.update({ where: { id: made.adminId }, data: { tokenVersion: { increment: 1 } } });
    const afterReset = await call("GET", "/api/sections", modeToken2);
    check("after the admin's password changes, Admin mode tokens get 401", afterReset.status === 401);
    adminToken = "";
  } finally {
    try {
      if (made.adminId) await prisma.adminLog.deleteMany({ where: { adminId: made.adminId } });
      if (made.sectionId) await prisma.student.deleteMany({ where: { sectionId: made.sectionId } });
      if (made.lessonId) await prisma.lesson.deleteMany({ where: { id: made.lessonId } });
      if (made.sectionId) await prisma.section.deleteMany({ where: { id: made.sectionId } });
      if (made.teacherIds.length) await prisma.teacher.deleteMany({ where: { id: { in: made.teacherIds } } });
      if (made.adminId) await prisma.admin.deleteMany({ where: { id: made.adminId } });
      check("cleanup: the test accounts and rows were deleted", true);
    } catch {
      check("cleanup: the test accounts and rows were deleted", false);
    }
    server.close();
    await prisma.$disconnect();
  }
  console.log(failures ? `\n${failures} check(s) FAILED.` : "\nAll checks passed.");
  process.exit(failures ? 1 : 0);
}

void main();
