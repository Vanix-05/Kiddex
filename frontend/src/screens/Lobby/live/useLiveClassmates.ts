import { useCallback, useEffect, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { getToken } from '../../../session/authToken'
import { studentQueryClient } from '../../../games/studentQueryClient'
import { studentApi } from '../../../session/studentApi'
import { API_URL } from '../../../teacher/api/client'
import type { BallKick, CastMember, LobbyGame, FloorSpot, OllieSpot } from '../game/LobbyGame'
import type { Classmate } from '../lobbyData'
import { BOARD_KEY } from '../board/starBoard'
import { followerPicture, kidPicture } from '../useLobbyCast'
import { ballOf, classmateOf, cleanMessage, shownName, FINAL_REFUSALS, noteOf, spotOf, teacherOf, type LiveNote, type LivePlayer, type LiveStatus, type LiveTeacher, type LiveWho, type SendResult } from './liveLobby'
import { isAdminMode } from '../../../admin/adminMode'

/** A classmate in the room, with the pictures that walk around (the Buddy card shows them too). */
export interface LiveClassmate extends Classmate {
  kidUrl: string
  buddyUrl: string
}

interface Known {
  mate: Classmate
  spot: FloorSpot
  /** Drawn and in the room. */
  member: CastMember | null
}

/**
 * Real classmates in the Lobby: the Students of the same section who have the
 * Lobby open right now (Socket.IO). They come in, walk, sit, emote and leave
 * live. The Student's own spot and emotes go to them (sendSpot, sendEmote).
 * The Teacher comes in as Ollie: the Students see him walk (`teacher`), and the
 * Teacher's page sends where Ollie is (sendOllie).
 * The Teacher can also type for the whole section: Ollie's speech bubble (`said`,
 * gone after SAY_MS) and one pinned note (`note`, until the Teacher removes it).
 *
 * `who` null: nobody connects (the dev Lobby). The room opens without waiting
 * for this: Render's free server can take about a minute to wake up, and the
 * classmates simply pop in once it answers.
 */
export function useLiveClassmates(who: LiveWho | null, game: LobbyGame | null) {
  const [classmates, setClassmates] = useState<LiveClassmate[]>([])
  /** Everyone here, also those whose pictures are still being drawn (the Teacher's count). */
  const [here, setHere] = useState(0)
  const [status, setStatus] = useState<LiveStatus>(who ? 'connecting' : 'offline')
  /** The Students' view: the Teacher, while they are here (their name, and whether Ollie is on the desk). */
  const [teacher, setTeacher] = useState<{ name: string; desk: boolean } | null>(null)
  const teacherRef = useRef<LiveTeacher | null>(null)
  /** The Teacher's pinned note for the section (everyone sees it), or null. */
  const [note, setNote] = useState<LiveNote | null>(null)
  /** Ollie's newest speech bubble; `id` changes with every new one. */
  const [said, setSaid] = useState<(LiveNote & { id: number }) | null>(null)
  /** The Teacher's Sipa ball switch for the section (null = not heard yet). */
  const [ballOn, setBallOn] = useState<boolean | null>(null)
  /** The last kick heard, and when (so a rebuilt room puts the ball where it is now). */
  const lastBall = useRef<{ ball: BallKick; ageMs: number; at: number } | null>(null)
  const socketRef = useRef<Socket | null>(null)
  const known = useRef(new Map<string, Known>())
  const gameRef = useRef(game)
  const role = who?.role ?? null
  const sectionId = who?.role === 'teacher' ? who.sectionId : null

  /** The React list: everyone drawn and in the room. */
  const publish = useCallback(() => {
    const list: LiveClassmate[] = []
    for (const k of known.current.values()) {
      if (k.member) list.push({ ...k.mate, kidUrl: k.member.kid.url, buddyUrl: k.member.buddy.url })
    }
    setClassmates(list)
  }, [])

  // A new game (the room was rebuilt): put everyone in it again.
  useEffect(() => {
    gameRef.current = game
    if (!game) return
    for (const k of known.current.values()) if (k.member) game.addClassmate(k.member, k.spot)
    if (teacherRef.current) game.teacherHere(teacherRef.current)
    const kick = lastBall.current
    if (kick) game.ballFrom(kick.ball, kick.ageMs + (performance.now() - kick.at))
    // The classmates should see where the Student starts.
    game.resendSpot()
  }, [game])

  useEffect(() => {
    if (!role) return
    const people = known.current
    let alive = true
    // Pictures are drawn one at a time, so the room stays smooth when many come in at once.
    let drawing: Promise<void> = Promise.resolve()

    const add = (player: LivePlayer) => {
      const mate = classmateOf(player)
      if (!mate || people.has(mate.id)) return
      const entry: Known = { mate, spot: spotOf(player), member: null }
      people.set(mate.id, entry)
      setHere(people.size)
      drawing = drawing.then(async () => {
        if (!alive || people.get(mate.id) !== entry) return
        try {
          const [kid, buddy] = [await kidPicture(mate.avatar, mate.look), await followerPicture(mate.buddy, mate.look)]
          if (!alive || people.get(mate.id) !== entry) return
          entry.member = { id: mate.id, name: mate.name, buddyName: mate.buddyName, kid, buddy }
          gameRef.current?.addClassmate(entry.member, entry.spot)
          publish()
        } catch {
          // Their picture couldn't be drawn here: they just don't show.
        }
      })
    }
    const remove = (pid: string) => {
      if (!people.delete(pid)) return
      setHere(people.size)
      gameRef.current?.removeClassmate(pid)
      publish()
    }
    const teacherGone = () => {
      if (!teacherRef.current) return
      teacherRef.current = null
      gameRef.current?.teacherLeft()
      setTeacher(null)
      setSaid(null)
    }
    const removeAll = () => {
      for (const pid of [...people.keys()]) remove(pid)
      teacherGone()
    }

    const socket = io(API_URL || undefined, {
      auth: (send) => send(role === 'teacher' ? { token: getToken(), sectionId } : { token: getToken() }),
      reconnectionDelayMax: 10_000,
    })
    socketRef.current = socket

    socket.on('connect', () => {
      setStatus('live')
      gameRef.current?.resendSpot()
    })
    socket.on('connect_error', (err) => {
      if (FINAL_REFUSALS.includes(err.message)) {
        socket.disconnect()
        setStatus('offline')
      }
    })
    socket.on('disconnect', () => {
      // Who is still here is unknown until it connects again ("everyone" comes then).
      removeAll()
      if (alive && socket.active) setStatus('connecting')
    })
    socket.on('everyone', (players: LivePlayer[]) => {
      if (!Array.isArray(players)) return
      const here = new Set(players.map((p) => p?.pid))
      for (const pid of [...people.keys()]) if (!here.has(pid)) remove(pid)
      for (const p of players) add(p)
    })
    socket.on('join', (player: LivePlayer) => add(player))
    // The Teacher came in, or Ollie moved (Students only: the Teacher never gets these).
    socket.on('teacher', (raw: unknown) => {
      const t = teacherOf(raw)
      if (!t || role !== 'student') return
      teacherRef.current = t
      gameRef.current?.teacherHere(t)
      setTeacher((old) => (old && old.name === t.name && old.desk === t.desk ? old : { name: t.name, desk: t.desk }))
    })
    socket.on('teacherLeave', teacherGone)
    // The pinned note: sent right after connecting (null = none) and whenever it changes.
    socket.on('pin', (raw: unknown) => setNote(noteOf(raw)))
    // A classmate saved a round, or the Teacher showed or put away the Star Students board:
    // an open board asks for the new ranks (nothing is sent with it).
    if (role === 'student') socket.on('board', () => void studentQueryClient.invalidateQueries({ queryKey: BOARD_KEY }))
    // Ollie's speech bubble (Students only: the Teacher shows their own after the server says ok).
    socket.on('say', (raw: unknown) => {
      const words = noteOf(raw)
      if (words && role === 'student') setSaid({ ...words, id: Date.now() })
    })
    // The sipa ball: the Teacher's switch (right after connecting, and when it flips), and kicks.
    socket.on('ballOn', (on: unknown) => {
      if (typeof on !== 'boolean') return
      if (!on) lastBall.current = null
      setBallOn(on)
    })
    socket.on('ball', (raw: unknown) => {
      const kick = ballOf(raw)
      if (!kick) return
      lastBall.current = { ...kick, at: performance.now() }
      gameRef.current?.ballFrom(kick.ball, kick.ageMs)
    })
    socket.on('leave', (pid: string) => remove(pid))
    socket.on('move', (m: { pid: string; x: number; y: number; seat: number | null }) => {
      const entry = people.get(m?.pid)
      if (!entry || typeof m.x !== 'number' || typeof m.y !== 'number') return
      entry.spot = spotOf(m)
      if (entry.member) gameRef.current?.moveClassmate(m.pid, entry.spot)
    })
    // A classmate showed, hid or changed their name (or the Teacher reset it): '' = hidden.
    socket.on('name', (n: { pid: string; name: unknown }) => {
      const entry = people.get(n?.pid)
      if (!entry) return
      const name = shownName(n.name)
      entry.mate = { ...entry.mate, name }
      // The game keeps this same member object, so "Wave to ..." changes too.
      if (entry.member) entry.member.name = name
      publish()
    })
    socket.on('emote', (e: { pid: string; emote: number }) => {
      if (people.get(e?.pid)?.member) gameRef.current?.classmateEmote(e.pid, e.emote)
    })
    socket.on('replaced', () => {
      removeAll()
      setStatus('elsewhere')
      // "replaced" is also sent when the Teacher removes this Student. One quick check:
      // if the login has ended, the 401 sends them to the login screen (api() does that);
      // if it's really another tab, nothing changes.
      if (role === 'student') studentApi.me().catch(() => undefined)
    })

    return () => {
      alive = false
      socket.removeAllListeners()
      socket.disconnect()
      socketRef.current = null
      removeAll()
    }
  }, [role, sectionId, publish])

  const sendSpot = useCallback((spot: FloorSpot) => {
    const socket = socketRef.current
    if (socket?.connected) socket.emit('move', spot)
  }, [])
  const sendEmote = useCallback((emote: number) => {
    socketRef.current?.emit('emote', emote)
  }, [])
  const sendOllie = useCallback((spot: OllieSpot) => {
    const socket = socketRef.current
    // Admin mode: watch only, Ollie stays with the real Teacher (the server ignores it too).
    if (socket?.connected && !isAdminMode()) socket.emit('ollie', spot)
  }, [])

  /** The Student kicked or bumped the sipa ball: the classmates roll it on from here. */
  const sendBall = useCallback(
    (ball: BallKick) => {
      const socket = socketRef.current
      if (socket?.connected && role === 'student') socket.emit('ball', ball)
    },
    [role],
  )
  /** The Teacher's Sipa ball switch. The server saves it and tells the Students. */
  const switchBall = useCallback(async (on: boolean): Promise<SendResult> => {
    const socket = socketRef.current
    if (!socket?.connected) return { ok: false, reason: 'OFFLINE' }
    try {
      const answer = (await socket.timeout(8000).emitWithAck('ballOn', on)) as { ok?: unknown; reason?: unknown }
      if (answer?.ok === true) {
        setBallOn(on)
        return { ok: true }
      }
      const reason = answer?.reason
      return { ok: false, reason: reason === 'NOT_HERE' || reason === 'TOO_SOON' || reason === 'DB_UNAVAILABLE' ? reason : 'OFFLINE' }
    } catch {
      return { ok: false, reason: 'OFFLINE' }
    }
  }, [])

  /** The Teacher's messages. The server answers ok, or why not (or no answer: OFFLINE). */
  const ask = useCallback(async (event: 'say' | 'pin' | 'unpin', text?: string): Promise<SendResult & { note?: LiveNote | null }> => {
    const socket = socketRef.current
    if (!socket?.connected) return { ok: false, reason: 'OFFLINE' }
    try {
      const args = text === undefined ? [] : [cleanMessage(text)]
      const answer = (await socket.timeout(8000).emitWithAck(event, ...args)) as { ok?: unknown; reason?: unknown; note?: unknown }
      if (answer?.ok === true) return { ok: true, note: noteOf(answer.note) }
      const reason = answer?.reason
      return { ok: false, reason: reason === 'BAD_TEXT' || reason === 'NOT_HERE' || reason === 'TOO_SOON' || reason === 'DB_UNAVAILABLE' ? reason : 'OFFLINE' }
    } catch {
      return { ok: false, reason: 'OFFLINE' }
    }
  }, [])
  /** The Teacher: Ollie says it to everyone in the section (and on the Teacher's own screen). */
  const say = useCallback(
    async (name: string, text: string): Promise<SendResult> => {
      const result = await ask('say', text)
      if (result.ok) setSaid({ name, text: cleanMessage(text), id: Date.now() })
      return result
    },
    [ask],
  )
  /** The Teacher: pins a note (replacing the old one), or removes it (null). */
  const pin = useCallback(
    async (text: string | null): Promise<SendResult> => {
      const result = text === null ? await ask('unpin') : await ask('pin', text)
      if (result.ok) setNote(result.note ?? null)
      return result
    },
    [ask],
  )
  /** Ollie's bubble ran out. */
  const sayDone = useCallback((id: number) => setSaid((now) => (now?.id === id ? null : now)), [])

  return { classmates, here, status, teacher, note, said, ballOn, sendSpot, sendEmote, sendOllie, sendBall, switchBall, say, pin, sayDone }
}
