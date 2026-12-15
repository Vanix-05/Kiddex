// Section and Student addresses for the Teacher screens (all need requireTeacher):
//   GET  /api/sections                         my sections, oldest first, with Student counts
//   POST /api/sections                         { grade, name, islandName? } → 201 { section }
//   GET  /api/sections/:sectionId/students     the section's Students, School ID order
//   POST /api/sections/:sectionId/students     { schoolIds } → 201 { added, skipped }
//   GET  /api/sections/:sectionId/removed      the section's removed Students, newest removed first
//   POST /api/students/:studentId/new-code     a new one-time code → { student }
//   POST /api/students/:studentId/remove       Remove (can't log in, nothing deleted) → { ok: true }
//   POST /api/students/:studentId/restore      Restore → { student }
//   POST /api/students/:studentId/reset-name   Reset name (the Student types a new one) → { student }
//   PATCH /api/students/:studentId/parent-form { signed } the parent's consent form came back (step 1b) → { student }
//   DELETE /api/students/:studentId            { schoolId } Delete forever (removed Students only) → { ok: true }
//   GET  /api/students/:studentId/levels       the Student's level per topic and why (step 8), and mastery (step 9)
//   GET  /api/sections/:sectionId/progress     the section's mastery, study days and review packs (step 9)
//   GET  /api/sections/:sectionId/board        the Star Students board: this week, all time, ribbons (step 6)
//   PATCH /api/sections/:sectionId/board       { hidden } the Show to Students switch → { hidden }
// A Teacher only ever sees their own: another Teacher's section is 404 SECTION_NOT_FOUND.
// Students have NO names. Only counts are logged, never School IDs or codes.
import { Router } from "express";
import { z } from "zod";
import { currentTeacherId } from "../auth/currentTeacher";
import { MAX_GRADE, MAX_ISLAND_NAME, MAX_SECTION_NAME, MAX_STUDENTS_PER_SECTION, MIN_GRADE } from "../sections/limits";
import { sectionErrors } from "../sections/sectionErrors";
import { studentLevels } from "../store/levelStore";
import { sectionProgress } from "../store/reportStore";
import { setBoardHidden, teacherBoard } from "../store/starBoardStore";
import { boardInLobby } from "../lobby/lobbyKick";
import {
  addStudents,
  createSection,
  deleteStudent,
  listRemoved,
  listSections,
  listStudents,
  makeNewCode,
  removeStudent,
  restoreStudent,
  resetStudentName,
  setParentForm,
} from "../store/sectionStore";

export const sectionsRouter = Router();

const gradeMessage = `The grade must be a whole number from ${MIN_GRADE} to ${MAX_GRADE}.`;
const nameMessage = "Please type the section’s name.";

const NewSectionSchema = z.object({
  grade: z.number({ error: gradeMessage }).int(gradeMessage).min(MIN_GRADE, gradeMessage).max(MAX_GRADE, gradeMessage),
  name: z
    .string({ error: nameMessage })
    .trim()
    .min(1, nameMessage)
    .max(MAX_SECTION_NAME, `The section’s name can be at most ${MAX_SECTION_NAME} characters.`),
  // Empty or missing: the island is "<section name> Island".
  islandName: z
    .string({ error: "The island name must be text." })
    .trim()
    .max(MAX_ISLAND_NAME, `The island name can be at most ${MAX_ISLAND_NAME} characters.`)
    .optional(),
});

const AddStudentsSchema = z.object({
  schoolIds: z
    .array(z.string({ error: "Each School ID must be text." }).max(40, "A School ID is too long."), {
      error: "Please send a list of School IDs.",
    })
    .min(1, "Please add at least one School ID.")
    .max(MAX_STUDENTS_PER_SECTION, `Please add at most ${MAX_STUDENTS_PER_SECTION} School IDs at a time.`),
});

const schoolIdMessage = "Please type the Student’s School ID.";
const DeleteStudentSchema = z.object({
  schoolId: z.string({ error: schoolIdMessage }).max(40, "A School ID is too long."),
});

function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body ?? {});
  if (!parsed.success) {
    throw sectionErrors.badRequest(parsed.error.issues[0]?.message ?? "Something in the request is missing.");
  }
  return parsed.data;
}

sectionsRouter.get("/api/sections", async (req, res) => {
  res.json(await listSections(currentTeacherId(req)));
});

sectionsRouter.post("/api/sections", async (req, res) => {
  const { grade, name, islandName } = parse(NewSectionSchema, req.body);
  const section = await createSection(currentTeacherId(req), grade, name, islandName || null);
  console.log("[sections] section made");
  res.status(201).json({ section });
});

sectionsRouter.get("/api/sections/:sectionId/students", async (req, res) => {
  res.json(await listStudents(currentTeacherId(req), req.params.sectionId));
});

// The Teacher's reports (step 9). Mastery is rule-based, not AI. Only registered Students
// count. Another Teacher's section: 404 SECTION_NOT_FOUND.
sectionsRouter.get("/api/sections/:sectionId/progress", async (req, res) => {
  res.json(await sectionProgress(currentTeacherId(req), req.params.sectionId));
});

// The Star Students board (step 6). Rule-based, not AI. Another Teacher's section: 404.
sectionsRouter.get("/api/sections/:sectionId/board", async (req, res) => {
  res.json(await teacherBoard(currentTeacherId(req), req.params.sectionId));
});

const BoardSwitchSchema = z.object({ hidden: z.boolean({ error: "Please send hidden: true or false." }) }).strict();

sectionsRouter.patch("/api/sections/:sectionId/board", async (req, res) => {
  const { hidden } = parse(BoardSwitchSchema, req.body);
  const answer = await setBoardHidden(currentTeacherId(req), req.params.sectionId, hidden);
  boardInLobby(req.params.sectionId);
  console.log(`[board] ${hidden ? "hidden from" : "shown to"} Students`);
  res.json(answer);
});

// A new one-time code for one of my Students. Never logs the School ID or the code.
sectionsRouter.post("/api/students/:studentId/new-code", async (req, res) => {
  const student = await makeNewCode(currentTeacherId(req), req.params.studentId);
  console.log("[students] new login code made");
  res.json({ student });
});

// Remove / Restore / Delete forever. Another Teacher's Student: 404 STUDENT_NOT_FOUND.
// Never logs the School ID or the id.
sectionsRouter.post("/api/students/:studentId/remove", async (req, res) => {
  await removeStudent(currentTeacherId(req), req.params.studentId);
  console.log("[students] student removed");
  res.json({ ok: true });
});

sectionsRouter.post("/api/students/:studentId/restore", async (req, res) => {
  const student = await restoreStudent(currentTeacherId(req), req.params.studentId);
  console.log("[students] student restored");
  res.json({ student });
});

sectionsRouter.post("/api/students/:studentId/reset-name", async (req, res) => {
  const student = await resetStudentName(currentTeacherId(req), req.params.studentId);
  console.log("[students] student name reset");
  res.json({ student });
});

const ParentFormSchema = z.object({ signed: z.boolean({ error: "Please send signed: true or false." }) }).strict();

// Step 1b: the paper consent form. Another Teacher's Student: 404 STUDENT_NOT_FOUND.
sectionsRouter.patch("/api/students/:studentId/parent-form", async (req, res) => {
  const { signed } = parse(ParentFormSchema, req.body);
  const student = await setParentForm(currentTeacherId(req), req.params.studentId, signed);
  console.log(`[students] parent form ${signed ? "marked" : "unmarked"}`);
  res.json({ student });
});

sectionsRouter.delete("/api/students/:studentId", async (req, res) => {
  const { schoolId } = parse(DeleteStudentSchema, req.body);
  await deleteStudent(currentTeacherId(req), req.params.studentId, schoolId);
  console.log("[students] student deleted forever");
  res.json({ ok: true });
});

sectionsRouter.get("/api/sections/:sectionId/removed", async (req, res) => {
  res.json(await listRemoved(currentTeacherId(req), req.params.sectionId));
});

// The Student's levels per topic, worked out by fixed rules (not AI). Only right / helped
// per answer is sent, never the questions. Another Teacher's Student: 404 STUDENT_NOT_FOUND.
sectionsRouter.get("/api/students/:studentId/levels", async (req, res) => {
  res.json(await studentLevels(currentTeacherId(req), req.params.studentId));
});

sectionsRouter.post("/api/sections/:sectionId/students", async (req, res) => {
  const { schoolIds } = parse(AddStudentsSchema, req.body);
  const answer = await addStudents(currentTeacherId(req), req.params.sectionId, schoolIds);
  console.log(`[sections] students added: ${answer.added.length}, skipped: ${answer.skipped.length}`);
  res.status(201).json(answer);
});
