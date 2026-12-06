/**
 * The Health Center's questions: FIXED, written and checked by the group (no AI).
 * Edit freely: the screens show them in this order (Wash Your Hands and Healthy
 * Tray shuffle their cards, What Should You Do? shuffles its answers).
 * Free practice: no stars or XP. Finishing all 4 stations earns the Health Center
 * badge (the doctor coat and the buddy's stethoscope in Dress Up).
 */

/** The building's id on the server (backend BUILDINGS) and in Student badges. */
export const HEALTH_CENTER = 'health'

export type StationId = 'bodyMap' | 'washHands' | 'healthyTray' | 'whatToDo'

export interface StationInfo {
  id: StationId
  name: string
  /** One line on the station card and under the station's title. */
  task: string
  /** The "Did you know?" card after the station. */
  fact: string
}

export const STATIONS: readonly StationInfo[] = [
  {
    id: 'bodyMap',
    name: 'Body Map',
    task: 'Drag each name to the right part of the body.',
    fact: 'Your heart beats about 100,000 times every day.',
  },
  {
    id: 'washHands',
    name: 'Wash Your Hands',
    task: 'Wash the hand step by step, and scrub off every germ!',
    fact: 'Washing with soap removes germs much better than water alone.',
  },
  {
    id: 'healthyTray',
    name: 'Healthy Tray',
    task: 'Put each food on the right tray: Go, Grow or Glow.',
    fact: 'Pinggang Pinoy says about half your plate should be vegetables and fruits.',
  },
  {
    id: 'whatToDo',
    name: 'What Should You Do?',
    task: 'Read what happened and pick the best thing to do.',
    fact: 'In the Philippines, you can call 911 for any emergency.',
  },
]

// ---------- The greeter ----------

/** The greeter: a chibi of a group member, standing in the room. */
export const GREETER_NAME = 'Balmond'

/**
 * Balmond's extra lines: fun facts and things he mutters to himself. Each time the
 * Student talks to him again, he says the next one (in this order, then from the top).
 * Facts are for the group to check like the questions.
 */
export const GREETER_EXTRAS: readonly string[] = [
  'Did you know? Your body has more than 600 muscles. Even smiling uses some!',
  'Hmm… where did I leave my axe? Oh right. No axes in the Health Center.',
  'Fun fact: you blink about 15 times every minute. You just blinked, didn’t you?',
  'Drink water, little warrior! Your body is more than half water.',
  'Hmm hmm hmm… Happy birthday to you… That’s how long I scrub my hands. Twice!',
  'Did you know? Your bones are still growing. Milk, fish and egg help them grow strong.',
  'Sleep is a superpower. Kids your age need about 9 to 12 hours every night.',
  'Achoo! … Sorry. Always sneeze into your elbow, like me.',
  'Did you know? Your heart is about the size of your fist. Make a fist and see!',
  'I was the strongest warrior in my village. Now I fight germs. They are tiny but sneaky.',
  'Fun fact: your nose can remember about a trillion smells. Not all of them are nice…',
  'Running, jumping, dancing: moving for an hour a day keeps your heart happy.',
]

/**
 * What Balmond says when the Student talks to him (one page per line, tap to go on).
 * `name` is the Student's name ('' before the boat ticket), `done` how many stations
 * are done, `talks` how many times the Student talked to him before on this visit.
 */
export function greeterLines(name: string, done: number, talks = 0): string[] {
  const hi = name ? `Hi, ${name}!` : 'Hi there!'
  if (talks === 0 && done === 0) {
    return [
      `${hi} Welcome to the Health Center. I’m ${GREETER_NAME}.`,
      'Walk to each station and finish all 4 to earn your own doctor coat!',
    ]
  }
  const extra = GREETER_EXTRAS[(talks > 0 ? talks - 1 : 0) % GREETER_EXTRAS.length]
  if (done < STATIONS.length) {
    const left = STATIONS.length - done
    const more = `${left} more ${left === 1 ? 'station' : 'stations'} to go.`
    const progress =
      done === 0 ? `Walk to a station to start. ${left} to go!` : talks === 0 ? `Welcome back, ${name || 'friend'}! Your stamps are still here. ${more}` : `Great work! ${more}`
    return [progress, extra]
  }
  if (talks === 0) {
    // Back after earning the badge: no fresh start, just a hello.
    return [`Welcome back, Dr. ${name || 'friend'}! You already earned your Health Center badge.`, 'Play any station again for fun. Your doctor coat is in Dress Up!']
  }
  return [`You did all 4 stations, ${name || 'doctor'}! Your doctor coat is waiting in Dress Up.`, extra]
}

// ---------- 1. Body Map ----------

export interface BodyPart {
  id: string
  name: string
  /** Where the organ is in the picture (assets/health/body-map.webp), in % of its width and height. */
  x: number
  y: number
  /** Which side of the picture its name slot sits on. */
  side: 'left' | 'right'
  /** The slot's height, in % of the picture (the slots on one side keep apart). */
  slotY: number
  /** The buddy says this after a wrong try. */
  hint: string
  /** The buddy says this after a right one. */
  right: string
}

export const BODY_PARTS: readonly BodyPart[] = [
  { id: 'brain', name: 'Brain', x: 50.3, y: 13.4, side: 'left', slotY: 13, hint: 'It helps you think and remember.', right: 'Your brain helps you think, learn and remember.' },
  { id: 'lungs', name: 'Lungs', x: 42.8, y: 49.4, side: 'left', slotY: 46, hint: 'You use them to breathe in air.', right: 'Your lungs help you breathe. They sit on both sides of your heart.' },
  { id: 'intestines', name: 'Intestines', x: 50.5, y: 72, side: 'left', slotY: 78, hint: 'A long, twisty tube in your belly.', right: 'Your intestines take the good parts out of your food.' },
  { id: 'heart', name: 'Heart', x: 52.3, y: 51, side: 'right', slotY: 36, hint: 'It pumps blood all over your body.', right: 'Your heart pumps blood all over your body.' },
  { id: 'stomach', name: 'Stomach', x: 57.3, y: 61.6, side: 'right', slotY: 66, hint: 'Food goes here first after you swallow.', right: 'Your stomach mashes up the food you swallow.' },
]

// ---------- Choice questions (What Should You Do?) ----------

export interface Choice {
  /** What happened, or the question. */
  question: string
  /** The right answer first (the screen shuffles them). */
  answers: readonly [right: string, ...wrong: string[]]
  hint: string
}

// ---------- 2. Wash Your Hands: Germ Scrub ----------

/** The 5 steps, in order. The Student taps the tap, the soap, the hand, the tap, the towel. */
export type ScrubStep = 'wet' | 'soap' | 'scrub' | 'rinse' | 'dry'

export const SCRUB_STEPS: readonly { id: ScrubStep; chip: string; ask: string; done: string }[] = [
  { id: 'wet', chip: 'Wet', ask: 'First, turn on the tap and wet your hands.', done: 'Nice and wet!' },
  { id: 'soap', chip: 'Soap', ask: 'Now press the soap pump.', done: 'Bubbles! Now scrub away every germ.' },
  {
    id: 'scrub',
    chip: 'Scrub',
    ask: 'Rub the germs off with your finger. Flip your hand: germs hide on the back too!',
    done: 'All clean! That’s about 20 seconds of scrubbing, like singing Happy Birthday twice.',
  },
  { id: 'rinse', chip: 'Rinse', ask: 'Turn on the tap again to rinse off the soap.', done: 'Rinsed!' },
  { id: 'dry', chip: 'Dry', ask: 'Last step: dry your hands with the clean towel.', done: 'Squeaky clean hands!' },
]

/** Tapping the wrong thing: what the buddy says, by the step the Student is on. */
export const SCRUB_HINTS: Record<ScrubStep, string> = {
  wet: 'Wet your hands first. Tap the tap!',
  soap: 'Soap comes next. Press the pink soap pump.',
  scrub: 'Not yet! Scrub every germ off first, on both sides.',
  rinse: 'Rinse the soap off first. Tap the tap.',
  dry: 'Dry your hands. Tap the towel.',
}

/** Where the germs hide (in the hand picture, 0..265 x 0..360). The back side has its own. */
export const GERMS: readonly { id: string; side: 'palm' | 'back'; x: number; y: number; where: string }[] = [
  { id: 'p1', side: 'palm', x: 105, y: 215, where: 'palm' },
  { id: 'p2', side: 'palm', x: 190, y: 225, where: 'palm' },
  { id: 'p3', side: 'palm', x: 120, y: 130, where: 'between your fingers' },
  { id: 'p4', side: 'palm', x: 196, y: 140, where: 'between your fingers' },
  { id: 'b1', side: 'back', x: 135, y: 220, where: 'back of your hand' },
  { id: 'b2', side: 'back', x: 131, y: 22, where: 'under your nails' },
  { id: 'b3', side: 'back', x: 193, y: 42, where: 'under your nails' },
]

// ---------- 3. Healthy Tray ----------

export type TrayId = 'go' | 'grow' | 'glow'

export const TRAYS: readonly { id: TrayId; name: string; line: string }[] = [
  { id: 'go', name: 'Go', line: 'Gives energy' },
  { id: 'grow', name: 'Grow', line: 'Helps you grow' },
  { id: 'glow', name: 'Glow', line: 'Keeps you healthy' },
]

export interface Food {
  /** Also the picture's name (foodIcons.tsx). */
  id: FoodId
  name: string
  tray: TrayId
  hint: string
}

export type FoodId = 'rice' | 'pandesal' | 'kamote' | 'fish' | 'egg' | 'milk' | 'malunggay' | 'mango' | 'kangkong'

export const FOODS: readonly Food[] = [
  { id: 'rice', name: 'Rice', tray: 'go', hint: 'It gives you energy to run and play.' },
  { id: 'pandesal', name: 'Pandesal', tray: 'go', hint: 'Bread gives you energy.' },
  { id: 'kamote', name: 'Kamote', tray: 'go', hint: 'Root crops like this give energy.' },
  { id: 'fish', name: 'Fish', tray: 'grow', hint: 'It helps build strong muscles.' },
  { id: 'egg', name: 'Egg', tray: 'grow', hint: 'It helps your body grow.' },
  { id: 'milk', name: 'Milk', tray: 'grow', hint: 'It helps build strong bones.' },
  { id: 'malunggay', name: 'Malunggay', tray: 'glow', hint: 'Green leafy vegetables keep you healthy.' },
  { id: 'mango', name: 'Mango', tray: 'glow', hint: 'Fruits help you fight sickness.' },
  { id: 'kangkong', name: 'Kangkong', tray: 'glow', hint: 'Green leafy vegetables keep you healthy.' },
]

// ---------- 4. What Should You Do? ----------

export const SITUATIONS: readonly Choice[] = [
  {
    question: 'You need to cough in class.',
    answers: ['Cough into your elbow or a tissue.', 'Cough into your hands.', 'Cough at a classmate.'],
    hint: 'Germs on your hands spread to everything you touch.',
  },
  {
    question: 'You got a small cut on your finger.',
    answers: ['Wash it with clean water and tell an adult.', 'Just ignore it.', 'Put some dirt on it.'],
    hint: 'A clean cut heals faster.',
  },
  {
    question: 'You played outside and feel very hot and tired.',
    answers: ['Drink water and rest in the shade.', 'Keep running in the sun.', 'Drink soda only.'],
    hint: 'Your body needs water when it’s hot.',
  },
  {
    question: 'You found some pills on the floor at home.',
    answers: ['Don’t eat them. Give them to an adult.', 'Taste one.', 'Give them to your little sister.'],
    hint: 'Only take medicine that an adult gives you.',
  },
  {
    question: 'Your classmate feels dizzy and falls down.',
    answers: ['Call a teacher or an adult right away.', 'Laugh at them.', 'Walk away.'],
    hint: 'Grown-ups know how to help.',
  },
  {
    question: 'It’s time for merienda.',
    answers: ['Wash your hands first.', 'Eat right away.', 'Wipe your hands on your shirt.'],
    hint: 'Clean hands keep germs out of your food.',
  },
]

/** A new shuffled copy (Fisher-Yates). `random` is for tests. */
export function shuffled<T>(list: readonly T[], random: () => number = Math.random): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
