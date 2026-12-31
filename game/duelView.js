import { battle, build, contact, issue, lobby, result, seat } from "./duelist.js";
import { follow } from "./replay.js";

// Device-only adapter. A local run never feeds back to the referee.
export function connectView(c, t, a, roomName) {
  if (!roomName) return null;
  // Bind early mode taps to this room, even before its referee supplies a code.
  if (c.room && c.room !== roomName) {
    c.code = c.size = 0;
    c.state = c.self = null;
  }
  c.room = roomName;
  if (!a || !t || !a.code) return null;
  const mine = seat(a, t.player);
  const active = a.phase === build || a.phase === battle;
  if (c.code !== a.code) {
    const requested = c.code ? 0 : c.size || 0;
    c.code = a.code;
    c.size = active && mine >= 0 ? a.size : requested;
    c.turn = 0;
    c.watch = mine;
    c.modal = "";
    c.cache = {};
    t.duelist.turn = 0;
  }
  c.self = t;
  c.state = a;
  c.mine = mine;
  contact(t.duelist, a, c.size);
  if (!c.size) return null;
  const seated = mine >= 0 && c.size === a.size;
  if (c.turn !== a.turn || !seated) {
    c.watch = mine;
    c.modal = "";
    c.turn = a.turn;
  }
  const game = seated && active ? follow(a, c.cache) : null;
  const watch = c.watch;
  const lane = game && game.lanes[watch];
  const center = game && game.centers[watch & 1];
  const screen = !seated ? "wait" : a.phase === result ? "result" : a.phase === lobby ? "lobby"
    : c.modal || (a.missing ? "pause" : "play");
  const outcome = a.winner === 2 ? "Draw" : a.winner === (mine & 1) ? "Victory" : "Defeat";
  const pending = seated && t.duelist.turn === a.turn && t.duelist.seq !== a.ack[mine];
  const failed = seated && !pending && !!(a.rejected & (1 << mine));
  return { a, size: c.size, screen, outcome, mine, watch, lane, center, pending, failed,
    writable: screen === "play" && watch === mine && a.phase === build };
}

export function command(c, key, arg, cell) {
  const a = c.state;
  if (key === "1v1" || key === "2v2" || key === "leave") {
    c.size = key === "1v1" ? 2 : key === "2v2" ? 4 : 0;
    c.watch = -1;
    c.modal = "";
    c.turn = 0;
    c.cache = {};
    if (a && c.self) contact(c.self.duelist, a, c.size);
  } else if (key === "next") c.watch = (c.watch + 1) % a.size;
  else if (key === "homeLane") c.watch = c.mine;
  else if (key === "confirm" || key === "heart") c.modal = key;
  else if (key === "resume") c.modal = "";
  else {
    if (!a || c.watch !== c.mine || !issue(c.self, a, key, arg, cell)) return false;
    c.modal = "";
  }
  return true;
}
