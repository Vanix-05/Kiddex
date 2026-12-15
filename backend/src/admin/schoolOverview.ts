// The Admin's School overview (GET /api/admin/overview): every section in numbers only,
// so the Admin can see where to help. It reuses the Teacher's step 5 rules (mastery per
// Student, Needs help = any competency or topic under 65%, Away 7+ days, DepEd bands).
// NUMBERS ONLY: no Student names, School IDs or ids leave this file (RA 10173 Sec. 11,
// proportionality). To see names, the Admin uses Open as Teacher, which is logged.
// Rule-based and worked out from the saved rounds every time; nothing extra is saved.
// Pure functions: the route loads the data (src/routes/admin.ts).
import { bandCounts, isAway, type BandCounts } from "../games/analytics";
import { studentStanding, skillsByStudent } from "../games/skills";
import { phDay, phWeekDays } from "../games/streak";
import { topicsByStudent, type ReportRound } from "../store/reportStore";

/**
 * A section (or the whole school) needs at least this many Students with a mastery %
 * before its average and Needs help count are shown; fewer → "Not enough data yet".
 * Small groups are hidden in aggregate reports (NCES 2010, SLDS Technical Brief 3);
 * the number 5 is our own choice.
 */
export const MIN_MEASURED = 5;

export interface OverviewSectionInput {
  id: string;
  grade: number;
  name: string;
  teacher: { id: string; name: string; active: boolean };
  /** Registered Students only (not removed), the same as the Teacher's Progress page. */
  studentIds: string[];
}

export interface OverviewSection {
  id: string;
  grade: number;
  name: string;
  teacherId: string;
  teacherName: string;
  teacherActive: boolean;
  students: number;
  /** Students who finished a round this week (Monday to Sunday, Philippine time). */
  activeThisWeek: number;
  /** Students with a mastery % (8+ answers in a topic). */
  measured: number;
  /** Average of the Students' mastery; null when fewer than MIN_MEASURED are measured. */
  mastery: number | null;
  /** Students who need help; null when fewer than MIN_MEASURED are measured. */
  needHelp: number | null;
  away: number;
}

export interface SchoolOverview {
  week: { from: string; to: string };
  minMeasured: number;
  students: number;
  activeThisWeek: number;
  roundsThisWeek: number;
  roundsLastWeek: number;
  /** The school's average mastery; null when fewer than MIN_MEASURED Students are measured. */
  mastery: number | null;
  away: number;
  /** Needs help first (hidden ones last), then grade, then name. */
  sections: OverviewSection[];
  /** Only the grades that have a section, lowest first. */
  grades: { grade: number; bands: BandCounts }[];
}

const average = (list: readonly number[]) => (list.length ? list.reduce((s, n) => s + n, 0) / list.length : null);
const addDays = (day: string, days: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Rounds must be newest first (as loadRounds gives them). */
export function schoolOverview(
  sections: readonly OverviewSectionInput[],
  rounds: readonly ReportRound[],
  now = new Date(),
): SchoolOverview {
  const week = phWeekDays(now);
  const thisWeek = new Set(week);
  const lastWeek = new Set(week.map((d) => addDays(d, -7)));

  const roundsOf = new Map<string, ReportRound[]>();
  for (const r of rounds) {
    const list = roundsOf.get(r.studentId) ?? [];
    list.push(r);
    roundsOf.set(r.studentId, list);
  }
  const skillsOf = skillsByStudent(rounds);
  const topicsOf = topicsByStudent(rounds);
  const standingOf = (id: string) => studentStanding(topicsOf.get(id) ?? [], skillsOf.get(id) ?? []);
  const activeNow = (id: string) => (roundsOf.get(id) ?? []).some((r) => thisWeek.has(phDay(r.createdAt)));
  const awayNow = (id: string) => isAway(roundsOf.get(id) ?? [], now);

  const schoolMasteries: number[] = [];
  const gradeMasteries = new Map<number, (number | null)[]>();
  let activeThisWeek = 0;
  let away = 0;
  let students = 0;

  const rows: OverviewSection[] = sections.map((s) => {
    const standings = s.studentIds.map(standingOf);
    const masteries = standings.map((st) => st.mastery).filter((m): m is number => m !== null);
    const enough = masteries.length >= MIN_MEASURED;
    const active = s.studentIds.filter(activeNow).length;
    const awayCount = s.studentIds.filter(awayNow).length;
    const avg = average(masteries);

    students += s.studentIds.length;
    activeThisWeek += active;
    away += awayCount;
    schoolMasteries.push(...masteries);
    const perGrade = gradeMasteries.get(s.grade) ?? [];
    perGrade.push(...standings.map((st) => st.mastery));
    gradeMasteries.set(s.grade, perGrade);

    return {
      id: s.id,
      grade: s.grade,
      name: s.name,
      teacherId: s.teacher.id,
      teacherName: s.teacher.name,
      teacherActive: s.teacher.active,
      students: s.studentIds.length,
      activeThisWeek: active,
      measured: masteries.length,
      mastery: enough && avg !== null ? Math.round(avg) : null,
      needHelp: enough ? standings.filter((st) => st.needsHelp).length : null,
      away: awayCount,
    };
  });

  rows.sort((a, b) => {
    if (a.needHelp === null || b.needHelp === null) {
      if (a.needHelp !== b.needHelp) return a.needHelp === null ? 1 : -1;
    } else if (a.needHelp !== b.needHelp) return b.needHelp - a.needHelp;
    return a.grade - b.grade || a.name.localeCompare(b.name);
  });

  const schoolAvg = average(schoolMasteries);
  return {
    week: { from: week[0]!, to: week[6]! },
    minMeasured: MIN_MEASURED,
    students,
    activeThisWeek,
    roundsThisWeek: rounds.filter((r) => thisWeek.has(phDay(r.createdAt))).length,
    roundsLastWeek: rounds.filter((r) => lastWeek.has(phDay(r.createdAt))).length,
    mastery: schoolMasteries.length >= MIN_MEASURED && schoolAvg !== null ? Math.round(schoolAvg) : null,
    away,
    sections: rows,
    grades: [...gradeMasteries]
      .sort(([a], [b]) => a - b)
      .map(([grade, list]) => ({ grade, bands: bandCounts(list) })),
  };
}
