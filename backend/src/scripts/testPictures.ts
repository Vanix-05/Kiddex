// `npm run test-pictures`: checks picture reading (gq-4) with NO real AI call.
//   - charts kept as data in Word / PowerPoint become text
//   - which picture files count (icons, logos and unknown formats don't)
//   - pictures come out of a Word file as JPEGs, copies once, small ones skipped
//   - the AI's answer about the pictures (a fake Groq answer) is added to the lesson text
//   - any problem reading pictures never fails the lesson (text only, picturesRead 0)
// Uses the in-memory file store and a fake Groq key. Needs DATABASE_URL only for one
// update call, which changes nothing (the lesson id does not exist).
import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });
process.env.LESSON_FILES_STORE = "memory";
process.env.GROQ_API_KEY ||= "test-key";
process.env.GROQ_PICTURE_MODEL = "qwen/qwen3.8-27b";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : `  (${detail})`}`);
}

async function main() {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const JSZip = require("jszip") as typeof import("jszip");
  const { createCanvas } = require("@napi-rs/canvas") as typeof import("@napi-rs/canvas");
  const { chartXmlToText } = require("../lessons/readers/readCharts") as typeof import("../lessons/readers/readCharts");
  const { isReadablePicture } = require("../lessons/pictures/pictureRules") as typeof import("../lessons/pictures/pictureRules");
  const { addPictureNotes } = require("../lessons/pictures/addPictureNotes") as typeof import("../lessons/pictures/addPictureNotes");
  const { collectPictures } = require("../lessons/pictures/collectPictures") as typeof import("../lessons/pictures/collectPictures");
  const { readLessonFile } = require("../lessons/readLessonFile") as typeof import("../lessons/readLessonFile");
  const { saveLessonFile } = require("../lessons/lessonFiles") as typeof import("../lessons/lessonFiles");
  const { groqClient } = require("../ai/providers/groq") as typeof import("../ai/providers/groq");
  const { readLessonPictures, canReadPictures } = require("../lessons/pictures/readLessonPictures") as typeof import("../lessons/pictures/readLessonPictures");
  const { prisma } = require("../db/prisma") as typeof import("../db/prisma");
  /* eslint-enable @typescript-eslint/no-require-imports */

  // ---------- Charts as text ----------
  const chartXml =
    '<c:chartSpace><c:chart><c:title><c:tx><c:rich><a:p><a:r><a:t>Rain &amp; sun</a:t></a:r></a:p></c:rich></c:tx></c:title>' +
    "<c:plotArea><c:barChart>" +
    ["Rain (mm)", "Sunny days"]
      .map(
        (name, s) =>
          `<c:ser><c:tx><c:strRef><c:strCache><c:pt idx="0"><c:v>${name}</c:v></c:pt></c:strCache></c:strRef></c:tx>` +
          '<c:cat><c:strRef><c:strCache><c:pt idx="0"><c:v>June</c:v></c:pt><c:pt idx="1"><c:v>July</c:v></c:pt></c:strCache></c:strRef></c:cat>' +
          `<c:val><c:numRef><c:numCache><c:pt idx="0"><c:v>${s ? 9 : 250}</c:v></c:pt><c:pt idx="1"><c:v>${s ? 4 : 410}</c:v></c:pt></c:numCache></c:numRef></c:val></c:ser>`,
      )
      .join("") +
    "</c:barChart></c:plotArea></c:chart></c:chartSpace>";
  const chart = chartXmlToText(chartXml);
  check("chart: title", chart?.startsWith("Chart: Rain & sun") === true, chart ?? "null");
  check("chart: header row", chart?.includes("Category | Rain (mm) | Sunny days") === true, chart ?? "null");
  check("chart: one row per category", chart?.includes("July | 410 | 4") === true, chart ?? "null");
  check("chart: no numbers = no text", chartXmlToText("<c:chartSpace><c:chart/></c:chartSpace>") === null);

  // ---------- Which files count ----------
  check("picture rule: a big PNG counts", isReadablePicture("word/media/image1.png", 30_000));
  check("picture rule: a tiny logo does not", !isReadablePicture("word/media/image2.png", 900));
  check("picture rule: EMF does not", !isReadablePicture("word/media/image3.emf", 90_000));

  // ---------- A Word file with a picture (twice), a tiny icon and a chart ----------
  const big = createCanvas(600, 400);
  const g = big.getContext("2d");
  for (let i = 0; i < 400; i++) {
    g.fillStyle = `hsl(${(i * 37) % 360} 70% 50%)`; // noisy, so the PNG is not tiny
    g.fillRect((i * 53) % 600, (i * 31) % 400, 30, 22);
  }
  const bigPng = await big.encode("png");
  const small = await createCanvas(40, 40).encode("png");
  const docx = new JSZip();
  docx.file(
    "[Content_Types].xml",
    '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  docx.file(
    "_rels/.rels",
    '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  docx.file(
    "word/document.xml",
    '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"' +
      ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"' +
      ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"' +
      ' xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"><w:body>' +
      `<w:p><w:r><w:t>${"The water cycle moves water around the Earth. ".repeat(12)}</w:t></w:r></w:p>` +
      '<w:p><w:r><w:drawing><a:blip r:embed="rId1"/></w:drawing></w:r></w:p>' +
      '<w:p><w:r><w:drawing><a:blip r:embed="rId2"/></w:drawing></w:r></w:p>' +
      '<w:p><w:r><w:drawing><a:blip r:embed="rId3"/></w:drawing></w:r></w:p>' +
      '<w:p><w:r><w:drawing><c:chart r:id="rId4"/></w:drawing></w:r></w:p>' +
      "</w:body></w:document>",
  );
  docx.file(
    "word/_rels/document.xml.rels",
    '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/>' +
      '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/icon.png"/>' +
      '<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="charts/chart1.xml"/></Relationships>',
  );
  docx.file("word/media/image1.png", bigPng);
  docx.file("word/media/icon.png", small);
  docx.file("word/charts/chart1.xml", chartXml);
  const docxBytes = await docx.generateAsync({ type: "nodebuffer" });

  const read = await readLessonFile(docxBytes, "water.docx");
  check("Word: chart counted", read.chartsRead === 1, String(read.chartsRead));
  check("Word: chart written into the text", read.units[0]?.text.includes("July | 410 | 4") === true);
  check("Word: 1 picture counted (copy and icon left out)", read.picturesSkipped === 1, String(read.picturesSkipped));

  const pictures = await collectPictures("docx", docxBytes);
  check("Word: 1 picture taken out", pictures.length === 1, String(pictures.length));
  const first = pictures[0];
  check("Word: sent as JPEG", first?.jpeg.subarray(0, 2).equals(Buffer.from([0xff, 0xd8])) === true);
  check("Word: size kept (under 1280)", first?.width === 600 && first?.height === 400, `${first?.width}x${first?.height}`);

  // ---------- The making step, with a fake Groq answer ----------
  const saved = await saveLessonFile("t", "l", "docx", docxBytes);
  const fileKey = "key" in saved ? saved.key : null;
  const lesson = {
    id: "zz-test-no-such-lesson",
    ownerId: "zz-test-no-such-teacher",
    topic: "Water cycle",
    subject: "Science",
    grade: 4,
    games: [],
    fileName: "water.docx",
    fileType: "docx" as const,
    sizeBytes: docxBytes.length,
    unitLabel: "page" as const,
    unitCount: 1,
    unitCountIsEstimate: true,
    wordCount: read.wordCount,
    tablesRead: 0,
    picturesSkipped: 1,
    picturesRead: null,
    chartsRead: 1,
    textLevel: read.textLevel,
    units: read.units,
    textWasCut: false,
    status: "making" as const,
    errorCode: null,
    makingStep: "pictures" as const,
    makingStartedAt: null,
    queuedAt: null,
    approvedAt: null,
    archivedAt: null,
    fileKey,
    fileNote: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  check("making: pictures can be read", canReadPictures(lesson));
  check("making: not again after they were read", !canReadPictures({ ...lesson, picturesRead: 1 }));
  check("making: not without the kept file", !canReadPictures({ ...lesson, fileKey: null }));

  const completions = groqClient().chat.completions as unknown as { create: unknown };
  let sentImages = 0;
  const answerWith = (content: string) => {
    completions.create = (body: { messages: { content: unknown }[] }) => {
      const parts = body.messages[1]?.content as { type: string }[];
      sentImages = parts.filter((p) => p.type === "image_url").length;
      const answer = { choices: [{ finish_reason: "stop", message: { content } }] };
      return { withResponse: async () => ({ data: answer, response: { headers: new Headers() } }) };
    };
  };

  answerWith(JSON.stringify({ pictures: [{ n: 1, useful: true, text: "A diagram: 1 Evaporation, 2 Condensation." }] }));
  const withPictures = await readLessonPictures(lesson);
  check("making: one picture sent", sentImages === 1, String(sentImages));
  check("making: picture note added to the text", withPictures.units[0]?.text.includes("[Picture] A diagram: 1 Evaporation") === true);
  check("making: picturesRead = 1", withPictures.picturesRead === 1, String(withPictures.picturesRead));
  check("making: word count grew", withPictures.wordCount > lesson.wordCount);

  answerWith(JSON.stringify({ pictures: [{ n: 1, useful: false, text: "" }] }));
  const decoration = await readLessonPictures(lesson);
  check("making: a decoration adds nothing", decoration.units[0]?.text === lesson.units[0]?.text && decoration.picturesRead === 0);

  answerWith("this is not JSON");
  const broken = await readLessonPictures(lesson);
  check("making: a bad answer never fails the lesson", broken.picturesRead === 0 && broken.units[0]?.text === lesson.units[0]?.text);

  const missingFile = await readLessonPictures({ ...lesson, fileKey: "dev/lessons/gone.docx" });
  check("making: a missing file never fails the lesson", missingFile.picturesRead === 0);

  await prisma.$disconnect();
}

main()
  .catch((err) => {
    failures++;
    console.error("Test crashed:", err);
  })
  .finally(() => {
    console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll checks PASS");
    process.exitCode = failures ? 1 : 0;
  });
