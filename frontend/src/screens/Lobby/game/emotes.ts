/**
 * The emotes, in order (their number is what the live Lobby sends; the backend's
 * EMOTE_COUNT in src/lobby/lobbyRooms.ts must match the length). First the
 * emojis (keys 1-0 for the first 10, shown as a big round bubble), then the
 * preset words. Preset only: Students can't type to each other.
 */
export interface Emote {
  text: string
  emoji: boolean
  /** Read out for the emoji buttons. */
  label: string
  /** false: not a button (the Buddy card's Wave sends it). */
  inBar?: boolean
}

export const EMOTES: readonly Emote[] = [
  { text: '🙏', emoji: true, label: 'Please' },
  { text: '😭', emoji: true, label: 'Huhu' },
  { text: '💪', emoji: true, label: 'Strong' },
  { text: '🫥', emoji: true, label: 'Invisible' },
  { text: '🤪', emoji: true, label: 'Silly' },
  { text: '😱', emoji: true, label: 'Scared' },
  { text: '🫠', emoji: true, label: 'Melting' },
  { text: '🫶', emoji: true, label: 'Heart hands' },
  // TESTING ONLY (a prank for the group): REMOVE THIS LINE BEFORE TESTING WITH REAL STUDENTS AND THE DEFENSE.
  { text: '🖕', emoji: true, label: 'Middle finger' },
  { text: '🗣️', emoji: true, label: 'Shout' },
  { text: '🥷', emoji: true, label: 'Ninja' },
  { text: 'Hi!', emoji: false, label: 'Hi!' },
  { text: 'Good job!', emoji: false, label: 'Good job!' },
  { text: "Let's play!", emoji: false, label: "Let's play!" },
  { text: 'Thank you!', emoji: false, label: 'Thank you!' },
  { text: 'Follow me!', emoji: false, label: 'Follow me!' },
  { text: 'You can do it!', emoji: false, label: 'You can do it!' },
  { text: 'Bye!', emoji: false, label: 'Bye!' },
  // The Buddy card's Wave (classmates see the 👋 too); not in the emote bar.
  { text: '👋', emoji: true, label: 'Wave', inBar: false },
]

export const EMOJI_EMOTES = EMOTES.filter((e) => e.emoji && e.inBar !== false)
export const WORD_EMOTES = EMOTES.filter((e) => !e.emoji && e.inBar !== false)

/** Keys 1-9 and 0: the first 10 emojis. */
export const EMOTE_KEYS = '1234567890'
