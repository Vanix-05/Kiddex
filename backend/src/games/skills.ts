// Mastery per DepEd competency (revision step 3). Rule-based, worked out from the saved
// answers every time; nothing extra is saved. A "skill" is the answer's question's
// DepEd competency, or, when the question has none (old lessons, other subjects,
// "None of these"), the round's topic, so every answer still counts somewhere.
// Pure functions: no database.
import { competencyLabel, findCompetency, NO_COMPETENCY } from "../content/competencies";
import { topicKeyOf } from "./levelPath";
import { HELP_BELOW, MASTERED_FROM, needsHelp, overallMastery, topicMastery, type MasteryAnswer, type TopicMastery } from "./mastery";

/** One saved answer with what it was about. */
export interface SkillAnswer extends MasteryAnswer {
  /** The question's competency id, "none", or null (not picked / question deleted). */
  competencyId: string | null;
}

/** A round as the skills need it: newest first (as reportStore.loadRounds gives them). */
export interface SkillRound {
  studentId: string;
  topic: string;
  /** The assignment's name, else the lesson title. */
  lesson: string;
  endedAt: Date;
  /** Highest position first. */
  answers: readonly SkillAnswer[];
}

export interface StudentSkill {
  /** The competency id, or "topic:<topic key>". */
  key: string;
  /** The DepEd competency id, or null for a topic. */
  competencyId: string | null;
  /** "Q2 · #11" or the English code ("EN4LR-I-1"); null for a topic. */
  label: string | null;
  /** The competency as a sentence, or the topic as written in the newest round. */
  text: string;
  /** The newest round's lesson. */
  lesson: string;
  newestAt: Date;
  mastery: TopicMastery;
}

/** The guide writes competencies in lower case: show them as a sentence, without a trailing ";" or ".". */
export const competencySentence = (text: string) => {
  const t = text.trim().replace(/[;.,]+$/, "");
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** The skill key of an answer in a round about `topic`. */
export function skillKeyOf(competencyId: string | null, topic: string): string {
  if (competencyId && competencyId !== NO_COMPETENCY && findCompetency(competencyId)) return competencyId;
  return `topic:${topicKeyOf(topic)}`;
}

/** Each Student's skills with their mastery. `rounds` must be newest first, each round's answers highest position first. */
export function skillsByStudent(rounds: readonly SkillRound[]): Map<string, StudentSkill[]> {
  const grouped = new Map<string, Map<string, { first: SkillRound; answers: MasteryAnswer[] }>>();
  for (const r of rounds) {
    const skills = grouped.get(r.studentId) ?? new Map();
    grouped.set(r.studentId, skills);
    for (const a of r.answers) {
      const key = skillKeyOf(a.competencyId, r.topic);
      const entry = skills.get(key) ?? { first: r, answers: [] };
      entry.answers.push({ right: a.right, helped: a.helped });
      skills.set(key, entry);
    }
  }
  const result = new Map<string, StudentSkill[]>();
  for (const [studentId, skills] of grouped) {
    result.set(
      studentId,
      [...skills].map(([key, { first, answers }]) => {
        const c = key.startsWith("topic:") ? undefined : findCompetency(key);
        return {
          key,
          competencyId: c ? c.id : null,
          label: c ? competencyLabel(c) : null,
          text: c ? competencySentence(c.text) : first.topic.trim(),
          lesson: first.lesson,
          newestAt: first.endedAt,
          mastery: topicMastery(answers),
        };
      }),
    );
  }
  return result;
}

/** The DepEd competencies a Student has mastered (80%+ over at least 8 answers). */
export const masteredCompetencies = (skills: readonly StudentSkill[]) =>
  skills.filter((s) => s.competencyId && s.mastery.percent !== null && s.mastery.percent >= MASTERED_FROM).map((s) => s.competencyId!);

/** Weakest first; "not enough yet" last; then by text. */
export const weakestFirst = (a: StudentSkill, b: StudentSkill) => {
  const pa = a.mastery.percent;
  const pb = b.mastery.percent;
  if (pa === null || pb === null) return pa === pb ? a.text.localeCompare(b.text) : pa === null ? 1 : -1;
  return pa - pb || a.text.localeCompare(b.text);
};

/**
 * A Student's overall mastery and Needs help. Overall = the average of the topic percents
 * (every answer counts, like "Mastery now" after a round), so it shows after one round of 8.
 * Needs help = any topic OR any DepEd competency (8+ answers) under 65% (Emerging).
 */
export function studentStanding(topics: readonly { mastery: TopicMastery }[], skills: readonly StudentSkill[]) {
  const all = [...topics.map((t) => t.mastery), ...skills.map((k) => k.mastery)];
  return { mastery: overallMastery(topics.map((t) => t.mastery)), needsHelp: needsHelp(all) };
}

/** What a Student needs help with: the weakest DepEd competency under 65%, else the weakest topic. */
export function weakestSpot(
  topics: readonly { topic: string; mastery: TopicMastery }[],
  skills: readonly StudentSkill[],
): { text: string; percent: number } | null {
  const skill = [...skills].sort(weakestFirst)[0];
  if (skill && skill.mastery.percent !== null && skill.mastery.percent < HELP_BELOW) {
    return { text: skill.label ? `${skill.label} ${skill.text}` : skill.text, percent: skill.mastery.percent };
  }
  const topic = topics
    .filter((t) => t.mastery.percent !== null)
    .sort((a, b) => a.mastery.percent! - b.mastery.percent!)[0];
  return topic ? { text: topic.topic, percent: topic.mastery.percent! } : null;
}
