// `npm run test-terms-privacy`: checks terms and privacy (revision step 1b): the Teacher's
// "I agree", the Student's privacy note, and the Parent form record in My Students.
// Prints PASS or FAIL for each.
//
// NEEDS THE DATABASE: it makes one test admin, two test Teachers, a section and two
// Students (all named test-terms-privacy-…) and always deletes them at the end.
// Runs the real app on a free port on this computer. Never prints a password or a token.
import type { AddressInfo } from "node:net";
import { randomBytes, randomInt } from "node:crypto";
import { createAccount } from "../auth/accounts";
import { makeToken } from "../auth/tokens";
import { PRIVACY_NOTE_VERSION, TERMS_VERSION } from "../content/privacyVersions";
import { prisma } from "../db/prisma";
import { app } from "../app";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : `  (${detail})`}`);
}

type Answer = { status: number; body: Record<string, unknown> };
type LogRow = { action: string; text: string; detail: string | null; teacherName: string | null };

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

  const tag = `test-terms-privacy-${randomBytes(3).toString("hex")}`;
  const made: { adminId?: string; teacherIds: string[]; sectionId?: string } = { teacherIds: [] };

  try {
    // ---------- Accounts ----------
    const admin = await createAccount("admin", { name: `${tag} admin`, email: `${tag}-admin@kiddex.test` });
    made.adminId = admin.account.id;
    const adminLogin = await call("POST", "/api/admin/login", null, { email: `${tag}-admin@kiddex.test`, password: admin.temporaryPassword });
    const adminToken = String(adminLogin.body.token ?? "");
    const added = await call("POST", "/api/admin/teachers", adminToken, { name: `${tag} Ms. Cruz`, email: `${tag}-cruz@kiddex.test` });
    const teacherId = String((added.body.teacher as { id?: string })?.id ?? "");
    if (teacherId) made.teacherIds.push(teacherId);
    const teacherLogin = await call("POST", "/api/auth/teacher/login", null, {
      email: `${tag}-cruz@kiddex.test`,
      password: String(added.body.temporaryPassword ?? ""),
    });
    const teacherToken = String(teacherLogin.body.token ?? "");
    check("the test Teacher logs in", teacherLogin.status === 200 && !!teacherToken, `status ${teacherLogin.status}`);

    const other = await prisma.teacher.create({ data: { email: `${tag}-other@kiddex.test`, name: `${tag} other`, passwordHash: "not-a-hash" } });
    made.teacherIds.push(other.id);
    const otherToken = makeToken("teacher", { id: other.id, tokenVersion: 0 });

    const section = await prisma.section.create({
      data: { teacherId, grade: 4, name: "Sampaguita", nameKey: tag, color: "yellow", icon: "flower" },
    });
    made.sectionId = section.id;
    const schoolId = `96${String(randomInt(0, 1_000_000)).padStart(6, "0")}`;
    const student = await prisma.student.create({ data: { schoolId, sectionId: section.id, oneTimeCode: null } });
    const gone = await prisma.student.create({
      data: { schoolId: `95${String(randomInt(0, 1_000_000)).padStart(6, "0")}`, sectionId: section.id, oneTimeCode: null, removedAt: new Date() },
    });

    // ---------- Teacher: "Before you start" / I agree ----------
    const me1 = await call("GET", "/api/auth/me", teacherToken);
    const terms1 = me1.body.terms as { version?: number; accepted?: boolean } | undefined;
    check("me: a new Teacher has not agreed yet", terms1?.version === TERMS_VERSION && terms1?.accepted === false, JSON.stringify(terms1));

    const wrong = await call("POST", "/api/auth/teacher/terms", teacherToken, { version: TERMS_VERSION + 1 });
    check("agreeing to another version gets 409 TERMS_CHANGED", wrong.status === 409 && code(wrong) === "TERMS_CHANGED", `status ${wrong.status}`);
    const bad = await call("POST", "/api/auth/teacher/terms", teacherToken, { version: TERMS_VERSION, extra: 1 });
    check("extra fields are refused (400)", bad.status === 400);
    const noToken = await call("POST", "/api/auth/teacher/terms", null, { version: TERMS_VERSION });
    check("agreeing needs a login (401)", noToken.status === 401);

    const open = await call("POST", `/api/admin/teachers/${teacherId}/admin-mode`, adminToken);
    const modeToken = String(open.body.token ?? "");
    const meMode = await call("GET", "/api/auth/me", modeToken);
    check("me in Admin mode: no terms card for the Admin", (meMode.body.terms as { accepted?: boolean })?.accepted === true);
    const modeAgree = await call("POST", "/api/auth/teacher/terms", modeToken, { version: TERMS_VERSION });
    check("the Admin can't agree for the Teacher (403 ADMIN_MODE)", modeAgree.status === 403 && code(modeAgree) === "ADMIN_MODE");
    const stillNot = await prisma.teacher.findUnique({ where: { id: teacherId }, select: { termsVersion: true, termsAcceptedAt: true } });
    check("…and nothing was saved", stillNot?.termsVersion === null && stillNot?.termsAcceptedAt === null);

    const agree = await call("POST", "/api/auth/teacher/terms", teacherToken, { version: TERMS_VERSION });
    check("the Teacher agrees (200)", agree.status === 200, `status ${agree.status}`);
    const saved = await prisma.teacher.findUnique({ where: { id: teacherId }, select: { termsVersion: true, termsAcceptedAt: true } });
    check("the version and the time are saved", saved?.termsVersion === TERMS_VERSION && !!saved?.termsAcceptedAt);
    const me2 = await call("GET", "/api/auth/me", teacherToken);
    check("me: accepted is now true", (me2.body.terms as { accepted?: boolean })?.accepted === true);
    await prisma.teacher.update({ where: { id: teacherId }, data: { termsVersion: TERMS_VERSION - 1 } });
    const me3 = await call("GET", "/api/auth/me", teacherToken);
    check("an older agreed version asks again", (me3.body.terms as { accepted?: boolean })?.accepted === false);
    await call("POST", "/api/auth/teacher/terms", teacherToken, { version: TERMS_VERSION });

    // ---------- Student: "Who sees your info?" ----------
    const studentToken = makeToken("student", { id: student.id, tokenVersion: 0 });
    const s1 = await call("GET", "/api/student/me", studentToken);
    const p1 = s1.body.student as { privacyNoteSeen?: boolean } | undefined;
    check("Student me: privacyNoteSeen starts false", s1.status === 200 && p1?.privacyNoteSeen === false, `status ${s1.status}`);
    const badSeen = await call("PATCH", "/api/student/me", studentToken, { seenPrivacyNote: false });
    check("seenPrivacyNote only takes true (400)", badSeen.status === 400);
    const seen = await call("PATCH", "/api/student/me", studentToken, { seenPrivacyNote: true });
    check("Student reads the note (200, privacyNoteSeen true)", seen.status === 200 && (seen.body.student as { privacyNoteSeen?: boolean })?.privacyNoteSeen === true);
    const seenRow = await prisma.student.findUnique({ where: { id: student.id }, select: { privacyNoteVersion: true, privacyNoteSeenAt: true } });
    check("the note version and time are saved", seenRow?.privacyNoteVersion === PRIVACY_NOTE_VERSION && !!seenRow?.privacyNoteSeenAt);
    const asTeacher = await call("PATCH", "/api/student/me", teacherToken, { seenPrivacyNote: true });
    check("a Teacher token can't mark a Student's note (401)", asTeacher.status === 401);

    // ---------- Parent form in My Students ----------
    const list1 = await call("GET", `/api/sections/${section.id}/students`, teacherToken);
    const rows1 = (Array.isArray(list1.body) ? list1.body : ((list1.body.students as unknown[]) ?? [])) as { id: string; parentForm?: boolean }[];
    check("My Students: parentForm starts false", rows1.find((s) => s.id === student.id)?.parentForm === false, JSON.stringify(rows1).slice(0, 120));
    const mark = await call("PATCH", `/api/students/${student.id}/parent-form`, teacherToken, { signed: true });
    check("the Teacher marks the form signed", mark.status === 200 && (mark.body.student as { parentForm?: boolean })?.parentForm === true, `status ${mark.status}`);
    const markedRow = await prisma.student.findUnique({ where: { id: student.id }, select: { parentFormAt: true } });
    check("…the date is saved", !!markedRow?.parentFormAt);
    const unmark = await call("PATCH", `/api/students/${student.id}/parent-form`, teacherToken, { signed: false });
    check("the Teacher can undo it", unmark.status === 200 && (unmark.body.student as { parentForm?: boolean })?.parentForm === false);
    const badBody = await call("PATCH", `/api/students/${student.id}/parent-form`, teacherToken, { signed: "yes" });
    check("signed must be true or false (400)", badBody.status === 400);
    const otherT = await call("PATCH", `/api/students/${student.id}/parent-form`, otherToken, { signed: true });
    check("another Teacher's Student is 404", otherT.status === 404, `status ${otherT.status}`);
    const removed = await call("PATCH", `/api/students/${gone.id}/parent-form`, teacherToken, { signed: true });
    check("a removed Student is 404", removed.status === 404, `status ${removed.status}`);
    const byStudent = await call("PATCH", `/api/students/${student.id}/parent-form`, studentToken, { signed: true });
    check("a Student token can't mark it (401)", byStudent.status === 401);
    const loginStill = await call("GET", "/api/student/me", studentToken);
    check("no form does not block the Student (record only)", loginStill.status === 200);

    // In Admin mode it works and is logged.
    const modeMark = await call("PATCH", `/api/students/${student.id}/parent-form`, modeToken, { signed: true });
    check("Admin mode can mark the form", modeMark.status === 200);
    await wait(400);
    const log = await call("GET", "/api/admin/log", adminToken);
    const logRows = (Array.isArray(log.body) ? log.body : []) as LogRow[];
    const formRow = logRows.find((r) => r.teacherName?.startsWith(tag) && r.action === "parent_form");
    check("Activity log: 'Marked the parent form as signed'", !!formRow && formRow.text.includes("Marked the parent form as signed"), JSON.stringify(formRow));
    check("Activity log row has the section", formRow?.detail === "Grade 4 – Sampaguita");
  } finally {
    try {
      if (made.adminId) await prisma.adminLog.deleteMany({ where: { adminId: made.adminId } });
      if (made.sectionId) await prisma.student.deleteMany({ where: { sectionId: made.sectionId } });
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
