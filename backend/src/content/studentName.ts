// The Student's character name (typed on the boat ticket at the end of the setup).
// The Student may type a nickname or their full name. Same rules as the frontend
// (frontend/src/setup/studentName.ts): change both sides together.
//   - letters and spaces, plus . - ' inside a name ("Ma. Clara", "Jose-Mari", "O'Neil")
//   - 2 to MAX_NAME characters after the spaces are tidied
//   - no unkind words (a short English + Filipino list, checked word by word)
// The Teacher always sees the name; classmates only when the Student turns
// "Show my name in the Lobby" on (Student.nameShown, off at first).

export const MAX_NAME = 20;
export const MIN_NAME = 2;

/** Trims, and turns any run of spaces into one space. */
export const tidyName = (text: string): string => text.normalize("NFC").trim().replace(/\s+/g, " ");

/** Letters first and last; inside, letters, single spaces and . - ' */
const NAME_SHAPE = /^\p{L}(?:[\p{L} .'-]*[\p{L}.])?$/u;

export const nameShapeOk = (name: string): boolean =>
  name.length >= MIN_NAME && name.length <= MAX_NAME && NAME_SHAPE.test(name);

// ---------- Unkind words ----------

/** Words that are refused as a whole word. Lowercase, no accents. */
const UNKIND_WORDS = [
  // English
  "fuck", "fucker", "fucking", "shit", "shitty", "bitch", "bastard", "asshole", "ass", "dick", "cock", "pussy",
  "cunt", "slut", "whore", "damn", "crap", "piss", "fag", "faggot", "nigger", "nigga", "retard", "retarded",
  "sex", "sexy", "porn", "penis", "vagina", "boobs", "boob", "tits", "butt", "poop", "stupid", "idiot", "dumb",
  "moron", "loser", "ugly", "fat", "hate", "kill", "killer", "die", "dead", "suck", "sucks",
  // Filipino
  "putangina", "tangina", "taena", "puta", "gago", "gaga", "tanga", "bobo", "boba", "ulol", "ulul", "tarantado",
  "tarantada", "leche", "lintik", "pakyu", "pakshet", "punyeta", "bwisit", "buwisit", "kupal", "pokpok", "puke",
  "pekpek", "titi", "burat", "bayag", "kantot", "jakol", "salsal", "hindot", "pucha", "peste", "inutil", "engot",
  "siraulo", "abnoy", "mangmang", "pangit", "panget", "baboy", "hayop", "demonyo", "tae", "utot", "unggoy",
];

/** Refused anywhere inside the name, even glued to other letters ("SuperFuck"). */
const UNKIND_PARTS = ["fuck", "shit", "bitch", "cunt", "nigg", "putang", "tangina", "pakyu", "kantot", "hindot", "jakol", "pokpok"];

/** Lowercase, no accents, letters only. */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");

/** "fuuuuck" → "fuck": doubled letters count once (only to catch stretched words). */
const squeeze = (text: string) => text.replace(/(.)\1+/g, "$1");

const WORDS = new Set(UNKIND_WORDS);
// Squeezed forms of the longer words only: "ass" → "as" would refuse real words.
const SQUEEZED_WORDS = new Set(UNKIND_WORDS.map(squeeze).filter((word) => word.length >= 4));
const PARTS = UNKIND_PARTS.map(squeeze);

/** True when the name has an unkind word in it. */
export function nameIsUnkind(name: string): boolean {
  const words = name.split(/[\s.'-]+/).map(plain).filter(Boolean);
  if (words.some((word) => WORDS.has(word) || SQUEEZED_WORDS.has(squeeze(word)))) return true;
  const joined = squeeze(words.join(""));
  return PARTS.some((part) => joined.includes(part));
}

export type NameCheck = { ok: true; name: string } | { ok: false; reason: "BAD_NAME" | "NAME_NOT_KIND" };

/** Tidies and checks a typed name. */
export function checkName(text: string): NameCheck {
  const name = tidyName(text);
  if (!nameShapeOk(name)) return { ok: false, reason: "BAD_NAME" };
  if (nameIsUnkind(name)) return { ok: false, reason: "NAME_NOT_KIND" };
  return { ok: true, name };
}
