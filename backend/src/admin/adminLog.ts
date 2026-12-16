// The Admin's Activity log (revision step 7, Admin as "game master").
// Every Teacher-account change on the Admin page, and every change the Admin makes in
// Admin mode (inside a Teacher's classes), adds one row. Rows are never edited or deleted
// (there is no address for it). Basis: NIST SP 800-53 AC-6(9) "log use of privileged
// functions", AU-3 (what, when, who, on what) and AU-9 (protect the log); OWASP Logging
// Cheat Sheet (no secrets or personal data in logs).
// So a row never holds a password, a token, a PIN code, a one-time code or a Student's
// name: Students appear by School ID only, which the Admin already needs to help.
import type { NextFunction, Request, Response } from "express";
import { prisma } from "../db/prisma";
import { showSchoolId } from "../sections/schoolId";

export type LogKind = "mode" | "account" | "games";

export interface LogEntry {
  adminId: string;
  kind: LogKind;
  action: string;
  teacherId?: string | null;
  teacherName?: string | null;
  text: string;
  detail?: string | null;
}

/** Adds one row. A failure is printed (code only) and never stops the Admin's work. */
export async function addLog(entry: LogEntry): Promise<void> {
  try {
    await prisma.adminLog.create({
      data: {
        adminId: entry.adminId,
        kind: entry.kind,
        action: entry.action,
        teacherId: entry.teacherId ?? null,
        teacherName: entry.teacherName ?? null,
        text: entry.text.slice(0, 200),
        detail: entry.detail ? entry.detail.slice(0, 200) : null,
      },
    });
  } catch {
    console.warn("[admin-log] could not save a row");
  }
}

/** The newest rows first, for the Admin page (at most `limit`). */
export async function readLog(limit: number) {
  const rows = await prisma.adminLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { id: true, createdAt: true, kind: true, action: true, teacherName: true, text: true, detail: true },
  });
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

// ---------- Admin mode: what each Teacher address means, in plain words ----------

/** "Grade 4 – Sampaguita". */
const sectionLabel = (s: { grade: number; name: string }) => `Grade ${s.grade} – ${s.name}`;
/** A lesson's name as the Teacher sees it: its topic, or the file name. */
const lessonLabel = (l: { topic: string | null; fileName: string }) => l.topic?.trim() || l.fileName;

async function student(id: string) {
  const s = await prisma.student.findUnique({
    where: { id },
    select: { schoolId: true, section: { select: { grade: true, name: true } } },
  });
  return s ? { id: showSchoolId(s.schoolId), where: sectionLabel(s.section) } : null;
}
async function section(id: string) {
  const s = await prisma.section.findUnique({ where: { id }, select: { grade: true, name: true } });
  return s ? sectionLabel(s) : null;
}
async function lesson(id: string) {
  const l = await prisma.lesson.findUnique({ where: { id }, select: { topic: true, fileName: true } });
  return l ? lessonLabel(l) : null;
}
async function lessonOfQuestion(id: string) {
  const q = await prisma.question.findUnique({ where: { id }, select: { lesson: { select: { topic: true, fileName: true } } } });
  return q ? lessonLabel(q.lesson) : null;
}

type Described = { action: string; text: string; detail?: string | null };
type Rule = { method: string; path: RegExp; describe: (m: RegExpMatchArray, body: unknown) => Promise<Described> };

const RULES: Rule[] = [
  { method: "POST", path: /^\/api\/sections$/, describe: async () => ({ action: "section_add", text: "Made a new section" }) },
  {
    method: "PATCH",
    path: /^\/api\/sections\/([^/]+)\/board$/,
    describe: async (m, body) => ({
      action: "board_switch",
      text: (body as { hidden?: unknown })?.hidden === true ? "Hid the Star Students board" : "Showed the Star Students board",
      detail: await section(m[1]!),
    }),
  },
  {
    method: "POST",
    path: /^\/api\/sections\/([^/]+)\/students$/,
    describe: async (m) => ({ action: "students_add", text: "Added Students", detail: await section(m[1]!) }),
  },
  {
    method: "PUT",
    path: /^\/api\/sections\/([^/]+)\/assignments\/([^/]+)$/,
    describe: async (m) => ({
      action: "assignment",
      text: `Changed the assignment of ${(await lesson(m[2]!)) ?? "a lesson"}`,
      detail: await section(m[1]!),
    }),
  },
  ...(
    [
      ["new-code", "new_code", "Made a new one-time code for"],
      ["remove", "student_remove", "Removed Student"],
      ["restore", "student_restore", "Brought back Student"],
      ["reset-name", "student_name", "Cleared the character name of"],
    ] as const
  ).map(
    ([end, action, words]): Rule => ({
      method: "POST",
      path: new RegExp(`^/api/students/([^/]+)/${end}$`),
      describe: async (m) => {
        const s = await student(m[1]!);
        return { action, text: `${words} ${s?.id ?? "a Student"}`, detail: s?.where };
      },
    }),
  ),
  {
    method: "PATCH",
    path: /^\/api\/students\/([^/]+)\/parent-form$/,
    describe: async (m, body) => {
      const s = await student(m[1]!);
      const signed = (body as { signed?: unknown })?.signed === true;
      return {
        action: "parent_form",
        text: `${signed ? "Marked the parent form as signed for" : "Unmarked the parent form of"} ${s?.id ?? "a Student"}`,
        detail: s?.where,
      };
    },
  },
  {
    method: "DELETE",
    path: /^\/api\/students\/([^/]+)$/,
    describe: async (m) => {
      const s = await student(m[1]!);
      return { action: "student_delete", text: `Deleted Student ${s?.id ?? ""} forever`.replace("  ", " "), detail: s?.where };
    },
  },
  { method: "POST", path: /^\/api\/lessons\/extract$/, describe: async () => ({ action: "lesson_upload", text: "Uploaded a lesson file" }) },
  ...(
    [
      ["POST", "/generate", "lesson_make", "Made questions for"],
      ["POST", "/archive", "lesson_archive", "Archived the lesson"],
      ["POST", "/restore", "lesson_restore", "Brought back the lesson"],
      ["POST", "/approve-all", "questions_approve", "Approved all questions in"],
      ["POST", "/questions", "question_add", "Added a question to"],
      ["DELETE", "", "lesson_delete", "Deleted the lesson"],
    ] as const
  ).map(
    ([method, end, action, words]): Rule => ({
      method,
      path: new RegExp(`^/api/lessons/([^/]+)${end}$`),
      describe: async (m) => ({ action, text: `${words} ${(await lesson(m[1]!)) ?? "a lesson"}` }),
    }),
  ),
  ...(
    [
      ["PATCH", "", "question_edit", "Edited a question in"],
      ["POST", "/keep", "question_keep", "Kept a question in"],
      ["DELETE", "", "question_delete", "Deleted a question in"],
    ] as const
  ).map(
    ([method, end, action, words]): Rule => ({
      method,
      path: new RegExp(`^/api/questions/([^/]+)${end}$`),
      describe: async (m) => ({ action, text: `${words} ${(await lessonOfQuestion(m[1]!)) ?? "a lesson"}` }),
    }),
  ),
];

/** Plain words for one Admin mode change (exported for the checks). */
export async function describeChange(method: string, path: string, body: unknown): Promise<Described> {
  const clean = path.split("?")[0]!.replace(/\/+$/, "");
  for (const rule of RULES) {
    if (rule.method !== method) continue;
    const m = clean.match(rule.path);
    if (m) return rule.describe(m, body);
  }
  return { action: "other", text: "Made a change", detail: `${method} ${clean.replace(/\/[a-z0-9]{20,}/gi, "/…")}` };
}

/**
 * After requireTeacher on the Teacher addresses: in Admin mode, every change that
 * worked (not GET, answer below 400) adds a row. The words are worked out BEFORE the
 * change runs (a deleted Student or lesson can't be looked up after) and saved after.
 */
export function logAdminModeChanges(req: Request, res: Response, next: NextFunction): void {
  const teacher = req.teacher;
  if (!teacher?.adminId || req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return next();
  const adminId = teacher.adminId;
  const words = describeChange(req.method, req.originalUrl, req.body).catch(
    (): Described => ({ action: "other", text: "Made a change" }),
  );
  res.on("finish", () => {
    if (res.statusCode >= 400) return;
    void words.then((d) =>
      addLog({ adminId, kind: "mode", teacherId: teacher.id, teacherName: teacher.name, ...d }),
    );
  });
  next();
}
