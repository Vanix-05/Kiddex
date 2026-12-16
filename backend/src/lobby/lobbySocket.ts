// Live classmates in the Lobby (Socket.IO). One Socket.IO "room" per SECTION:
// a Student only ever hears about their own section's classmates (Master Brief 4.14).
//
// Who can connect (the login token goes in the handshake, `auth: { token }`):
//   - a Student who finished their setup (has a kid and a buddy): they join their own
//     section's Lobby and their classmates see them walk around;
//   - a Teacher, with `auth: { token, sectionId }` for one of THEIR sections: they see the
//     Students, and the Students see them as Ollie (with the Teacher's name tag) walking
//     around. The Teacher can also type short messages for the whole section: a speech
//     bubble over Ollie (gone after about 8 seconds) or ONE pinned note that stays until
//     the Teacher removes it (saved on the section, so late Students see it too).
//     Students still can't type: they only have the 5 emote buttons.
//
// Page -> server:  "move"  { x, y, seat }   (floor units; seat = chair number or null)
//                  "emote" n                (one of the 19 emotes, 0..18: 11 emojis, 7 words, the Wave; never typed text)
//                  "ollie" { x, y, desk }   (the Teacher only: where Ollie is; desk = sitting on it)
//                  "say" text, ack          (the Teacher only: Ollie's speech bubble, 1..80 characters)
//                  "pin" text, ack          (the Teacher only: pin a note, replacing the old one)
//                  "unpin" ack              (the Teacher only: remove the pinned note)
//                  "ball" { x, y, z, vx, vy, vz }  (a Student kicked or bumped the sipa ball: where it is
//                                           and how fast it goes; every page rolls it on the same way)
//                  "ballOn" on, ack         (the Teacher only: the Sipa ball switch, true = out)
//                  ack answers { ok: true, ... } or { ok: false, reason }
// Server -> page:  "everyone" [players]     (right after connecting: who is here)
//                  "join" player, "leave" pid, "move" { pid, x, y, seat }, "emote" { pid, emote }
//                  "teacher" { name, x, y, desk }  (the Teacher is here, or Ollie moved; also right
//                                           after "everyone" when the Teacher is already here)
//                  "teacherLeave"           (the Teacher left: Ollie goes back behind the desk)
//                  "say" { name, text }     (to the Students: the Teacher's speech bubble)
//                  "pin" { name, text } | null  (the pinned note changed; also right after
//                                           connecting, null = none, for Students and Teachers)
//                  "replaced"               (the same Student opened the Lobby in another tab)
//                  "name" { pid, name }     (a Student's shown name changed; "" = hidden)
//                  "ball" { pid, ball, ageMs }  (a classmate kicked the ball; right after connecting
//                                           too, with pid null and how long ago, when it is out)
//                  "ballOn" on              (the Teacher's switch; also right after connecting)
// A player has no School ID and no database id (see LobbyPlayer).
// Never log a token or a School ID.
import type { Server as HttpServer } from "node:http";
import { Server, type Socket } from "socket.io";
import { readStudentToken, readTeacherToken } from "../auth/tokens";
import { accountTables } from "../auth/accounts";
import { env } from "../config/env";
import { prisma } from "../db/prisma";
import { levelFromXp } from "../games/rewards";
import { setLobbyServer, studentRoomOf } from "./lobbyKick";
import { LobbyRooms, readBall, readEmote, readMessage, readSpot, readTeacherSpot, type LobbyNote } from "./lobbyRooms";

/** The connect answers the page understands (Socket.IO "connect_error" message). */
export type LobbyRefusal = "LOGIN_NEEDED" | "SETUP_NEEDED" | "NO_SECTION" | "DB_UNAVAILABLE";

type Who =
  | { role: "student"; studentId: string; sectionId: string; look: Parameters<LobbyRooms["join"]>[3]; note: LobbyNote | null; ballOn: boolean }
  | { role: "teacher"; sectionId: string; name: string; note: LobbyNote | null; ballOn: boolean; adminId?: string };

/** The answer to the Teacher's "say" / "pin" / "unpin". */
type Ack = (answer: { ok: true; note?: LobbyNote | null; on?: boolean } | { ok: false; reason: "BAD_TEXT" | "NOT_HERE" | "TOO_SOON" | "DB_UNAVAILABLE" | "WATCH_ONLY" }) => void;
const ackOf = (value: unknown): Ack => (typeof value === "function" ? (value as Ack) : () => {});

const noteOf = (text: string | null, name: string): LobbyNote | null => (text ? { name, text } : null);

// Also used by lobbyKick.ts nameInLobby: keep the two the same.
const roomOf = (sectionId: string) => `section:${sectionId}`;

const refuse = (reason: LobbyRefusal) => new Error(reason);

async function whoIs(auth: unknown): Promise<Who> {
  const { token, sectionId } = (typeof auth === "object" && auth !== null ? auth : {}) as { token?: unknown; sectionId?: unknown };
  if (typeof token !== "string" || token.length > 2000) throw refuse("LOGIN_NEEDED");

  const student = readStudentToken(token);
  if (student) {
    // A removed Student is refused like an ended login.
    const row = await prisma.student.findUnique({
      where: { id: student.accountId, removedAt: null },
      select: {
        id: true, tokenVersion: true, sectionId: true, avatar: true, buddy: true, buddyName: true, name: true, nameShown: true, look: true, xp: true, badges: true, stickers: true,
        section: { select: { lobbyNote: true, ballOff: true, teacher: { select: { name: true } } } },
      },
    });
    if (!row || row.tokenVersion !== student.tokenVersion) throw refuse("LOGIN_NEEDED");
    if (!row.avatar || !row.buddy) throw refuse("SETUP_NEEDED");
    return {
      role: "student",
      studentId: row.id,
      sectionId: row.sectionId,
      look: {
        avatar: row.avatar,
        buddy: row.buddy,
        buddyName: row.buddyName ?? "",
        // Classmates get the name only when the Student shows it (off at first).
        name: row.nameShown && row.name ? row.name : "",
        look: row.look ?? {},
        level: levelFromXp(row.xp).level,
        // Earned only (never removed): classmates see them on the Buddy card.
        badges: row.badges,
        stickers: row.stickers,
      },
      note: noteOf(row.section.lobbyNote, row.section.teacher.name),
      ballOn: !row.section.ballOff,
    };
  }

  const teacher = readTeacherToken(token);
  if (teacher) {
    const account = await accountTables.teacher.findForCheck(teacher.accountId);
    if (!account || account.tokenVersion !== teacher.tokenVersion) throw refuse("LOGIN_NEEDED");
    // Admin mode (the Admin inside this Teacher's classes): the admin must still be valid;
    // a turned-off Teacher may be opened. Otherwise the Teacher must be active.
    if (teacher.admin) {
      const admin = await accountTables.admin.findForCheck(teacher.admin.id);
      if (!admin || admin.tokenVersion !== teacher.admin.tokenVersion) throw refuse("LOGIN_NEEDED");
    } else if (!account.active) throw refuse("LOGIN_NEEDED");
    if (typeof sectionId !== "string" || sectionId.length > 100) throw refuse("NO_SECTION");
    const section = await prisma.section.findFirst({
      where: { id: sectionId, teacherId: account.id },
      select: { id: true, lobbyNote: true, ballOff: true, teacher: { select: { name: true } } },
    });
    if (!section) throw refuse("NO_SECTION");
    return {
      role: "teacher",
      sectionId: section.id,
      name: section.teacher.name,
      note: noteOf(section.lobbyNote, section.teacher.name),
      ballOn: !section.ballOff,
      // Admin mode: the Admin only watches (see "watch only" below).
      ...(teacher.admin ? { adminId: teacher.admin.id } : {}),
    };
  }

  throw refuse("LOGIN_NEEDED");
}

/** Adds the live Lobby to the API's web server. Answers the Socket.IO server (tests close it). */
export function attachLobby(httpServer: HttpServer, rooms = new LobbyRooms()): Server {
  const io = new Server(httpServer, {
    // Only the KIDDEX website may connect (the same list as the API's CORS).
    cors: { origin: env.frontendOrigins },
    // The messages are tiny: refuse anything big.
    maxHttpBufferSize: 10_000,
  });
  // So the Remove address can take a Student out right away (lobbyKick.ts).
  setLobbyServer(io, rooms);

  io.use(async (socket, next) => {
    try {
      socket.data.who = await whoIs(socket.handshake.auth);
      next();
    } catch (err) {
      const reason = err instanceof Error && /^[A-Z_]+$/.test(err.message) ? err.message : "DB_UNAVAILABLE";
      if (reason === "DB_UNAVAILABLE") console.warn("[lobby] could not check a login (database?)");
      next(refuse(reason as LobbyRefusal));
    }
  });

  io.on("connection", (socket: Socket) => {
    const who = socket.data.who as Who;
    const room = roomOf(who.sectionId);
    void socket.join(room);
    // The sipa ball: the Teacher's switch (as saved), and where the ball is now if it's out.
    rooms.knowBallOn(who.sectionId, who.ballOn);
    const sendBall = () => {
      socket.emit("ballOn", rooms.ballOn(who.sectionId));
      const ball = rooms.ballOf(who.sectionId);
      if (ball) socket.emit("ball", { pid: null, ...ball });
    };

    // Admin mode (revision step 7): WATCH ONLY. The Admin sees the Students but never
    // becomes Ollie: no join as the Teacher, no moves, no speech bubble, no pinned note.
    // So the Students only ever hear from their real Teacher, and the Teacher keeps Ollie.
    if (who.role === "teacher" && who.adminId) {
      const { sectionId } = who;
      socket.emit("everyone", rooms.players(sectionId));
      socket.emit("pin", who.note);
      const teacherNow = rooms.teacherOf(sectionId);
      if (teacherNow) socket.emit("teacher", teacherNow);
      const watchOnly = (ackValue: unknown) => ackOf(ackValue)({ ok: false, reason: "WATCH_ONLY" });
      socket.on("say", (_value: unknown, ackValue: unknown) => watchOnly(ackValue));
      socket.on("pin", (_value: unknown, ackValue: unknown) => watchOnly(ackValue));
      socket.on("unpin", (ackValue: unknown) => watchOnly(ackValue));
      socket.on("ballOn", (_value: unknown, ackValue: unknown) => watchOnly(ackValue));
      sendBall();
      return;
    }

    // The Teacher: sees the Students, and is Ollie to them.
    if (who.role === "teacher") {
      const { sectionId } = who;
      socket.emit("everyone", rooms.players(sectionId));
      socket.emit("pin", who.note);
      socket.to(room).emit("teacher", rooms.teacherJoin(sectionId, socket.id, who.name));

      socket.on("ollie", (value: unknown) => {
        const spot = readTeacherSpot(value);
        if (!spot) return;
        const teacher = rooms.teacherMove(sectionId, socket.id, spot);
        if (teacher) socket.to(room).emit("teacher", teacher);
      });

      // Ollie's speech bubble: for everyone in the section now, never saved.
      socket.on("say", (value: unknown, ackValue: unknown) => {
        const ack = ackOf(ackValue);
        const text = readMessage(value);
        if (!text) return ack({ ok: false, reason: "BAD_TEXT" });
        const refused = rooms.teacherSay(sectionId, socket.id);
        if (refused) return ack({ ok: false, reason: refused });
        socket.to(room).emit("say", { name: who.name, text });
        ack({ ok: true });
      });

      // The pinned note: saved on the section (a server restart keeps it), one at a time.
      const setNote = async (text: string | null, ack: Ack) => {
        const refused = rooms.teacherPin(sectionId, socket.id);
        if (refused) return ack({ ok: false, reason: refused });
        try {
          await prisma.section.update({ where: { id: sectionId }, data: { lobbyNote: text, lobbyNoteAt: text ? new Date() : null } });
        } catch {
          console.warn("[lobby] could not save the pinned note (database?)");
          return ack({ ok: false, reason: "DB_UNAVAILABLE" });
        }
        const note = noteOf(text, who.name);
        // Everyone else in the section: the Students, and the Teacher's other tabs.
        socket.to(room).emit("pin", note);
        ack({ ok: true, note });
      };
      socket.on("pin", (value: unknown, ackValue: unknown) => {
        const ack = ackOf(ackValue);
        const text = readMessage(value);
        if (!text) return ack({ ok: false, reason: "BAD_TEXT" });
        void setNote(text, ack);
      });
      socket.on("unpin", (ackValue: unknown) => void setNote(null, ackOf(ackValue)));

      // The Sipa ball switch: saved on the section, so it stays after a restart.
      socket.on("ballOn", async (value: unknown, ackValue: unknown) => {
        const ack = ackOf(ackValue);
        if (typeof value !== "boolean") return ack({ ok: false, reason: "BAD_TEXT" });
        const refused = rooms.teacherBallSwitch(sectionId, socket.id);
        if (refused) return ack({ ok: false, reason: refused });
        try {
          await prisma.section.update({ where: { id: sectionId }, data: { ballOff: !value } });
        } catch {
          console.warn("[lobby] could not save the sipa ball switch (database?)");
          return ack({ ok: false, reason: "DB_UNAVAILABLE" });
        }
        rooms.knowBallOn(sectionId, value);
        socket.to(room).emit("ballOn", value);
        ack({ ok: true, on: value });
      });
      sendBall();

      socket.on("disconnect", () => {
        if (rooms.teacherLeave(sectionId, socket.id)) socket.to(room).emit("teacherLeave");
      });
      return;
    }

    const { studentId, sectionId } = who;
    void socket.join(studentRoomOf(studentId));
    const { player, others, replaced } = rooms.join(sectionId, studentId, socket.id, who.look);
    if (replaced) {
      socket.to(room).except(replaced.connectionId).emit("leave", replaced.pid);
      const old = io.sockets.sockets.get(replaced.connectionId);
      old?.emit("replaced");
      old?.disconnect(true);
    }
    socket.emit("everyone", others);
    socket.emit("pin", who.note);
    const teacher = rooms.teacherOf(sectionId);
    if (teacher) socket.emit("teacher", teacher);
    socket.to(room).emit("join", player);
    sendBall();

    socket.on("ball", (value: unknown) => {
      const ball = readBall(value);
      if (!ball) return;
      const kicked = rooms.kick(sectionId, studentId, socket.id, ball);
      if (kicked) socket.to(room).emit("ball", { pid: kicked.pid, ball: kicked.ball, ageMs: 0 });
    });

    socket.on("move", (value: unknown) => {
      const spot = readSpot(value);
      if (!spot) return;
      const moved = rooms.move(sectionId, studentId, socket.id, spot);
      if (moved) socket.to(room).emit("move", { pid: moved.pid, x: moved.x, y: moved.y, seat: moved.seat });
    });

    socket.on("emote", (value: unknown) => {
      const emote = readEmote(value);
      if (emote === null) return;
      const pid = rooms.emote(sectionId, studentId, socket.id);
      if (pid) socket.to(room).emit("emote", { pid, emote });
    });

    socket.on("disconnect", () => {
      const pid = rooms.leave(sectionId, studentId, socket.id);
      if (pid) socket.to(room).emit("leave", pid);
    });
  });

  return io;
}
