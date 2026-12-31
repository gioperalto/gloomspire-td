import { slots, seat, actions, lobby, build, battle, result, readChoice } from "./duelist.js";
import { validBuild } from "./progression.js";
import { advance, match, order } from "./duel.js";
import { checkpoint, follow, catchUpBudget } from "./replay.js";
export { follow };
export { seat };

export const schema = {
  code: "u32", beat: "u32", turn: "u32", size: "u8", ready: "u8", missing: "u8",
  a1: "player", b1: "player", a2: "player", b2: "player", ack: "u32[4]",
  votes: "u32[4]", choices: "u32[4]",
  // Pin each owner's next ticket at launch. Only the owner writes a profile.
  matchId: "u32", runIds: "u32[4]", active: "u32[4]", cleared: "u32", acted: "u8",
  phase: "u8", wave: "u32", age: "u32",
  version: "u32", base: "u16", fraction: "f32", rejected: "u8",
  stock: "u32[48]", sends: "u16[24]", tiles: "u16[160]",
  curseSpent: "u32[4]", graftHp: "u32[160]", graftPower: "u32[160]", feasts: "u32[160]",
  hearts: "u16[2]", winner: "u8", away: "u32[4]", forfeit: "u8",
};

function invalidate(a) {
  a.turn = (a.turn + 1) >>> 0 || 1;
  a.ready = 0;
  a.rejected = 0;
}

function resetEvidence(a) {
  a.cleared = 0;
  a.acted = 0;
  for (let i = 0; i < 4; i++) a.active[i] = 0;
}

function fresh(a, p) {
  return p.code === a.code && p.echo <= a.beat && a.beat - p.echo <= 6;
}

function roster(a, peers) {
  for (let i = 0; i < a.size; i++) {
    const id = a[slots[i]];
    if (!id) continue;
    const t = peers.find(p => p.player === id);
    if (!t || !fresh(a, t.duelist) || t.duelist.want !== a.size) {
      a[slots[i]] = null;
      invalidate(a);
    }
  }
  if (!slots.some(k => a[k])) a.size = 0;
  if (a.phase === result) return;
  for (const t of peers) {
    const p = t.duelist;
    if (!t.player || !fresh(a, p) || (p.want !== 2 && p.want !== 4)) continue;
    if (a.size && p.want !== a.size || seat(a, t.player) >= 0) continue;
    a.size = p.want;
    for (let i = 0; i < a.size; i++) {
      if (a[slots[i]]) continue;
      a[slots[i]] = t.player;
      a.ack[i] = 0;
      invalidate(a);
      break;
    }
  }
}

// The world clock continues through a pause. No substitute can inherit a lane.
function interrupted(a, peers) {
  let missing = 0, lost = 0;
  for (let i = 0; i < a.size; i++) {
    const t = peers.find(p => p.player && p.player === a[slots[i]]);
    const p = t && t.duelist;
    if (p && fresh(a, p) && p.want === a.size) {
      a.away[i] = 0;
      continue;
    }
    missing |= 1 << i;
    if (!a.away[i]) a.away[i] = a.beat;
    if ((p && p.code === a.code && p.want !== a.size) || a.beat - a.away[i] >= 30) {
      lost |= 1 << (i & 1);
      a[slots[i]] = null;
    }
  }
  if (missing !== a.missing) invalidate(a);
  a.missing = missing;
  if (lost) {
    a.forfeit = lost;
    a.winner = lost === 3 ? 2 : lost === 1 ? 1 : 0;
    a.phase = result;
    a.missing = 0;
  }
  return !!missing;
}

function consume(a, p, i) {
  if (p.turn !== a.turn || p.seq !== a.ack[i] + 1) return "";
  a.ack[i] = p.seq;
  if (p.sent > a.beat || a.beat - p.sent > 6) return "";
  return actions[p.op] || "";
}

export function referee(a, peers, dt, now, writer, replayBudget = Infinity) {
  if (!a.code) a.code = 1 + Math.floor(Math.random() * 4294967294);
  a.beat = 1 + Math.floor(now * 2);
  if (a.phase === lobby || a.phase === result) {
    roster(a, peers);
    let present = 0;
    for (let i = 0; i < a.size; i++) {
      if (seat(a, a[slots[i]]) === i) present |= 1 << i;
    }
    if (a.ready & ~present) invalidate(a);
    const full = a.size && present === (1 << a.size) - 1;
    for (let i = 0; i < a.size; i++) {
      const bit = 1 << i;
      if (!(present & bit)) continue;
      const p = peers.find(t => t.player === a[slots[i]]).duelist;
      if (consume(a, p, i) === "ready") {
        a.ready ^= bit;
        a.votes[i] = p.readyChoice;
      }
      // A partial result vote only returns to the lobby. A full table can
      // launch, so recheck every standing vote against its own live profile.
      if (!(a.ready & bit) || !full) continue;
      const choice = readChoice(p.choice);
      if (!Number.isInteger(p.runId) || p.runId < 0 || p.runId >= 0xffffffff ||
          p.choice !== a.votes[i] || !choice || !validBuild(p, choice.builder, choice.picks)) {
        a.ready &= ~bit;
        a.rejected |= bit;
      } else a.rejected &= ~bit;
    }
    if (a.phase === result && a.ready === present && !full) {
      invalidate(a);
      resetEvidence(a);
      a.phase = lobby;
      a.wave = 0;
      a.age = 0;
      a.base = 0;
      a.fraction = 0;
      a.forfeit = 0;
      a.winner = 0;
      for (const field of [a.stock, a.tiles, a.sends, a.hearts, a.ack, a.away, a.votes, a.choices, a.runIds,
        a.curseSpent, a.graftHp, a.graftPower, a.feasts]) {
        for (let j = 0; j < field.length; j++) field[j] = 0;
      }
      writer.game = null;
    } else if (full && a.ready === present) {
      invalidate(a);
      // Refuse another start rather than alias an earlier owner ticket.
      if (a.matchId === 0xffffffff) {
        a.rejected = present;
        return;
      }
      resetEvidence(a);
      a.matchId++;
      a.phase = build;
      a.forfeit = 0;
      a.winner = 0;
      for (let i = 0; i < a.size; i++) {
        a.away[i] = 0;
        a.runIds[i] = peers.find(t => t.player === a[slots[i]]).duelist.runId + 1;
      }
      a.age = 0;
      a.fraction = 0;
      a.hearts[0] = 1000;
      a.hearts[1] = 1000;
      checkpoint(a, match(a.size, a.votes), writer);
    }
    return;
  }
  if (interrupted(a, peers)) return;
  let g = follow(a, writer, replayBudget);
  if (!g) return; // New writer: hold the published clock until fully restored.
  let changed = false;
  if (a.phase === build) {
    for (let i = 0; i < a.size; i++) {
      const t = peers.find(p => p.player === a[slots[i]]);
      if (!t || !fresh(a, t.duelist)) continue;
      const p = t.duelist, key = consume(a, p, i);
      if (!key) continue;
      if (order(g, i, key, p.arg, p.cell)) {
        a.acted |= 1 << i;
        a.rejected = a.rejected & ~(1 << i);
        changed = true;
      } else a.rejected = a.rejected | (1 << i);
    }
  }
  if (changed) checkpoint(a, g, writer);
  let ticks = a.fraction + dt * 20;
  while (ticks >= 0.999999) {
    ticks = Math.max(0, ticks - 1);
    const before = g.phase;
    advance(g);
    if (before === g.phase) continue;
    invalidate(a);
    if (g.phase === "result") {
      a.phase = result;
      a.winner = g.winner;
      break;
    }
    a.phase = g.phase === "battle" ? battle : build;
    if (a.phase === build) {
      // Only payout enters a new build. Lost and forfeited waves never pay.
      a.cleared++;
      for (let i = 0; i < a.size; i++) if (a.acted & (1 << i)) a.active[i]++;
      a.acted = 0;
      g = checkpoint(a, g, writer, true);
    }
  }
  a.age = g.age;
  a.fraction = ticks;
  a.hearts[0] = g.hearts[0];
  a.hearts[1] = g.hearts[1];
}

// A named thing runs this world rule once, independently of the local HUD.
export function step(t, dt) {
  const peers = [];
  for (const p of having("duelist", "player")) peers.push(p);
  if (!t.replayCache) t.replayCache = {};
  referee(t.arena, peers, dt, time.now, t.replayCache, catchUpBudget);
}
