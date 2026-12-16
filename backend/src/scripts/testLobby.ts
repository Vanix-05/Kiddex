// `npm run test-lobby`: the live Lobby's rules (src/lobby/lobbyRooms.ts), with no server
// and no database. Prints PASS or FAIL for each rule.
import fs from "node:fs";
import path from "node:path";
import { BALL_MAX_SPEED, BALL_SWITCH_GAP_MS, DESK_SPOT, EMOTE_GAP_MS, LobbyRooms, MAX_KICKS_PER_SECOND, MAX_MOVES_PER_SECOND, MESSAGE_MAX, PIN_GAP_MS, ROOM_D, ROOM_W, SAY_GAP_MS, START_SPOT, readBall, readEmote, readMessage, readSpot, readTeacherSpot } from "../lobby/lobbyRooms";

let failed = 0;
function check(name: string, ok: boolean) {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
}

const look = { avatar: "girl", buddy: "fox", buddyName: "Mochi", name: "", look: {}, level: 2, badges: [] as string[], stickers: [] as string[] };

// ---------- Spots and emotes from the page ----------
check("spot: a normal spot is kept (2 decimals)", JSON.stringify(readSpot({ x: 5.123, y: 6.789, seat: null })) === JSON.stringify({ x: 5.12, y: 6.79, seat: null }));
check("spot: no seat counts as standing", readSpot({ x: 5, y: 6 })?.seat === null);
check("spot: a chair number is kept", readSpot({ x: 5, y: 6, seat: 11 })?.seat === 11);
check("spot: chair 12 does not exist", readSpot({ x: 5, y: 6, seat: 12 }) === null);
check("spot: outside the room is refused", readSpot({ x: -1, y: 6 }) === null && readSpot({ x: ROOM_W + 1, y: 6 }) === null && readSpot({ x: 3, y: ROOM_D }) === null);
check("spot: text or NaN is refused", readSpot({ x: "5", y: 6 }) === null && readSpot({ x: NaN, y: 6 }) === null && readSpot("hi") === null && readSpot(null) === null);
check("emote: 0..18 only", readEmote(0) === 0 && readEmote(18) === 18 && readEmote(19) === null && readEmote(1.5) === null && readEmote("Good job!") === null);

// ---------- Rooms are per section ----------
{
  const rooms = new LobbyRooms();
  const a = rooms.join("sec-1", "stu-a", "conn-a", look);
  check("join: the first Student sees nobody", a.others.length === 0 && a.replaced === null);
  check("join: starts at START until the page sends a spot", a.player.x === START_SPOT.x && a.player.y === START_SPOT.y);
  check("join: the player has no database id", !JSON.stringify(a.player).includes("stu-a"));
  const b = rooms.join("sec-1", "stu-b", "conn-b", { ...look, buddy: "otter" });
  check("join: the second Student sees the first", b.others.length === 1 && b.others[0]!.pid === a.player.pid);
  const c = rooms.join("sec-2", "stu-c", "conn-c", look);
  check("join: another section sees nobody from sec-1", c.others.length === 0);
  check("players: per section", rooms.players("sec-1").length === 2 && rooms.players("sec-2").length === 1);
  const d = rooms.join("sec-3", "stu-d", "conn-d", { ...look, badges: ["health"], stickers: ["first-game", "streak-3"] });
  const seen = rooms.join("sec-3", "stu-e", "conn-e", look).others[0];
  check("join: classmates see earned badges and stickers", seen?.pid === d.player.pid && seen.badges.join() === "health" && seen.stickers.join() === "first-game,streak-3");

  // A shown name changes (typed, Show on/off, Teacher reset).
  const renamed = rooms.rename("stu-b", "Bea Santos");
  check("rename: answers the section and pid", renamed?.sectionId === "sec-1" && renamed.pid === b.player.pid);
  check("rename: classmates get the new name", rooms.players("sec-1").find((p) => p.pid === b.player.pid)?.name === "Bea Santos");
  check("rename: hidden again is an empty name", rooms.rename("stu-b", "") !== null && rooms.players("sec-1").every((p) => p.name === ""));
  check("rename: a Student not in a Lobby → null", rooms.rename("stu-nobody", "X") === null);

  // The same Student in a second tab replaces the first.
  const a2 = rooms.join("sec-1", "stu-a", "conn-a2", look);
  check("second tab: the old connection is replaced", a2.replaced?.connectionId === "conn-a" && a2.replaced.pid === a.player.pid);
  check("second tab: still 2 Students in sec-1", rooms.players("sec-1").length === 2);
  check("second tab: the old connection closing removes nobody", rooms.leave("sec-1", "stu-a", "conn-a") === null && rooms.players("sec-1").length === 2);
  check("second tab: the old connection can't move", rooms.move("sec-1", "stu-a", "conn-a", { x: 3, y: 3, seat: null }) === null);

  // Moves.
  const moved = rooms.move("sec-1", "stu-b", "conn-b", { x: 3, y: 4, seat: 2 }, 10_000);
  check("move: saved", moved?.x === 3 && moved.y === 4 && moved.seat === 2);
  let kept = 0;
  for (let i = 0; i < MAX_MOVES_PER_SECOND + 10; i++) if (rooms.move("sec-1", "stu-b", "conn-b", { x: 3, y: 4, seat: null }, 20_000 + i)) kept++;
  check(`move: at most ${MAX_MOVES_PER_SECOND} a second`, kept === MAX_MOVES_PER_SECOND);
  check("move: allowed again the next second", rooms.move("sec-1", "stu-b", "conn-b", { x: 3, y: 4, seat: null }, 21_100) !== null);

  // Emotes.
  check("emote: shown", rooms.emote("sec-1", "stu-b", "conn-b", 50_000) !== null);
  check("emote: not again right away", rooms.emote("sec-1", "stu-b", "conn-b", 50_000 + EMOTE_GAP_MS - 1) === null);
  check("emote: fine after the gap", rooms.emote("sec-1", "stu-b", "conn-b", 50_000 + EMOTE_GAP_MS) !== null);

  // Leaving.
  check("leave: answers the pid", rooms.leave("sec-1", "stu-b", "conn-b") === b.player.pid);
  check("leave: gone from the section", rooms.players("sec-1").length === 1);
}

// ---------- The Teacher's Ollie ----------
check("ollie spot: kept (2 decimals)", JSON.stringify(readTeacherSpot({ x: 5.123, y: 6.789, desk: false })) === JSON.stringify({ x: 5.12, y: 6.79, desk: false }));
check("ollie spot: desk must be true or false", readTeacherSpot({ x: 5, y: 6 }) === null && readTeacherSpot({ x: 5, y: 6, desk: "yes" }) === null);
check("ollie spot: outside the room is refused", readTeacherSpot({ x: -1, y: 6, desk: false }) === null && readTeacherSpot(null) === null);
{
  const rooms = new LobbyRooms();
  check("teacher: nobody at first", rooms.teacherOf("sec-1") === null);
  const t = rooms.teacherJoin("sec-1", "conn-t", "Ms. Cruz");
  check("teacher: starts on the desk", t.desk && t.x === DESK_SPOT.x && t.y === DESK_SPOT.y && t.name === "Ms. Cruz");
  check("teacher: only in their section", rooms.teacherOf("sec-1") !== null && rooms.teacherOf("sec-2") === null);
  check("teacher: not a Student", rooms.players("sec-1").length === 0);
  const m = rooms.teacherMove("sec-1", "conn-t", { x: 8, y: 9, desk: false }, 10_000);
  check("teacher move: saved", m?.x === 8 && m.y === 9 && !m.desk);
  let kept = 0;
  for (let i = 0; i < MAX_MOVES_PER_SECOND + 10; i++) if (rooms.teacherMove("sec-1", "conn-t", { x: 8, y: 9, desk: false }, 20_000 + i)) kept++;
  check(`teacher move: at most ${MAX_MOVES_PER_SECOND} a second`, kept === MAX_MOVES_PER_SECOND);
  rooms.teacherJoin("sec-1", "conn-t2", "Ms. Cruz");
  check("teacher second tab: takes over", rooms.teacherMove("sec-1", "conn-t", { x: 3, y: 3, desk: false }, 30_000) === null);
  check("teacher second tab: the old tab closing changes nothing", !rooms.teacherLeave("sec-1", "conn-t") && rooms.teacherOf("sec-1") !== null);
  check("teacher leave: gone", rooms.teacherLeave("sec-1", "conn-t2") && rooms.teacherOf("sec-1") === null);
}

// ---------- The Teacher's messages (speech bubble + pinned note) ----------
check("message: a normal message is kept", readMessage("5 minutes left, finish your round!") === "5 minutes left, finish your round!");
check("message: spaces trimmed and squeezed", readMessage("  Good   job,\n\tclass!  ") === "Good job, class!");
check(`message: ${MESSAGE_MAX} characters is fine`, readMessage("a".repeat(MESSAGE_MAX)) === "a".repeat(MESSAGE_MAX));
check(`message: ${MESSAGE_MAX + 1} characters is refused`, readMessage("a".repeat(MESSAGE_MAX + 1)) === null);
check("message: emoji count as one character", readMessage("🎉".repeat(MESSAGE_MAX)) !== null);
check("message: empty or only spaces is refused", readMessage("") === null && readMessage("   \n ") === null);
check("message: not text is refused", readMessage(5) === null && readMessage(null) === null && readMessage({ text: "hi" }) === null);
check("message: control characters become spaces", readMessage("hi\u0000there\u2028now") === "hi there now");
{
  const rooms = new LobbyRooms();
  check("say: no Teacher here, refused", rooms.teacherSay("sec-1", "conn-t", 1_000) === "NOT_HERE");
  rooms.teacherJoin("sec-1", "conn-t", "Ms. Cruz");
  check("say: the Teacher can", rooms.teacherSay("sec-1", "conn-t", 10_000) === null);
  check("say: not again right away", rooms.teacherSay("sec-1", "conn-t", 10_000 + SAY_GAP_MS - 1) === "TOO_SOON");
  check("say: fine after the gap", rooms.teacherSay("sec-1", "conn-t", 10_000 + SAY_GAP_MS) === null);
  check("say: only in their own section", rooms.teacherSay("sec-2", "conn-t", 99_000) === "NOT_HERE");
  check("pin: the Teacher can", rooms.teacherPin("sec-1", "conn-t", 10_000) === null);
  check("pin: not again right away", rooms.teacherPin("sec-1", "conn-t", 10_000 + PIN_GAP_MS - 1) === "TOO_SOON");
  check("pin: fine after the gap", rooms.teacherPin("sec-1", "conn-t", 10_000 + PIN_GAP_MS) === null);
  check("pin: saying doesn't block pinning", rooms.teacherSay("sec-1", "conn-t", 50_000) === null && rooms.teacherPin("sec-1", "conn-t", 50_001) === null);
  rooms.teacherJoin("sec-1", "conn-t2", "Ms. Cruz");
  check("second tab: the old tab can't say or pin", rooms.teacherSay("sec-1", "conn-t", 90_000) === "NOT_HERE" && rooms.teacherPin("sec-1", "conn-t", 90_000) === "NOT_HERE");
  check("second tab: the new tab can", rooms.teacherSay("sec-1", "conn-t2", 90_000) === null);
}

// ---------- The sipa ball ----------
{
  const ok = { x: 12, y: 7, z: 0, vx: 3, vy: -2, vz: 260 };
  check("ball: a normal kick is kept", JSON.stringify(readBall(ok)) === JSON.stringify(ok));
  check("ball: outside the room is refused", readBall({ ...ok, x: -1 }) === null && readBall({ ...ok, y: ROOM_D }) === null);
  check("ball: too fast is refused", readBall({ ...ok, vx: BALL_MAX_SPEED, vy: 1 }) === null);
  check("ball: text, NaN or a missing value is refused", readBall({ ...ok, z: "up" }) === null && readBall({ ...ok, vx: NaN }) === null && readBall({ x: 1, y: 1 }) === null && readBall(null) === null);
  check("ball: too high is refused", readBall({ ...ok, z: 500 }) === null);

  const rooms = new LobbyRooms();
  check("ball: resting at first", rooms.ballOf("sec-1") === null);
  check("ball: someone not in the Lobby can't kick", rooms.kick("sec-1", "stu-a", "conn-a", ok, 1_000) === null);
  const a = rooms.join("sec-1", "stu-a", "conn-a", look);
  rooms.join("sec-1", "stu-b", "conn-b", look);
  rooms.knowBallOn("sec-1", true);
  const k = rooms.kick("sec-1", "stu-a", "conn-a", ok, 1_000);
  check("ball: a kick is passed on with the kicker's pid", k?.pid === a.player.pid && k.ball.vx === 3);
  check("ball: someone coming in gets the last kick and its age", rooms.ballOf("sec-1", 1_500)?.ageMs === 500);
  check("ball: other sections don't see it", rooms.ballOf("sec-2") === null);
  let kept = 0;
  for (let i = 0; i < MAX_KICKS_PER_SECOND + 10; i++) if (rooms.kick("sec-1", "stu-b", "conn-b", ok, 5_000 + i)) kept++;
  check(`ball: at most ${MAX_KICKS_PER_SECOND} kicks a second`, kept === MAX_KICKS_PER_SECOND);

  // The Teacher's switch.
  check("switch: no Teacher here, refused", rooms.teacherBallSwitch("sec-1", "conn-t", 10_000) === "NOT_HERE");
  rooms.teacherJoin("sec-1", "conn-t", "Ms. Cruz");
  check("switch: the Teacher can", rooms.teacherBallSwitch("sec-1", "conn-t", 10_000) === null);
  check("switch: not again right away", rooms.teacherBallSwitch("sec-1", "conn-t", 10_000 + BALL_SWITCH_GAP_MS - 1) === "TOO_SOON");
  rooms.knowBallOn("sec-1", false);
  check("switch off: the ball goes back to its basket", rooms.ballOf("sec-1") === null && !rooms.ballOn("sec-1"));
  check("switch off: nobody can kick", rooms.kick("sec-1", "stu-a", "conn-a", ok, 20_000) === null);
  check("switch off: only that section", rooms.ballOn("sec-2"));
  rooms.knowBallOn("sec-1", true);
  check("switch on: kicking works again", rooms.kick("sec-1", "stu-a", "conn-a", ok, 30_000) !== null);
  rooms.leave("sec-1", "stu-a", "conn-a");
  rooms.leave("sec-1", "stu-b", "conn-b");
  check("everyone left: the ball rests again", rooms.ballOf("sec-1") === null);
}

// ---------- The copies match the frontend ----------
const roomFile = path.resolve(__dirname, "../../../frontend/src/screens/Lobby/game/room.ts");
if (!fs.existsSync(roomFile)) {
  console.log("SKIP  room size vs frontend (no frontend folder next to the backend)");
} else {
  const room = fs.readFileSync(roomFile, "utf8");
  check("same as frontend: room width", new RegExp(`RW = ${ROOM_W}\\b`).test(room));
  check("same as frontend: room depth", new RegExp(`RD = ${ROOM_D}\\b`).test(room));
  check("same as frontend: START", room.includes(`START = { x: ${START_SPOT.x}, y: ${START_SPOT.y} }`));
  check("same as frontend: the desk spot", room.includes(`ax: ${DESK_SPOT.x}, ay: ${DESK_SPOT.y} }`));
  const ballFile = fs.readFileSync(path.resolve(roomFile, "../ball.ts"), "utf8");
  check("same as frontend: the ball's top speed", new RegExp(`MAX_SPEED = ${BALL_MAX_SPEED}\\b`).test(ballFile));
  // SEAT_COUNT and EMOTE_COUNT are checked on the frontend side (liveLobby.test.ts).
}

console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll lobby checks passed.");
process.exit(failed ? 1 : 0);
