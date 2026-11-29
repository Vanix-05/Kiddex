// `npm run test-lesson-files`: checks that the original lesson file is kept, read and
// deleted correctly (lf-1). It uses the MEMORY store (LESSON_FILES_STORE=memory, set here
// before anything loads the settings), so it never touches the real Vercel Blob store.
//
// On the dev database (DATABASE_URL in backend/.env) with throwaway Teachers (names start
// with "zz-test-"): upload a PDF and a Word file made here, read them back as the owner,
// 404 for another Teacher, the Word page (pictures and tables), a failed save, keeping
// turned off, an old lesson, and Delete / Delete forever / Archive / cleanup. It ALWAYS
// deletes what it made at the end, even when a check fails. Never prints a token or an id.
import path from "node:path";
import type { AddressInfo } from "node:net";
import { randomBytes, randomUUID } from "node:crypto";
import dotenv from "dotenv";
import JSZip from "jszip";

// Before the settings load: the test store, never the real one.
process.env.LESSON_FILES_STORE = "memory";
dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : `  (${detail})`}`);
}

// ---------- Small test files ----------

/** A one-page PDF with a line of text (offsets in the xref are worked out here). */
function makePdf(text: string): Buffer {
  const stream = `BT /F1 18 Tf 72 720 Td (${text}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}

const PNG_1PX = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

/** A .docx with a paragraph, one picture and one table. */
async function makeDocx(): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Default Extension="png" ContentType="image/png"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`,
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
  );
  zip.file(
    "word/_rels/document.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rIdImg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/>
</Relationships>`,
  );
  zip.file("word/media/image1.png", Buffer.from(PNG_1PX, "base64"));
  const words = "Water on Earth is always moving from the ground to the sky and back again. ".repeat(4);
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
 xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
 xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
 xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
 xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
<w:body>
<w:p><w:r><w:t>${words}</w:t></w:r></w:p>
<w:p><w:r><w:drawing><wp:inline><wp:extent cx="952500" cy="952500"/><wp:docPr id="1" name="Picture 1"/>
<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic>
<pic:nvPicPr><pic:cNvPr id="1" name="image1.png"/><pic:cNvPicPr/></pic:nvPicPr>
<pic:blipFill><a:blip r:embed="rIdImg"/></pic:blipFill><pic:spPr/></pic:pic></a:graphicData></a:graphic>
</wp:inline></w:drawing></w:r></w:p>
<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Step</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>What happens</w:t></w:r></w:p></w:tc></w:tr>
<w:tr><w:tc><w:p><w:r><w:t>Evaporation</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Water turns into vapor</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
<w:p><w:r><w:t>The end.</w:t></w:r></w:p>
</w:body></w:document>`,
  );
  return zip.generateAsync({ type: "nodebuffer" });
}

// ---------- On the database ----------

type Reply = { status: number; text: string; body: Record<string, any>; headers: Headers; bytes: Buffer };

async function walkthrough() {
  if (!process.env.DATABASE_URL) {
    console.log("SKIP  lesson files walkthrough (DATABASE_URL is not set)");
    return;
  }
  // Loaded only now: these need the database settings (env.ts stops without them).
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { prisma } = require("../db/prisma") as typeof import("../db/prisma");
  const { app } = require("../app") as typeof import("../app");
  const { makeTeacherToken } = require("../auth/tokens") as typeof import("../auth/tokens");
  const { memoryLessonFiles, lessonFilesStatus } = require("../lessons/lessonFiles") as typeof import("../lessons/lessonFiles");
  const { applyPlan, makePlan, parseArgs } = require("../cleanup/cleanup") as typeof import("../cleanup/cleanup");

  check("settings: the memory store is used", lessonFilesStatus().includes("memory"), lessonFilesStatus());

  const tag = `zz-test-${randomBytes(4).toString("hex")}`;
  const made: { teacherIds: string[]; sectionId?: string } = { teacherIds: [] };
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const send = async (method: string, url: string, token: string, body?: unknown, form?: FormData): Promise<Reply> => {
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetch(base + url, { method, headers, body: form ?? (body === undefined ? undefined : JSON.stringify(body)) });
    const bytes = Buffer.from(await res.arrayBuffer());
    const text = bytes.toString("utf8");
    let parsed: Record<string, any> = {};
    try {
      parsed = JSON.parse(text);
    } catch {
      // not JSON (a file)
    }
    return { status: res.status, text, body: parsed, headers: res.headers, bytes };
  };
  const upload = (token: string, name: string, bytes: Buffer) => {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(bytes)]), name);
    return send("POST", "/api/lessons/extract", token, undefined, form);
  };
  const codeOf = (r: Reply): string => r.body?.error?.code ?? "";
  const errorOf = (r: Reply) => `${r.status} ${codeOf(r)}`.trim();
  const keyOf = async (lessonId: string) => (await prisma.lesson.findUnique({ where: { id: lessonId }, select: { fileKey: true } }))?.fileKey ?? null;

  try {
    const teacher = await prisma.teacher.create({ data: { email: `${tag}@kiddex.test`, name: `${tag}-teacher`, passwordHash: "not-a-hash" } });
    made.teacherIds.push(teacher.id);
    const other = await prisma.teacher.create({ data: { email: `${tag}-2@kiddex.test`, name: `${tag}-teacher-2`, passwordHash: "not-a-hash" } });
    made.teacherIds.push(other.id);
    const token = makeTeacherToken(teacher);
    const otherToken = makeTeacherToken(other);

    // ---------- PDF: kept, and read back by the owner ----------
    const pdfBytes = makePdf("The water cycle moves water from the sea to the sky and back again.");
    const pdfName = `${tag} Water Cycle (Año 4).pdf`;
    const up = await upload(token, pdfName, pdfBytes);
    const pdfId = String(up.body.lessonId ?? "");
    check("upload PDF: 200 with fileKept: true", up.status === 200 && up.body.fileKept === true, `${errorOf(up)} ${up.body.fileKept}`);
    check("upload PDF: the answer has no fileKey", !up.text.includes("fileKey"));
    const pdfKey = await keyOf(pdfId);
    check("upload PDF: the key is random (no lesson id, no file name)", Boolean(pdfKey) && /^[a-z0-9-]+\/lessons\/[A-Za-z0-9_-]{24}\.pdf$/.test(pdfKey ?? "") && !pdfKey!.includes(pdfId) && !pdfKey!.includes(tag));
    check("upload PDF: the memory store has the file", Boolean(pdfKey) && memoryLessonFiles.has(pdfKey!));

    const detail = await send("GET", `/api/lessons/${pdfId}?withText=1`, token);
    check("detail: file.state is kept, note null", detail.body.file?.state === "kept" && detail.body.file?.note === null, JSON.stringify(detail.body.file));
    check("detail: no fileKey (or the key itself) anywhere in the JSON", !detail.text.includes("fileKey") && !detail.text.includes(pdfKey ?? "\u0000"));
    const list = await send("GET", "/api/lessons", token);
    const row = (list.body as unknown as any[]).find?.((l) => l.id === pdfId);
    check("list: hasFile true, and no fileKey", row?.hasFile === true && !list.text.includes("fileKey"), JSON.stringify(row?.hasFile));
    const again = await send("GET", `/api/lessons/extract/${pdfId}`, token);
    check("upload answer again: fileKept true", again.body.fileKept === true);

    const file = await send("GET", `/api/lessons/${pdfId}/file`, token);
    check("file: 200 for the owner, the same bytes", file.status === 200 && file.bytes.equals(pdfBytes), `${file.status} ${file.bytes.length}/${pdfBytes.length}`);
    check("file: Content-Type application/pdf", file.headers.get("content-type") === "application/pdf", file.headers.get("content-type") ?? "");
    check(
      "file: Content-Disposition attachment with the encoded name",
      file.headers.get("content-disposition") === `attachment; filename*=UTF-8''${encodeURIComponent(pdfName).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`,
      file.headers.get("content-disposition") ?? "",
    );
    check("file: Cache-Control private, no-store", file.headers.get("cache-control") === "private, no-store", file.headers.get("cache-control") ?? "");
    check("file: X-Content-Type-Options nosniff", file.headers.get("x-content-type-options") === "nosniff");

    // ---------- Another Teacher ----------
    const otherFile = await send("GET", `/api/lessons/${pdfId}/file`, otherToken);
    check("another Teacher: /file → 404 LESSON_NOT_FOUND", otherFile.status === 404 && codeOf(otherFile) === "LESSON_NOT_FOUND", errorOf(otherFile));
    const otherPage = await send("GET", `/api/lessons/${pdfId}/file/page`, otherToken);
    check("another Teacher: /file/page → 404 LESSON_NOT_FOUND", otherPage.status === 404 && codeOf(otherPage) === "LESSON_NOT_FOUND", errorOf(otherPage));
    const noLogin = await fetch(`${base}/api/lessons/${pdfId}/file`);
    check("no login: /file → 401", noLogin.status === 401, String(noLogin.status));

    const pdfPage = await send("GET", `/api/lessons/${pdfId}/file/page`, token);
    check("/file/page on a PDF → 400 NOT_A_WORD_FILE", pdfPage.status === 400 && codeOf(pdfPage) === "NOT_A_WORD_FILE", errorOf(pdfPage));

    // ---------- Word: shown as a page with its picture and table ----------
    const docxBytes = await makeDocx();
    const wordUp = await upload(token, `${tag}-water.docx`, docxBytes);
    const wordId = String(wordUp.body.lessonId ?? "");
    check("upload Word: fileKept true", wordUp.status === 200 && wordUp.body.fileKept === true, errorOf(wordUp));
    const page = await send("GET", `/api/lessons/${wordId}/file/page`, token);
    const html = String(page.body.html ?? "");
    check("/file/page: 200 with { html }", page.status === 200 && html.length > 0, errorOf(page));
    check("/file/page: has the picture as <img src=\"data:", html.includes('<img src="data:'));
    check("/file/page: has the <table", html.includes("<table"));
    check("/file/page: no <script", !/<script/i.test(html));
    check("/file/page: Cache-Control private, no-store", page.headers.get("cache-control") === "private, no-store");
    const wordFile = await send("GET", `/api/lessons/${wordId}/file`, token);
    check(
      "file: a Word file comes back with the Word type and the same bytes",
      wordFile.headers.get("content-type") === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" && wordFile.bytes.equals(docxBytes),
      wordFile.headers.get("content-type") ?? "",
    );

    // ---------- A failed save: the lesson is still made ----------
    memoryLessonFiles.failNextSave();
    const failed = await upload(token, `${tag}-fail.pdf`, makePdf("Rain falls from clouds when the drops get heavy."));
    const failedId = String(failed.body.lessonId ?? "");
    check(
      "save fails: the upload still answers 200 with its text, fileKept false",
      failed.status === 200 && failed.body.fileKept === false && JSON.stringify(failed.body.units ?? []).includes("Rain falls"),
      `${errorOf(failed)} ${failed.body.fileKept}`,
    );
    const failedDetail = await send("GET", `/api/lessons/${failedId}`, token);
    check("save fails: file.state notKept, note error", failedDetail.body.file?.state === "notKept" && failedDetail.body.file?.note === "error", JSON.stringify(failedDetail.body.file));
    const failedFile = await send("GET", `/api/lessons/${failedId}/file`, token);
    check("save fails: /file → 404 FILE_NOT_KEPT", failedFile.status === 404 && codeOf(failedFile) === "FILE_NOT_KEPT", errorOf(failedFile));
    check("FILE_NOT_KEPT message", failedFile.body.error?.message === "The original file wasn’t kept for this lesson.", failedFile.body.error?.message);

    // ---------- Keeping turned off (no token) ----------
    memoryLessonFiles.setOff(true);
    const off = await upload(token, `${tag}-off.pdf`, makePdf("Clouds are made of tiny drops of water."));
    memoryLessonFiles.setOff(false);
    const offDetail = await send("GET", `/api/lessons/${String(off.body.lessonId ?? "")}`, token);
    check("keeping off: the upload still works, fileKept false", off.status === 200 && off.body.fileKept === false, errorOf(off));
    check("keeping off: file.state notKept, note off", offDetail.body.file?.state === "notKept" && offDetail.body.file?.note === "off", JSON.stringify(offDetail.body.file));

    // ---------- A file that can't be read is not kept ----------
    const before = memoryLessonFiles.count();
    const bad = await upload(token, `${tag}-bad.pdf`, Buffer.from("this is not a pdf"));
    check("bad file: refused as today, nothing kept", bad.status >= 400 && memoryLessonFiles.count() === before, `${errorOf(bad)} ${memoryLessonFiles.count() - before}`);

    // ---------- An old lesson (before files were kept) ----------
    const old = await prisma.lesson.create({
      data: {
        ownerId: teacher.id,
        fileName: `${tag}-old.pdf`,
        fileType: "pdf",
        sizeBytes: 1,
        unitLabel: "page",
        unitCount: 1,
        unitCountIsEstimate: false,
        wordCount: 10,
        textLevel: "low",
        units: [],
      },
    });
    const oldDetail = await send("GET", `/api/lessons/${old.id}`, token);
    check("old lesson: file.state old, note null", oldDetail.body.file?.state === "old" && oldDetail.body.file?.note === null, JSON.stringify(oldDetail.body.file));
    const oldFile = await send("GET", `/api/lessons/${old.id}/file`, token);
    check("old lesson: /file → 404 FILE_NOT_KEPT", oldFile.status === 404 && codeOf(oldFile) === "FILE_NOT_KEPT", errorOf(oldFile));

    // ---------- A kept file that is gone from the store ----------
    const goneUp = await upload(token, `${tag}-gone.pdf`, makePdf("Water vapor cools and turns into drops."));
    const goneId = String(goneUp.body.lessonId ?? "");
    const { deleteLessonFile } = require("../lessons/lessonFiles") as typeof import("../lessons/lessonFiles");
    await deleteLessonFile((await keyOf(goneId)) ?? "");
    const goneFile = await send("GET", `/api/lessons/${goneId}/file`, token);
    check("blob gone: /file → 404 FILE_NOT_KEPT", goneFile.status === 404 && codeOf(goneFile) === "FILE_NOT_KEPT", errorOf(goneFile));

    // ---------- Delete removes the file ----------
    const del = await send("DELETE", `/api/lessons/${pdfId}`, token); // never played: plain Delete
    check("delete (never played): 204 and the stored file is removed", del.status === 204 && !memoryLessonFiles.has(pdfKey ?? ""), errorOf(del));

    // Archive alone keeps the file; Delete forever (played, archived, { confirm: true }) removes it.
    const section = await prisma.section.create({
      data: { teacherId: teacher.id, grade: 4, name: tag, nameKey: tag, color: "yellow", icon: "flower" },
    });
    made.sectionId = section.id;
    const student = await prisma.student.create({
      data: { schoolId: `97${String(Date.now() % 1_000_000).padStart(6, "0")}`, sectionId: section.id, pinHash: "zz-test-not-a-real-hash", registeredAt: new Date() },
    });
    const wordKey = await keyOf(wordId);
    const end = new Date(Date.now() - 60_000);
    await prisma.gameRound.create({
      data: {
        clientRoundId: randomUUID(),
        studentId: student.id,
        lessonId: wordId,
        game: "quiz-show",
        topic: `${tag} topic`,
        startLevel: "easy",
        endLevel: "easy",
        change: "keep",
        reason: "1 of 1 right (100%)",
        right: 1,
        helpedRight: 0,
        total: 1,
        helpsUsed: 0,
        xp: 0,
        stars: 1,
        starsEarned: 0,
        countsForMission: false,
        startedAt: new Date(end.getTime() - 60_000),
        endedAt: end,
      },
    });
    const archived = await send("POST", `/api/lessons/${wordId}/archive`, token);
    check("archive: 200 and the file is kept", archived.status === 200 && memoryLessonFiles.has(wordKey ?? ""), errorOf(archived));
    const archivedDetail = await send("GET", `/api/lessons/${wordId}`, token);
    check("archive: file.state is still kept", archivedDetail.body.file?.state === "kept");
    const restored = await send("POST", `/api/lessons/${wordId}/restore`, token);
    check("restore: the file is still kept", restored.status === 200 && memoryLessonFiles.has(wordKey ?? ""));
    await send("POST", `/api/lessons/${wordId}/archive`, token);
    const noConfirm = await send("DELETE", `/api/lessons/${wordId}`, token);
    check("delete forever without confirm: 400, the file is kept", noConfirm.status === 400 && memoryLessonFiles.has(wordKey ?? ""), errorOf(noConfirm));
    const forever = await send("DELETE", `/api/lessons/${wordId}`, token, { confirm: true });
    check("delete forever { confirm: true }: 204 and the stored file is removed", forever.status === 204 && !memoryLessonFiles.has(wordKey ?? ""), errorOf(forever));

    // ---------- npm run cleanup removes the files too ----------
    const cleanUp = await upload(token, `${tag}-cleanup.pdf`, makePdf("The sun heats the water in the sea."));
    const cleanKey = await keyOf(String(cleanUp.body.lessonId ?? ""));
    const parsed = parseArgs(["--lesson", `${tag}-cleanup`, "--teacher", teacher.email, "--yes"]);
    if ("error" in parsed) throw new Error("cleanup args");
    const plan = await makePlan(prisma, parsed.options);
    const lines = await applyPlan(prisma, plan);
    check(
      "cleanup: the lesson's file is removed and reported",
      Boolean(cleanKey) && !memoryLessonFiles.has(cleanKey ?? "") && lines.some((line) => line === "1 lesson file removed."),
      lines.join(" / "),
    );
  } catch (err) {
    check("lesson files walkthrough ran without a crash", false, err instanceof Error ? `${err.name}: ${err.message.slice(0, 120)}` : "error");
  } finally {
    // Always clean up, even when a check failed. Students first (their rounds go with them).
    try {
      if (made.sectionId) await prisma.student.deleteMany({ where: { sectionId: made.sectionId } });
      if (made.teacherIds.length) await prisma.lesson.deleteMany({ where: { ownerId: { in: made.teacherIds } } });
      if (made.sectionId) await prisma.section.deleteMany({ where: { id: made.sectionId } });
      if (made.teacherIds.length) await prisma.teacher.deleteMany({ where: { id: { in: made.teacherIds } } });
      const left = await prisma.teacher.count({ where: { email: { startsWith: tag } } });
      check("clean-up: everything made by the walkthrough is deleted", left === 0);
    } catch {
      check("clean-up: everything made by the walkthrough is deleted", false, "look for rows starting with zz-test- in Prisma Studio");
    }
    server.close();
    await prisma.$disconnect();
  }
}

async function main() {
  await walkthrough();
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
  process.exitCode = failures === 0 ? 0 : 1;
}

void main();
