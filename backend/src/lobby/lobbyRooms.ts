// The live classroom Lobbies, kept in the server's memory (no database). One
// Lobby per SECTION (Master Brief 4.14): a Student only ever sees the classmates
// in their own section. A server restart (Render does that) empties them, and
// every Lobby page joins again by itself.
//
// Pure rules only (no Socket.IO here), so they can be tested without a server.
import { randomBytes } from "node:crypto";

/** The classroom floor, in floor units (frontend/src/screens/Lobby/game/room.ts: RW x RD). */
export const ROOM_W = 24;
export const ROOM_D = 15;
/** The chairs a kid can sit on (frontend room.ts SEATS: 6 desk groups x 2 chairs). */
export const SEAT_COUNT = 12;
/** The 5 emote buttons (frontend/src/screens/Lobby/game/emotes.ts). Kids can't type: only these. */
export const EMOTE_COUNT = 19;
/** At most this many position updates a second per Student (the page sends about 6). */
export const MAX_MOVES_PER_SECOND = 15;
/** At least this long between two emotes from the same Student. */
export const EMOTE_GAP_MS = 800;
/** The Teacher's messages (Ollie's speech bubble and the pinned note): at most this many characters. */
export const MESSAGE_MAX = 80;
/** At least this long between two speech bubbles from the Teacher (so the screen never fills up). */
export const SAY_GAP_MS = 5000;
/** At least this long between two pin / remove changes from the Teacher. */
export const PIN_GAP_MS = 2000;
/** At most this many sipa ball kicks or bumps a second per Student (the page sends at most about 8). */
export const MAX_KICKS_PER_SECOND = 10;
/** The sipa ball's top speed on the floor (frontend game/ball.ts MAX_SPEED), floor units a second. */
export const BALL_MAX_SPEED = 9;
/** At least this long between two flips of the Teacher's Sipa ball switch. */
export const BALL_SWITCH_GAP_MS = 1000;

/**
 * One Student in a Lobby, as their classmates see them. No School ID and no
 * database id: `pid` is a random id made when they come in.
 */
export interface LobbyPlayer {
  pid: string;
  avatar: string;
  buddy: string;
  buddyName: string;
  /** The character's name, only when the Student shows it in the Lobby; "" = hidden. */
  name: string;
  look: unknown;
  level: number;
  /** Island building badges and My Room stickers they earned (shown on their Buddy card). */
  badges: string[];
  stickers: string[];
  x: number;
  y: number;
  /** The chair they sit on (0..11, frontend SEATS order), or null. */
  seat: number | null;
}

/** Where a Student says they are. */
export interface Spot {
  x: number;
  y: number;
  seat: number | null;
}

interface Member {
  studentId: string;
  connectionId: string;
  player: LobbyPlayer;
  moveWindowStart: number;
  movesInWindow: number;
  lastEmoteAt: number;
  kickWindowStart: number;
  kicksInWindow: number;
}

/**
 * The sipa ball, as one Student's page kicked or bumped it: where it is (floor
 * units; z = px above the floor) and how fast it goes. Every page rolls it on
 * from here with the same rules (frontend game/ball.ts), so the server only
 * checks it and passes it on: it never moves the ball itself.
 */
export interface LobbyBall {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

/** A sipa ball from the page, or null when it isn't one (any other shape, outside the room, too fast). */
export function readBall(value: unknown): LobbyBall | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  const n: number[] = [];
  for (const key of ["x", "y", "z", "vx", "vy", "vz"]) {
    const x = v[key];
    if (typeof x !== "number" || !Number.isFinite(x)) return null;
    n.push(Math.round(x * 1000) / 1000);
  }
  const [x, y, z, vx, vy, vz] = n;
  if (x <= 0 || y <= 0 || x >= ROOM_W || y >= ROOM_D) return null;
  if (z < 0 || z > 200 || Math.abs(vz) > 600) return null;
  if (Math.hypot(vx, vy) > BALL_MAX_SPEED + 0.01) return null;
  return { x, y, z, vx, vy, vz };
}

/** The last kick in a section, and when it came (the ball has rolled on since). */
interface BallKick {
  ball: LobbyBall;
  at: number;
}

const newPid = () => randomBytes(6).toString("base64url");

/** A spot from the page, or null when it isn't one (any other shape, outside the room, a wrong seat). */
export function readSpot(value: unknown): Spot | null {
  if (typeof value !== "object" || value === null) return null;
  const { x, y, seat } = value as { x?: unknown; y?: unknown; seat?: unknown };
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  if (x <= 0 || y <= 0 || x >= ROOM_W || y >= ROOM_D) return null;
  const seatOk = seat === null || seat === undefined || (Number.isInteger(seat) && (seat as number) >= 0 && (seat as number) < SEAT_COUNT);
  if (!seatOk) return null;
  // Two decimals are plenty, and keep the messages small.
  return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, seat: (seat as number | null | undefined) ?? null };
}

/** An emote button number (0..4) from the page, or null. */
export function readEmote(value: unknown): number | null {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) < EMOTE_COUNT ? (value as number) : null;
}

/**
 * A message the Teacher typed (a speech bubble or the pinned note), or null when it
 * isn't one. Line breaks, tabs and other control characters become spaces, runs of
 * spaces become one, and it must be 1 to MESSAGE_MAX characters after trimming.
 */
export function readMessage(value: unknown): string | null {
  if (typeof value !== "string" || value.length > MESSAGE_MAX * 4) return null;
  // eslint-disable-next-line no-control-regex
  const text = value.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim();
  const length = Array.from(text).length;
  return length >= 1 && length <= MESSAGE_MAX ? text : null;
}

/** The pinned note, as the section's Students see it. */
export interface LobbyNote {
  name: string;
  text: string;
}

/**
 * The Teacher's Ollie, as the section's Students see him: the Teacher's name (on
 * his name tag), where he is, and whether he sits on the Teacher's Desk.
 */
export interface LobbyTeacher {
  name: string;
  x: number;
  y: number;
  desk: boolean;
}

/** Where the Teacher says Ollie is. */
export interface TeacherSpot {
  x: number;
  y: number;
  desk: boolean;
}

/** The front of the Teacher's Desk (frontend room.ts DESK_SEAT ax, ay): Ollie starts sitting on it. */
export const DESK_SPOT: TeacherSpot = { x: 2.75, y: 3.45, desk: true };

/** The Teacher's spot from the page, or null when it isn't one. */
export function readTeacherSpot(value: unknown): TeacherSpot | null {
  if (typeof value !== "object" || value === null) return null;
  const { desk } = value as { desk?: unknown };
  if (typeof desk !== "boolean") return null;
  const spot = readSpot({ ...(value as object), seat: null });
  return spot && { x: spot.x, y: spot.y, desk };
}

interface TeacherVisit {
  connectionId: string;
  teacher: LobbyTeacher;
  moveWindowStart: number;
  movesInWindow: number;
  lastSayAt: number;
  lastPinAt: number;
}

/** Why the Teacher's message was not sent. */
export type TeacherMessageRefusal = "NOT_HERE" | "TOO_SOON";

/** Where a Student is until their page sends its first spot (frontend room.ts START). */
export const START_SPOT: Spot = { x: 13.6, y: 6.6, seat: null };

export class LobbyRooms {
  /** sectionId -> studentId -> member */
  private rooms = new Map<string, Map<string, Member>>();
  /** sectionId -> the Teacher's visit (one per section: the newest tab wins) */
  private teachers = new Map<string, TeacherVisit>();
  /** sectionId -> the sipa ball's last kick (none = waiting in the play circle: a fresh room) */
  private balls = new Map<string, BallKick>();
  /** sectionId -> the Teacher's Sipa ball switch is off (from the database; set on every connect) */
  private ballOff = new Map<string, boolean>();
  /** sectionId -> when the Teacher last flipped the switch */
  private lastSwitchAt = new Map<string, number>();

  /**
   * A Student comes into their section's Lobby. If the same Student is already
   * there (a second tab), the old connection is replaced: its id comes back in
   * `replaced`, and the classmates see them leave and come in again.
   */
  join(
    sectionId: string,
    studentId: string,
    connectionId: string,
    look: Omit<LobbyPlayer, "pid" | "x" | "y" | "seat">,
  ): { player: LobbyPlayer; others: LobbyPlayer[]; replaced: { connectionId: string; pid: string } | null } {
    let room = this.rooms.get(sectionId);
    if (!room) {
      room = new Map();
      this.rooms.set(sectionId, room);
    }
    const old = room.get(studentId);
    const replaced = old ? { connectionId: old.connectionId, pid: old.player.pid } : null;
    room.delete(studentId);
    const player: LobbyPlayer = { pid: newPid(), ...look, ...START_SPOT };
    room.set(studentId, { studentId, connectionId, player, moveWindowStart: 0, movesInWindow: 0, lastEmoteAt: 0, kickWindowStart: 0, kicksInWindow: 0 });
    const others = [...room.values()].filter((m) => m.studentId !== studentId).map((m) => m.player);
    return { player, others, replaced };
  }

  /**
   * The Student's shown name changed (they typed a new one, turned "Show my name" on
   * or off, or the Teacher reset it). Answers where to tell the classmates, or null
   * when the Student isn't in a Lobby now.
   */
  rename(studentId: string, name: string): { sectionId: string; pid: string } | null {
    for (const [sectionId, room] of this.rooms) {
      const member = room.get(studentId);
      if (!member) continue;
      member.player.name = name;
      return { sectionId, pid: member.player.pid };
    }
    return null;
  }

  /** The connection closed. Answers the pid that left, or null if this connection was already replaced. */
  leave(sectionId: string, studentId: string, connectionId: string): string | null {
    const room = this.rooms.get(sectionId);
    const member = room?.get(studentId);
    if (!room || !member || member.connectionId !== connectionId) return null;
    room.delete(studentId);
    if (room.size === 0) {
      this.rooms.delete(sectionId);
      // Nobody left to play: the ball goes back to the middle of the play circle.
      this.balls.delete(sectionId);
    }
    return member.player.pid;
  }

  /** Saves a move. null = ignore it (not in the room, or too many moves this second). */
  move(sectionId: string, studentId: string, connectionId: string, spot: Spot, now = Date.now()): LobbyPlayer | null {
    const member = this.memberOf(sectionId, studentId, connectionId);
    if (!member) return null;
    if (now - member.moveWindowStart >= 1000) {
      member.moveWindowStart = now;
      member.movesInWindow = 0;
    }
    if (++member.movesInWindow > MAX_MOVES_PER_SECOND) return null;
    Object.assign(member.player, spot);
    return member.player;
  }

  /** An emote. Answers the pid to show it on, or null (not in the room, or too soon after the last one). */
  emote(sectionId: string, studentId: string, connectionId: string, now = Date.now()): string | null {
    const member = this.memberOf(sectionId, studentId, connectionId);
    if (!member || now - member.lastEmoteAt < EMOTE_GAP_MS) return null;
    member.lastEmoteAt = now;
    return member.player.pid;
  }

  /**
   * A Student kicked or bumped the sipa ball. Answers the kick to pass on (with the
   * kicker's pid), or null = ignore it (not in the room, the Teacher's switch is off,
   * or too many kicks this second).
   */
  kick(sectionId: string, studentId: string, connectionId: string, ball: LobbyBall, now = Date.now()): { pid: string; ball: LobbyBall } | null {
    const member = this.memberOf(sectionId, studentId, connectionId);
    if (!member || this.ballOff.get(sectionId)) return null;
    if (now - member.kickWindowStart >= 1000) {
      member.kickWindowStart = now;
      member.kicksInWindow = 0;
    }
    if (++member.kicksInWindow > MAX_KICKS_PER_SECOND) return null;
    this.balls.set(sectionId, { ball, at: now });
    return { pid: member.player.pid, ball };
  }

  /** The sipa ball's last kick and how long ago (ms), for someone coming in; null = waiting in the middle of the play circle. */
  ballOf(sectionId: string, now = Date.now()): { ball: LobbyBall; ageMs: number } | null {
    const kick = this.balls.get(sectionId);
    return kick ? { ball: kick.ball, ageMs: Math.max(0, now - kick.at) } : null;
  }

  /** The switch as saved in the database (every connect brings it, so a restart keeps it right). */
  knowBallOn(sectionId: string, on: boolean) {
    this.ballOff.set(sectionId, !on);
    if (!on) this.balls.delete(sectionId);
  }

  /** Is the sipa ball out (the Teacher's switch is on)? */
  ballOn(sectionId: string): boolean {
    return !this.ballOff.get(sectionId);
  }

  /**
   * The Teacher flips the Sipa ball switch. null = fine (save it, then call
   * knowBallOn); otherwise why not: not the shown tab, or too soon after the last flip.
   */
  teacherBallSwitch(sectionId: string, connectionId: string, now = Date.now()): TeacherMessageRefusal | null {
    const visit = this.teachers.get(sectionId);
    if (!visit || visit.connectionId !== connectionId) return "NOT_HERE";
    if (now - (this.lastSwitchAt.get(sectionId) ?? 0) < BALL_SWITCH_GAP_MS) return "TOO_SOON";
    this.lastSwitchAt.set(sectionId, now);
    return null;
  }

  /** Everyone in a section's Lobby now (for the Teacher's view-only visit). */
  players(sectionId: string): LobbyPlayer[] {
    return [...(this.rooms.get(sectionId)?.values() ?? [])].map((m) => m.player);
  }

  /**
   * The Teacher comes into their section's Lobby: the Students see Ollie leave
   * his place behind the desk and sit on it. A second tab takes over (the newest wins).
   */
  teacherJoin(sectionId: string, connectionId: string, name: string): LobbyTeacher {
    const teacher: LobbyTeacher = { name, ...DESK_SPOT };
    this.teachers.set(sectionId, { connectionId, teacher, moveWindowStart: 0, movesInWindow: 0, lastSayAt: 0, lastPinAt: 0 });
    return teacher;
  }

  /** Saves the Teacher's move. null = ignore it (not the shown tab, or too many moves this second). */
  teacherMove(sectionId: string, connectionId: string, spot: TeacherSpot, now = Date.now()): LobbyTeacher | null {
    const visit = this.teachers.get(sectionId);
    if (!visit || visit.connectionId !== connectionId) return null;
    if (now - visit.moveWindowStart >= 1000) {
      visit.moveWindowStart = now;
      visit.movesInWindow = 0;
    }
    if (++visit.movesInWindow > MAX_MOVES_PER_SECOND) return null;
    Object.assign(visit.teacher, spot);
    return visit.teacher;
  }

  /**
   * The Teacher wants Ollie to say something (a speech bubble for everyone in the
   * section). null = fine; otherwise why not: not the shown tab, or too soon after the last one.
   */
  teacherSay(sectionId: string, connectionId: string, now = Date.now()): TeacherMessageRefusal | null {
    const visit = this.teachers.get(sectionId);
    if (!visit || visit.connectionId !== connectionId) return "NOT_HERE";
    if (now - visit.lastSayAt < SAY_GAP_MS) return "TOO_SOON";
    visit.lastSayAt = now;
    return null;
  }

  /** The Teacher wants to pin or remove the note. null = fine; otherwise why not (as teacherSay). */
  teacherPin(sectionId: string, connectionId: string, now = Date.now()): TeacherMessageRefusal | null {
    const visit = this.teachers.get(sectionId);
    if (!visit || visit.connectionId !== connectionId) return "NOT_HERE";
    if (now - visit.lastPinAt < PIN_GAP_MS) return "TOO_SOON";
    visit.lastPinAt = now;
    return null;
  }

  /** The Teacher's connection closed. true = Ollie goes back behind the desk (it was the shown tab). */
  teacherLeave(sectionId: string, connectionId: string): boolean {
    const visit = this.teachers.get(sectionId);
    if (!visit || visit.connectionId !== connectionId) return false;
    this.teachers.delete(sectionId);
    return true;
  }

  /** The Teacher in a section's Lobby now, or null. */
  teacherOf(sectionId: string): LobbyTeacher | null {
    return this.teachers.get(sectionId)?.teacher ?? null;
  }

  private memberOf(sectionId: string, studentId: string, connectionId: string): Member | null {
    const member = this.rooms.get(sectionId)?.get(studentId);
    return member && member.connectionId === connectionId ? member : null;
  }
}
