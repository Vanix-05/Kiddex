import { describe, expect, it } from 'vitest'
import { EMOJI_EMOTES, EMOTE_KEYS, EMOTES, WORD_EMOTES } from '../game/emotes'
import { SEATS } from '../game/room'
import { ballOf, ballSwitchProblem, classmateOf, cleanMessage, MESSAGE_MAX, messageLength, messageOk, noteOf, sendProblem, spotOf, teacherOf, type LivePlayer } from './liveLobby'

const player = (extra: Partial<LivePlayer> = {}): LivePlayer => ({
  pid: 'p1',
  avatar: 'girl',
  buddy: 'kitty',
  buddyName: 'Bubbles',
  name: 'Ana',
  look: { hair: 'black', shirt: 'blue' },
  level: 3,
  x: 5,
  y: 6,
  seat: null,
  ...extra,
})

describe('live Lobby', () => {
  it('turns a player into a classmate with their shown name; the buddy keeps its kind name', () => {
    expect(classmateOf(player())).toEqual({
      id: 'p1',
      name: 'Ana',
      avatar: 'girl',
      look: { hair: 'black', shirt: 'blue' },
      buddy: 'kitty',
      buddyName: 'Kitty',
      level: 3,
      badges: [],
      stickers: [],
    })
  })

  it('keeps earned badges and stickers; drops anything that is not a short id', () => {
    const mate = classmateOf(player({ badges: ['health', 5, 'space'], stickers: ['first-game', { x: 1 }] }))
    expect(mate?.badges).toEqual(['health', 'space'])
    expect(mate?.stickers).toEqual(['first-game'])
    expect(classmateOf(player({ badges: 'health' }))?.badges).toEqual([])
  })

  it('keeps a hidden name hidden (also from an older server with no name)', () => {
    expect(classmateOf(player({ name: '' }))?.name).toBe('')
    expect(classmateOf(player({ name: undefined }))?.name).toBe('')
    expect(classmateOf(player({ name: 'A very very long name that goes on' }))?.name).toHaveLength(20)
  })

  it('drops unknown kids, buddies and look items', () => {
    expect(classmateOf(player({ avatar: 'robot' }))).toBeNull()
    expect(classmateOf(player({ buddy: 'dragon' }))).toBeNull()
    expect(classmateOf(player({ look: { hair: 'rainbow', shirt: 'blue' } }))?.look).toEqual({ shirt: 'blue' })
  })

  it('treats an unknown chair as standing', () => {
    expect(spotOf({ x: 1, y: 2, seat: 3 })).toEqual({ x: 1, y: 2, seat: 3 })
    expect(spotOf({ x: 1, y: 2, seat: SEATS.length })).toEqual({ x: 1, y: 2, seat: null })
  })

  // backend/src/lobby/lobbyRooms.ts keeps copies of these numbers: change both together.
  it('matches the backend copies (SEAT_COUNT 12, EMOTE_COUNT 19)', () => {
    expect(SEATS.length).toBe(12)
    expect(EMOTES.length).toBe(19)
  })

  it('has 11 emoji buttons (keys 1-0 for the first 10), 7 words, and the Wave that classmates still see', () => {
    expect(EMOJI_EMOTES).toHaveLength(11)
    expect(WORD_EMOTES).toHaveLength(7)
    expect(EMOTE_KEYS).toHaveLength(10)
    expect(EMOTES.findIndex((e) => e.text === '👋')).toBeGreaterThanOrEqual(0)
    expect(new Set(EMOTES.map((e) => e.text)).size).toBe(EMOTES.length)
  })
})

describe('teacherOf (the Teacher as Ollie)', () => {
  it('reads the Teacher the server sends', () => {
    expect(teacherOf({ name: ' Ms. Cruz ', x: 3, y: 4.5, desk: false })).toEqual({ name: 'Ms. Cruz', x: 3, y: 4.5, desk: false })
  })
  it('refuses anything else', () => {
    expect(teacherOf(null)).toBeNull()
    expect(teacherOf({ name: 'Ms. Cruz', x: 3, y: 4 })).toBeNull()
    expect(teacherOf({ name: 'Ms. Cruz', x: '3', y: 4, desk: true })).toBeNull()
    expect(teacherOf({ name: 'Ms. Cruz', x: NaN, y: 4, desk: true })).toBeNull()
  })

  // The Teacher's messages: the same rules as backend readMessage (lobbyRooms.ts MESSAGE_MAX 80).
  it('cleans a Teacher message like the server does', () => {
    expect(MESSAGE_MAX).toBe(80)
    expect(cleanMessage('  Good   job,\n\tclass!  ')).toBe('Good job, class!')
    expect(cleanMessage('hi\u0000there\u2028now')).toBe('hi there now')
    expect(messageLength('🎉🎉')).toBe(2)
    expect(messageOk('')).toBe(false)
    expect(messageOk('   ')).toBe(false)
    expect(messageOk('a'.repeat(80))).toBe(true)
    expect(messageOk('a'.repeat(81))).toBe(false)
  })

  it('reads a pinned note or speech bubble from the server', () => {
    expect(noteOf({ name: 'Ms. Cruz', text: 'Finish Fractions Review by Friday!' })).toEqual({ name: 'Ms. Cruz', text: 'Finish Fractions Review by Friday!' })
    expect(noteOf(null)).toBeNull()
    expect(noteOf({ name: 'Ms. Cruz', text: '' })).toBeNull()
    expect(noteOf({ name: 'Ms. Cruz', text: 'a'.repeat(81) })).toBeNull()
    expect(noteOf({ name: 5, text: 'hi' })).toBeNull()
    expect(noteOf({ name: '  ', text: 'hi' })?.name).toBe('Teacher')
  })

  it('explains why a message was not sent', () => {
    expect(sendProblem('TOO_SOON')).toMatch(/few seconds/)
    expect(sendProblem('OFFLINE')).toMatch(/not connected/)
  })
})

describe('the sipa ball from the server', () => {
  const ok = { x: 12, y: 7, z: 0, vx: 3, vy: -2, vz: 0 }
  it('reads a kick and how long ago it was', () => {
    expect(ballOf({ pid: 'a', ball: ok, ageMs: 250 })).toEqual({ ball: ok, ageMs: 250 })
    expect(ballOf({ pid: null, ball: ok })?.ageMs).toBe(0)
  })
  it('drops anything strange: outside the room, too fast, not numbers', () => {
    expect(ballOf(null)).toBeNull()
    expect(ballOf({ ball: { ...ok, x: -1 } })).toBeNull()
    expect(ballOf({ ball: { ...ok, vx: 50 } })).toBeNull()
    expect(ballOf({ ball: { ...ok, z: 'up' } })).toBeNull()
    expect(ballOf({ ball: { ...ok, vz: Number.NaN } })).toBeNull()
  })
  it('tells the Teacher why the switch did not flip', () => {
    expect(ballSwitchProblem('TOO_SOON')).toMatch(/second/)
    expect(ballSwitchProblem('OFFLINE')).toMatch(/connected/)
  })
})
