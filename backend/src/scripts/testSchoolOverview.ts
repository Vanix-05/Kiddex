// `npm run test-school-overview`: checks the Admin's School overview (src/admin/schoolOverview.ts)
// with made-up rounds. No database, no network.
import { MIN_MEASURED, schoolOverview, type OverviewSectionInput } from "../admin/schoolOverview";
import type { ReportRound } from "../store/reportStore";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : `  (${detail})`}`);
}

// Wednesday Dec 16 2026, 10:00 in the Philippines (UTC+8). This week = Mon Dec 14 to Sun Dec 20.
const NOW = new Date("2026-12-16T02:00:00Z");
const at = (day: string) => new Date(`${day}T03:00:00Z`);

let n = 0;
/** One round of 8 answers, `right` of them right, on `day` (Philippine). */
function round(studentId: string, day: string, right: number, topic = "Fractions"): ReportRound {
  n++;
  return {
    id: `r${n}`,
    studentId,
    topic,
    endedAt: at(day),
    createdAt: at(day),
    assignmentId: null,
    lessonId: "l1",
    game: "quiz-show",
    countsForMission: false,
    lesson: "Fractions",
    answers: Array.from({ length: 8 }, (_, i) => ({ position: 8 - i, right: i < right, helped: false, competencyId: null })),
  };
}

const ids = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => `${prefix}${i}`);
const t = (id: string, name: string, active = true) => ({ id, name, active });

// A: 6 Students, all measured this week: 2 at 50% (need help), 4 at 100%. → mastery 83, need help 2.
// B: 6 Students, only 3 played (4 rounds) → hidden (fewer than 5 measured). 3 never played → away.
// C: Grade 3, 5 Students, all at 75%, played LAST week only → measured, 0 need help, all 5 away? (last week Tue Dec 8 = 8 days ago) → away 5.
const A = ids("a", 6);
const B = ids("b", 6);
const C = ids("c", 5);
const sections: OverviewSectionInput[] = [
  { id: "sA", grade: 4, name: "Narra", teacher: t("t1", "Ms. Cruz"), studentIds: A },
  { id: "sB", grade: 4, name: "Acacia", teacher: t("t2", "Mr. Gucci", false), studentIds: B },
  { id: "sC", grade: 3, name: "Rosal", teacher: t("t3", "Ms. Santos"), studentIds: C },
];
const rounds: ReportRound[] = [
  ...A.map((id, i) => round(id, "2026-12-15", i < 2 ? 4 : 8)),
  ...B.slice(0, 3).map((id) => round(id, "2026-12-14", 2)),
  round(B[0]!, "2026-12-16", 2),
  ...C.map((id) => round(id, "2026-12-08", 6)),
].sort((a, b) => b.endedAt.getTime() - a.endedAt.getTime());

const o = schoolOverview(sections, rounds, NOW);
const row = (id: string) => o.sections.find((s) => s.id === id)!;

check("week is Mon Dec 14 to Sun Dec 20", o.week.from === "2026-12-14" && o.week.to === "2026-12-20", JSON.stringify(o.week));
check("minMeasured is 5", o.minMeasured === MIN_MEASURED && MIN_MEASURED === 5);
check("17 Students in all", o.students === 17, String(o.students));
check("9 active this week (6 in A + 3 in B)", o.activeThisWeek === 9, String(o.activeThisWeek));
check("10 rounds this week, 5 last week", o.roundsThisWeek === 10 && o.roundsLastWeek === 5, `${o.roundsThisWeek}/${o.roundsLastWeek}`);
check("A: mastery 83, need help 2, away 0", row("sA").mastery === 83 && row("sA").needHelp === 2 && row("sA").away === 0, JSON.stringify(row("sA")));
check("B: only 3 measured → mastery and need help hidden (null)", row("sB").measured === 3 && row("sB").mastery === null && row("sB").needHelp === null, JSON.stringify(row("sB")));
check("B: 3 never played → away 3, active 3", row("sB").away === 3 && row("sB").activeThisWeek === 3, JSON.stringify(row("sB")));
check("B: Teacher Off is passed on", row("sB").teacherActive === false);
check("C: 5 measured (exactly the minimum) → mastery 75, need help 0", row("sC").mastery === 75 && row("sC").needHelp === 0, JSON.stringify(row("sC")));
check("C: last played 8 days ago → all 5 away, 0 active", row("sC").away === 5 && row("sC").activeThisWeek === 0);
check("away in all = 8", o.away === 8, String(o.away));
check("school mastery = average of the 14 measured (2×50 + 4×100 + 3×25 + 5×75) / 14 = 68", o.mastery === 68, String(o.mastery));
check("sorted: most need help first, hidden last", o.sections.map((s) => s.id).join() === "sA,sC,sB", o.sections.map((s) => s.id).join());
check(
  "grades: 3 then 4, with band counts (Grade 4: 2 emerging + 3 emerging from B + 4 advancing + 3 just started)",
  o.grades.length === 2 &&
    o.grades[0]!.grade === 3 &&
    o.grades[0]!.bands.connecting === 5 &&
    o.grades[1]!.bands.emerging === 5 &&
    o.grades[1]!.bands.advancing === 4 &&
    o.grades[1]!.bands.justStarted === 3,
  JSON.stringify(o.grades),
);
const text = JSON.stringify(o);
check("numbers only: no Student ids in the answer", !/"a\d"|"b\d"|"c\d"/.test(text));

const few = schoolOverview([{ ...sections[0]!, studentIds: A.slice(0, 4) }], rounds, NOW);
check("whole school with 4 measured → school mastery hidden (null)", few.mastery === null && few.sections[0]!.mastery === null);
const none = schoolOverview([], [], NOW);
check("no sections → zeros, no grades", none.students === 0 && none.sections.length === 0 && none.grades.length === 0 && none.mastery === null);

console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll School overview checks passed.");
process.exit(failures ? 1 : 0);
