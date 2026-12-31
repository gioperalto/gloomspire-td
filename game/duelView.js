import { battle, build, contact, issue, lobby, readChoice, result, seat } from "./duelist.js";
import { follow, catchUpBudget } from "./replay.js";
import { liveReceipt } from "./accrual.js";
import { choose } from "./progression.js";

// Device-only adapter. A local run never feeds back to the referee.
export function connectView(c, t, a, roomName) {
  if (!roomName) return null;
  // Bind early mode taps to this room, even before its referee supplies a code.
  if (c.room && c.room !== roomName) {
    c.code = c.size = c.choice = 0;
    c.state = c.self = null;
  }
  c.room = roomName;
  const active = a && (a.phase === build || a.phase === battle);
  if (!a || !t || !a.code || (active && !a.runIds)) {
    c.state = c.self = null;
    return null;
  }
  const mine = seat(a, t.player);
  if (c.code !== a.code) {
    const requested = c.code ? 0 : c.size || 0;
    // A menu in another room may have cleared the mailbox during a short absence.
    const rejoining = active && mine >= 0;
    if (rejoining) {
      const pinned = readChoice(a.choices?.[mine]);
      if (!pinned) {
        c.state = c.self = null;
        return null;
      }
      c.choice = a.choices[mine];
      if (liveReceipt(t.duelist, a, mine)) choose(t.duelist, pinned.builder, pinned.picks);
    } else if (c.code) c.choice = 0;
    c.code = a.code;
    c.size = rejoining ? a.size : requested;
    c.turn = 0;
    c.watch = mine;
    c.modal = "";
    c.cache = {};
    t.duelist.turn = 0;
  }
  c.self = t;
  c.profile = t.duelist; // Keep the last displayed owner even if the next frame has no record.
  c.state = a;
  c.mine = mine;
  contact(t.duelist, a, c.size, c.choice);
  const seated = mine >= 0 && c.size === a.size;
  // Scalars survive a missing snapshot; the native arena itself may change in place.
  c.matchId = seated && active ? a.matchId : 0;
  c.runId = seated && active ? a.runIds[mine] : 0;
  if (!c.size) return null;
  if (c.turn !== a.turn || !seated) {
    c.watch = mine;
    c.modal = "";
    c.turn = a.turn;
  }
  const game = seated && active ? follow(a, c.cache, catchUpBudget) : null;
  const syncing = seated && active && !game;
  const watch = c.watch;
  const lane = game && game.lanes[watch];
  const center = game && game.centers[watch & 1];
  const screen = !seated ? "wait" : a.phase === result ? "result" : a.phase === lobby ? "lobby"
    : c.modal || (a.missing ? "pause" : syncing ? "sync" : "play");
  const outcome = a.winner === 2 ? "Draw" : a.winner === (mine & 1) ? "Victory" : "Defeat";
  const pending = seated && t.duelist.turn === a.turn && t.duelist.seq !== a.ack[mine];
  const failed = seated && !pending && !!(a.rejected & (1 << mine));
  return { a, size: c.size, screen, outcome, mine, watch, lane, center, pending, failed,
    writable: screen === "play" && watch === mine && a.phase === build };
}

export function command(c, key, arg, cell) {
  const a = c.state;
  if (key === "1v1" || key === "2v2" || key === "leave") {
    if (key !== "leave" && !readChoice(arg === undefined ? 0 : arg)) return false;
    c.size = key === "1v1" ? 2 : key === "2v2" ? 4 : 0;
    c.choice = c.size ? arg ?? 0 : 0;
    c.matchId = c.runId = 0;
    c.watch = -1;
    c.modal = "";
    c.turn = 0;
    c.cache = {};
    if (a && c.self) contact(c.self.duelist, a, c.size, c.choice);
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
