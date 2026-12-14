// Admin mode (revision step 7, Admin as "game master"): the Admin inside a Teacher's
// classes with the 30-minute token from POST /api/admin/teachers/:id/admin-mode.
//   POST /api/admin-mode/exit      the Admin pressed Exit (or the time ran out) -> { ok: true }
//   POST /api/admin-mode/preview   { game, lessonId } the Admin played a game as a Student -> { ok: true }
// Both need that token (requireTeacher + adminId); a Teacher's own token gets 403.
// Everything else the Admin changes is logged by logAdminModeChanges (src/admin/adminLog.ts).
import { Router, type Request } from "express";
import { z } from "zod";
import { addLog } from "../admin/adminLog";
import { requireTeacher } from "../auth/requireTeacher";
import { prisma } from "../db/prisma";
import { AppError } from "../middleware/AppError";

export const adminModeRouter = Router();

const notAdminMode = () => new AppError(403, "NOT_ADMIN_MODE", "This is only for the Admin.");

function adminModeOf(req: Request) {
  const teacher = req.teacher!;
  if (!teacher.adminId) throw notAdminMode();
  return { adminId: teacher.adminId, teacherId: teacher.id, teacherName: teacher.name };
}

adminModeRouter.post("/api/admin-mode/exit", requireTeacher, async (req, res) => {
  const who = adminModeOf(req);
  // How long it lasted: from the last "Opened" row for this Teacher.
  const opened = await prisma.adminLog
    .findFirst({
      where: { adminId: who.adminId, teacherId: who.teacherId, action: "mode_open" },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    })
    .catch(() => null);
  const minutes = opened ? Math.max(1, Math.round((Date.now() - opened.createdAt.getTime()) / 60_000)) : null;
  await addLog({
    ...who,
    kind: "mode",
    action: "mode_exit",
    text: `Left ${who.teacherName}’s classes`,
    detail: minutes ? `Admin mode lasted ${minutes} min` : null,
  });
  res.json({ ok: true });
});

const PreviewSchema = z.object({ game: z.string().trim().min(1).max(40), lessonId: z.string().max(100).optional() });

adminModeRouter.post("/api/admin-mode/preview", requireTeacher, async (req, res) => {
  const who = adminModeOf(req);
  const parsed = PreviewSchema.safeParse(req.body ?? {});
  if (!parsed.success) throw new AppError(400, "BAD_REQUEST", "Send the game's name.");
  const lesson = parsed.data.lessonId
    ? await prisma.lesson
        .findFirst({ where: { id: parsed.data.lessonId, ownerId: who.teacherId }, select: { topic: true, fileName: true } })
        .catch(() => null)
    : null;
  const lessonName = lesson ? lesson.topic?.trim() || lesson.fileName : null;
  await addLog({
    ...who,
    kind: "mode",
    action: "preview",
    text: `Played ${parsed.data.game} as a Student`,
    detail: `${lessonName ? `${lessonName} · ` : ""}nothing saved`,
  });
  res.json({ ok: true });
});
