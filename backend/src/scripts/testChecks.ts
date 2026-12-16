// `npm run test-checks`: runs hand-made cards through checkCards with a made-up lesson and
// prints PASS or FAIL for each rule. Makes NO AI call (the request checks use a fake AI).
import path from "node:path";
import dotenv from "dotenv";
import { gameRequestOrder, toRawCards } from "../ai/answerShape";
import { noteTokenBudget, tokenWaitSeconds } from "../ai/providerHealth";
import { createCardChecker, keepBest, type RejectReason } from "../lessons/checkCards";
import { packDone, packGames, playableGames } from "../games/packs";
import { cardTypesFor, cardsPerGame, type QuestionCard, type CardGameId, type GameId } from "../content/questionCard";

const lesson = {
  id: "test-lesson",
  fileType: "pdf" as const,
  units: [
    { number: 1, text: "Plants need sunlight to make food.\nThe leaves catch the light." },
    { number: 2, text: "Roots take in water from the soil. Water moves up the stem to the leaves." },
  ],
};

function newChecker(games: CardGameId[]) {
  return createCardChecker({ lesson, subject: "Science", topic: "Plants", grade: 4, games });
}

/** Adds one card and says whether it was kept (with the card) or rejected (with the reason). */
function addOne(checker: ReturnType<typeof newChecker>, raw: object): { card?: QuestionCard; reason?: RejectReason } {
  const before = { ...checker.rejected() };
  if (checker.add([raw]) === 1) return { card: checker.cards().at(-1) };
  const after = checker.rejected();
  const reason = (Object.keys(after) as RejectReason[]).find((r) => (after[r] ?? 0) > (before[r] ?? 0));
  return { reason };
}

const mc = (prompt: string, extra: object = {}) => ({
  type: "multiple_choice",
  prompt,
  choices: ["Sunlight", "Sand", "Salt", "Smoke"],
  answer: "Sunlight",
  level: "easy",
  explanation: "The lesson says so.",
  sourcePage: 1,
  sourceQuote: "Plants need sunlight to make food.",
  unsure: false,
  ...extra,
});

let failures = 0;
function check(name: string, ok: boolean, detail: string): void {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  (${detail})`}`);
}

const checker = newChecker(["quiz-show", "match-up", "fill-blank"]);

// 1. Quote not in the lesson
let r = addOne(checker, mc("What do plants need to make food?", { sourceQuote: "Plants eat pizza on Fridays.", sourcePage: 2 }));
check(
  "quote not in lesson -> flag not_in_lesson, no sourcePage",
  r.card?.flag === "not_in_lesson" && r.card.sourcePage === undefined && r.card.sourceQuote === undefined,
  JSON.stringify(r),
);

// 2. Real quote, wrong page from the AI
r = addOne(checker, mc("Where does water go after the roots?", {
  choices: ["Up the stem", "Into the sky", "Down the soil", "Into the sun"],
  answer: "Up the stem",
  sourceQuote: "Water moves up the stem to the leaves",
  sourcePage: 1,
}));
check("real quote -> page where OUR code found it (2, AI said 1)", r.card?.sourcePage === 2 && !r.card.flag, JSON.stringify(r));

// 3. unsure + real quote
r = addOne(checker, mc("What catches the light?", {
  choices: ["The leaves", "The roots", "The soil", "The water"],
  answer: "The leaves",
  sourceQuote: "The leaves catch the light.",
  unsure: true,
}));
check("unsure: true + real quote -> flag ai_unsure", r.card?.flag === "ai_unsure" && r.card.sourcePage === 1, JSON.stringify(r));
check("the unsure field is removed from the card", r.card !== undefined && !("unsure" in r.card), JSON.stringify(r.card));

// 4. Answer not one of the choices
r = addOne(checker, mc("What do roots take in?", { answer: "Water" }));
check("answer not in choices -> rejected", r.reason === "broke the card format", JSON.stringify(r));

// 5. Repeated question (different case, spaces and punctuation)
r = addOne(checker, mc("what do PLANTS need to make food ???"));
check("repeated question -> dropped", r.reason === "repeated question", JSON.stringify(r));

// 6. A pair that reuses a right side
const pair = (left: string, right: string) => ({
  type: "matching_pair", prompt: left, answer: right, choices: [], level: "easy",
  sourceQuote: "Roots take in water from the soil.", unsure: false,
});
addOne(checker, pair("Roots", "Take in water"));
r = addOne(checker, pair("Stem", "take in water!"));
check("pair reusing a right side -> dropped", r.reason === "pair side used twice", JSON.stringify(r));

// 7. Fill-blank with two ___
r = addOne(checker, {
  type: "fill_blank", prompt: "___ take in ___ from the soil.", choices: ["Roots", "Leaves", "Stems"], answer: "Roots",
  level: "medium", sourceQuote: "Roots take in water from the soil.", unsure: false,
});
check("fill-blank with two ___ -> rejected", r.reason === "blank problem", JSON.stringify(r));

// 8. A card type that was not picked
const quizOnly = newChecker(["quiz-show"]);
r = addOne(quizOnly, pair("Leaves", "Catch the light"));
check("card type not picked -> dropped", r.reason === "type not asked for", JSON.stringify(r));

// 9. Keeping the target number: unmarked cards first
const fake = (id: string, level: QuestionCard["level"], flag?: QuestionCard["flag"]) =>
  ({ id, level, ...(flag ? { flag } : {}) }) as QuestionCard;
const pool = [fake("a", "easy", "not_in_lesson"), fake("b", "easy"), fake("c", "medium"), fake("d", "hard"), fake("e", "easy")];
const kept = keepBest(pool, 3).map((card) => card.id).join("");
check("extra cards: keeps unmarked first with a level mix", kept === "bcd", `kept ${kept}`);

// 10. An answer without the matchUp list: 0 pairs, no crash. Types come from the list names.
try {
  const answerChecker = newChecker(["quiz-show", "match-up"]);
  const { type: _type, ...quizItem } = mc("What do plants need to make food?");
  const raw = toRawCards({ quizShow: [quizItem] }, ["quiz-show", "match-up"]);
  answerChecker.add(raw.cards);
  const broken = toRawCards({ quizShow: "oops", matchUp: null }, ["quiz-show", "match-up"]);
  answerChecker.add(broken.cards);
  check(
    "answer missing the matchUp list -> 0 pairs, no crash",
    answerChecker.count("match-up") === 0 && answerChecker.count("quiz-show") === 1 && raw.received["match-up"] === 0,
    `pairs ${answerChecker.count("match-up")}, quiz ${answerChecker.count("quiz-show")}`,
  );
} catch (err) {
  check("answer missing the matchUp list -> 0 pairs, no crash", false, `crashed: ${String(err)}`);
}

// 11. Groq's token budget: wait only when the next request does not fit, and only until the reset.
{
  const now = 1_000_000;
  noteTokenBudget("groq", 5000, 20, now); // 5,000 tokens left, full again in 20 s
  const enough = tokenWaitSeconds("groq", 4000, now);
  const notEnough = tokenWaitSeconds("groq", 6000, now + 5000); // 15 s left, plus 1
  const afterReset = tokenWaitSeconds("groq", 6000, now + 21_000);
  check(
    "tokenWaitSeconds: 0 when enough, seconds to reset + 1 when not, 0 after reset",
    enough === 0 && notEnough === 16 && afterReset === 0,
    `enough ${enough}, not enough ${notEnough}, after reset ${afterReset}`,
  );
}

// 12. One request per game: Match Up goes first.
{
  const order = gameRequestOrder(["quiz-show", "match-up"]).join(",");
  check("game request order for quiz-show + match-up -> match-up, quiz-show", order === "match-up,quiz-show", order);
}

// 13. Games that share a card type need it once (tl-2).
{
  const types = (games: GameId[]) => cardTypesFor(games).join(",");
  check(
    "cardTypesFor: quiz-show + tumbang-lata -> one multiple_choice",
    types(["quiz-show", "tumbang-lata"]) === "multiple_choice" && types(["tumbang-lata", "quiz-show"]) === "multiple_choice",
    types(["quiz-show", "tumbang-lata"]),
  );
  check("cardTypesFor: tumbang-lata alone -> multiple_choice", types(["tumbang-lata"]) === "multiple_choice", types(["tumbang-lata"]));
  check(
    "cardTypesFor: quiz-show + tumbang-lata + jeepney -> one multiple_choice (Jeepney plays the Quiz Show cards)",
    types(["quiz-show", "tumbang-lata", "jeepney"]) === "multiple_choice" && types(["jeepney"]) === "multiple_choice",
    types(["quiz-show", "tumbang-lata", "jeepney"]),
  );
  check(
    "cardTypesFor: talon -> multiple_choice (Talon plays the Quiz Show cards)",
    types(["talon"]) === "multiple_choice" && types(["quiz-show", "talon"]) === "multiple_choice",
    types(["talon"]),
  );
  check(
    "cardTypesFor: habulan -> multiple_choice (Habulan plays the Quiz Show cards)",
    types(["habulan"]) === "multiple_choice" && types(["quiz-show", "habulan"]) === "multiple_choice",
    types(["habulan"]),
  );
  check(
    "cardTypesFor: basaan -> multiple_choice (Basaan plays the Quiz Show cards)",
    types(["basaan"]) === "multiple_choice" && types(["quiz-show", "basaan"]) === "multiple_choice",
    types(["basaan"]),
  );
  check(
    "cardTypesFor: sipa -> multiple_choice (Sipa plays the Quiz Show cards)",
    types(["sipa"]) === "multiple_choice" && types(["quiz-show", "sipa"]) === "multiple_choice",
    types(["sipa"]),
  );
  check(
    "cardTypesFor: flappy -> multiple_choice (Flappy Buddy plays the Quiz Show cards)",
    types(["flappy"]) === "multiple_choice" && types(["quiz-show", "flappy"]) === "multiple_choice",
    types(["flappy"]),
  );
  {
    // Admin game switches: an off game leaves the pack, so the pack is done without it.
    const counts = { ...cardsPerGame([]), "quiz-show": 9, basaan: 9, sipa: 9 };
    const off = new Set(["basaan"]);
    const games = playableGames(["quiz-show", "basaan", "sipa"], counts, off);
    check("game switches: an off game leaves the pack", games.join(",") === "quiz-show,sipa", games.join(","));
    check(
      "game switches: the pack is done without the off game",
      packDone(games, (g) => g !== "basaan"),
      "not done",
    );
    check(
      "game switches: nothing off = the pack as before",
      packGames(["quiz-show", "basaan"], counts).length === 2,
      String(packGames(["quiz-show", "basaan"], counts).length),
    );
  }
  check(
    "cardTypesFor: tumbang-lata + match-up -> both types, in order",
    types(["tumbang-lata", "match-up"]) === "multiple_choice,matching_pair",
    types(["tumbang-lata", "match-up"]),
  );
}

// 14. One AI request per card type. A fake AI answers, so no real AI is called.
async function requestChecks() {
  dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });
  if (!process.env.DATABASE_URL) {
    console.log("SKIP  request checks (backend/.env is needed to load the AI code)");
    return;
  }
  // Loaded only now: env.ts stops without its settings.
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { groq } = require("../ai/providers/groq") as typeof import("../ai/providers/groq");
  const { generateQuestions } = require("../lessons/generateQuestions") as typeof import("../lessons/generateQuestions");
  const { MAX_OUTPUT_TOKENS_PER_GAME } = require("../lessons/limits") as typeof import("../lessons/limits");
  /* eslint-enable @typescript-eslint/no-require-imports */

  const asked: { lists: string; tokens?: number }[] = [];
  const realAsk = groq.ask;
  const realHasKey = groq.hasKey;
  const realEstimate = groq.estimateTokens;
  groq.hasKey = true;
  groq.estimateTokens = undefined;
  groq.ask = async (request) => {
    // The DepEd competency request (no game lists) comes after the questions; only count question requests here.
    if (Object.keys(request.lists).length) asked.push({ lists: Object.keys(request.lists).join(","), tokens: request.maxOutputTokens });
    else return { json: {}, lesson: { text: "x", textWasCut: false, lastUnitUsed: 1, estimatedTokens: 50 } as never };
    const prompts = ["What do plants need to make food?", "What do leaves catch?", "What takes in water?", "Where does water go?"];
    const quizShow = prompts.map((prompt) => {
      const { type: _type, ...item } = mc(prompt);
      return item;
    });
    const sent = { text: "Plants need sunlight to make food.", textWasCut: false, lastUnitUsed: 2, estimatedTokens: 100 };
    return { json: { quizShow }, lesson: sent as never };
  };
  const run = (games: GameId[]) =>
    generateQuestions({
      lesson: { ...lesson, unitLabel: "page", textLevel: "ok" } as never,
      subject: "Science",
      topic: "Plants",
      grade: 4,
      games,
      order: ["groq"],
    });
  try {
    asked.length = 0;
    const alone = await run(["tumbang-lata"]);
    check(
      "tumbang-lata alone -> one multiple-choice request with the Quiz Show token limit",
      asked.length === 1 && asked[0]!.lists === "quiz-show" && asked[0]!.tokens === MAX_OUTPUT_TOKENS_PER_GAME["quiz-show"],
      JSON.stringify(asked),
    );
    check(
      "tumbang-lata alone -> the summary has Tumbang Lata with its cards",
      Object.keys(alone.summary.games).join(",") === "tumbang-lata" && (alone.summary.games["tumbang-lata"]?.count ?? 0) >= 3,
      JSON.stringify(alone.summary.games),
    );
    asked.length = 0;
    const both = await run(["tumbang-lata", "quiz-show"]);
    check("quiz-show + tumbang-lata -> one multiple-choice request", asked.length === 1 && asked[0]!.lists === "quiz-show", JSON.stringify(asked));
    check(
      "quiz-show + tumbang-lata -> both in the summary with the same cards",
      Object.keys(both.summary.games).join(",") === "quiz-show,tumbang-lata" &&
        both.summary.games["quiz-show"]?.count === both.summary.games["tumbang-lata"]?.count,
      JSON.stringify(both.summary.games),
    );
  } catch (err) {
    check("request checks ran without a crash", false, err instanceof Error ? err.message : "error");
  } finally {
    groq.ask = realAsk;
    groq.hasKey = realHasKey;
    groq.estimateTokens = realEstimate;
  }
}

// 15. Groq only: the backup model answers when the main model is busy. Fake answers, no real AI.
async function backupChecks() {
  if (!process.env.DATABASE_URL) {
    console.log("SKIP  backup checks (backend/.env is needed to load the AI code)");
    return;
  }
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { groq, groqBackup, thinkingFor } = require("../ai/providers/groq") as typeof import("../ai/providers/groq");
  const { generateWithFallback } = require("../ai/generateWithFallback") as typeof import("../ai/generateWithFallback");
  const { AiError } = require("../ai/aiError") as typeof import("../ai/aiError");
  const { markOk } = require("../ai/providerHealth") as typeof import("../ai/providerHealth");
  const { env } = require("../config/env") as typeof import("../config/env");
  /* eslint-enable @typescript-eslint/no-require-imports */

  check("thinking: qwen -> reasoning_effort none", thinkingFor("qwen/qwen3.8-27b").reasoning_effort === "none", "");
  check(
    "thinking: gpt-oss -> low, reasoning hidden",
    thinkingFor("openai/gpt-oss-120b").reasoning_effort === "low" && thinkingFor("openai/gpt-oss-120b").include_reasoning === false, "",
  );
  check("thinking: other models -> nothing sent", Object.keys(thinkingFor("llama-3.3-70b-versatile")).length === 0, "");
  check("order: main model first, then backup", env.aiOrder.join(",") === (env.groqBackupModel ? "groq,groq-backup" : "groq"), env.aiOrder.join(","));

  const saved = { a: groq.ask, b: groqBackup.ask, ha: groq.hasKey, hb: groqBackup.hasKey, ea: groq.estimateTokens, eb: groqBackup.estimateTokens };
  groq.hasKey = groqBackup.hasKey = true;
  groq.estimateTokens = groqBackup.estimateTokens = undefined;
  const sent = { text: "Plants need sunlight.", textWasCut: false, lastUnitUsed: 1, estimatedTokens: 100 } as never;
  const request = { instructions: "x", lesson: {} as never, lists: { "quiz-show": 1 }, maxLessonWords: 100 };
  try {
    groq.ask = async () => { throw new AiError("busy", "HTTP 503"); };
    groqBackup.ask = async () => ({ json: { quizShow: [] }, lesson: sent });
    const answer = await generateWithFallback(request, { order: ["groq", "groq-backup"] });
    check("main busy -> backup model answers", answer.provider === "groq-backup" && answer.usedBackup, answer.provider);

    // Clear the "busy" note from the check above, so the main model is really asked this time.
    markOk("groq");
    let mainAsked = false;
    groq.ask = async () => { mainAsked = true; throw new AiError("bad_key", "model not found (HTTP 404)"); };
    const gone = await generateWithFallback(request, { order: ["groq", "groq-backup"] });
    check("main model removed (404) -> main was asked", mainAsked, "main was skipped");
    check("main model removed (404) -> backup model answers", gone.provider === "groq-backup", gone.provider);
  } catch (err) {
    check("backup checks ran without a crash", false, err instanceof Error ? err.message : "error");
  } finally {
    groq.ask = saved.a; groqBackup.ask = saved.b; groq.hasKey = saved.ha; groqBackup.hasKey = saved.hb;
    groq.estimateTokens = saved.ea; groqBackup.estimateTokens = saved.eb;
  }
}

void requestChecks().then(backupChecks).then(() => {
  console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll checks PASS");
  process.exitCode = failures ? 1 : 0;
});
