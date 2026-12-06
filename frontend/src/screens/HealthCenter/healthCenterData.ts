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
    task: 'Tap the steps in the right order.',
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
 * What Balmond says when the Student talks to Balmond (one page per line, tap to go on).
 * `name` is the Student's name ('' before the boat ticket), `done` how many stations are done.
 */
export function greeterLines(name: string, done: number): string[] {
  const hi = name ? `Hi, ${name}!` : 'Hi there!'
  if (done === 0) {
    return [
      `${hi} Welcome to the Health Center. I’m ${GREETER_NAME}.`,
      'Walk to each station and finish all 4 to earn your own doctor coat!',
    ]
  }
  if (done < STATIONS.length) {
    const left = STATIONS.length - done
    return [`Great work! ${left} more ${left === 1 ? 'station' : 'stations'} to go. You can do it!`]
  }
  return [`You did all 4 stations, ${name || 'doctor'}! Your doctor coat is waiting in Dress Up.`]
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

// ---------- 2. Wash Your Hands ----------

export interface WashStep {
  id: string
  text: string
  /** The buddy says this when another step was tapped before this one. */
  hint: string
}

/** In the right order. */
export const WASH_STEPS: readonly WashStep[] = [
  { id: 'wet', text: 'Wet your hands with clean water.', hint: 'First, get your hands wet.' },
  { id: 'soap', text: 'Put soap on your hands.', hint: 'Wet hands are ready for soap.' },
  { id: 'rub', text: 'Rub your palms together.', hint: 'Make bubbles! Rub your palms first.' },
  { id: 'scrub', text: 'Scrub the backs, between your fingers and under your nails.', hint: 'Now the hard-to-reach places.' },
  { id: 'rinse', text: 'Rinse your hands with clean water.', hint: 'Wash the soap away next.' },
  { id: 'dry', text: 'Dry your hands with a clean towel.', hint: 'Last, make your hands dry.' },
]

export interface Choice {
  /** What happened, or the question. */
  question: string
  /** The right answer first (the screen shuffles them). */
  answers: readonly [right: string, ...wrong: string[]]
  hint: string
}

/** Wash Your Hands' last question. */
export const WASH_BONUS: Choice = {
  question: 'How long should you scrub with soap?',
  answers: ['20 seconds', '3 seconds', '5 minutes'],
  hint: 'Sing Happy Birthday two times while you scrub.',
}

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
