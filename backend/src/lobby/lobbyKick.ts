// Lets the API take a Student out of the live Lobby right away (Teacher → Remove),
// and tell the classmates when a Student's shown name changes (nameInLobby).
// attachLobby gives its Socket.IO server to setLobbyServer; every Student connection
// also joins a private room for that Student (studentRoomOf), so kickStudent can find it.
// When the Lobby isn't running (the test scripts), kickStudent does nothing.
// Never log the Student's id.
import type { Server } from "socket.io";
import type { LobbyRooms } from "./lobbyRooms";

let lobby: Server | null = null;
let lobbyRooms: LobbyRooms | null = null;

/** One private room per Student: only their own connection(s) are in it. */
export const studentRoomOf = (studentId: string) => `student:${studentId}`;

/** Called by attachLobby (null to forget it, e.g. when a test closes it). */
export function setLobbyServer(io: Server | null, rooms: LobbyRooms | null = null): void {
  lobby = io;
  lobbyRooms = io ? rooms : null;
}

/**
 * The Student's shown name changed: their classmates (and the Teacher watching)
 * get "name" { pid, name } right away. name "" = hidden. Not in the Lobby: nothing to do.
 */
export function nameInLobby(studentId: string, name: string): void {
  if (!lobby || !lobbyRooms) return;
  const where = lobbyRooms.rename(studentId, name);
  if (where) lobby.to(`section:${where.sectionId}`).emit("name", { pid: where.pid, name });
}

/**
 * Sends "replaced" to the Student's open Lobby connection (the Student app already
 * handles it) and closes it. Their classmates then get "leave" as usual.
 */
export function kickStudent(studentId: string): void {
  if (!lobby) return;
  const room = studentRoomOf(studentId);
  lobby.to(room).emit("replaced");
  lobby.in(room).disconnectSockets(true);
}

/**
 * The section's Star Students board changed (a round was saved, or the Teacher used
 * Show to Students): everyone in that section's Lobby gets "board" (no data: the page
 * asks GET /api/student/board again, so nobody ever gets another Student's numbers here).
 */
export function boardInLobby(sectionId: string): void {
  if (!lobby) return;
  lobby.to(`section:${sectionId}`).emit("board");
}
