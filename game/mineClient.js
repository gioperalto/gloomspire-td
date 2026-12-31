import { shiftMode, creditShift } from "./progression.js";
import { enlist, observe, transmit, controls, seat } from "./minePool.js";

// The displayed client is discarded on room changes. A copied ticket must
// still resolve to the same native profile, even after a round trip.
const owners = new Map();
function state(t) {
  const { player, duelist: p } = t;
  if (!owners.has(player)) owners.set(player, new Map());
  const runs = owners.get(player), key = p.runId + ":" + p.mineNonce;
  if (!runs.has(key)) runs.set(key, p);
  const ticket = { player, id: p.runId, nonce: p.mineNonce };
  return { profile: runs.get(key), ticket, view: { loading: true } };
}

export function enter(t, me, hall) {
  if (!hall || !t?.pickaxe || t.player !== me || !me) return null;
  const nonce = 1 + Math.floor(Math.random() * 4294967294);
  return enlist(t, me, nonce, hall.code, hall.beat) ? state(t) : null;
}

function owns(c, t, me) {
  return me && t?.player === me && c.ticket.player === me && c.profile === t.duelist &&
    c.ticket.id === t.duelist.runId && c.ticket.nonce === t.duelist.mineNonce;
}

function home(c, t, me) {
  creditShift(t.duelist, me, c.ticket, t.duelist.minePaid, true);
  return null;
}

export function sync(c, t, me, hall, shafts, rules) {
  if (!t?.pickaxe || !me || t.player !== me) {
    if (c && !c.done) c.view = { loading: true };
    return c;
  }
  if (c && c.profile === t.duelist && c.ticket.player === me && t.duelist.runId > c.ticket.id) c = null;
  if (c?.done) return owns(c, t, me) ? c : null;
  if (t.duelist.runMode !== shiftMode) return null;
  if (!c) c = state(t);
  c.view = { loading: true };
  c.shaft = null;
  if (!owns(c, t, me)) return c;
  // A stopped or absent foreman cannot advance the beat. Bound that wait too.
  const expired = c.home && (++c.home.frames >= 900 || hall?.beat >= c.home.deadline);
  if (!hall?.code) return expired ? home(c, t, me) : c;
  if (t.pickaxe.hall !== hall.code) {
    // A different room cannot reconstruct the old world. Keep credited deposits.
    c.view.interrupted = true;
    return expired ? home(c, t, me) : c;
  }
  t.pickaxe.pulse = hall.beat;
  for (const s of shafts) {
    const i = seat(s, t);
    if (i < 0 || !s.revision || (c.id === s.id && s.revision < c.rev)) continue;
    if (c.id !== s.id || c.rev !== s.revision) {
      const snapshot = rules.readMine(s.words, 0);
      if (!snapshot?.miners[i]) continue;
      c.g = snapshot;
      c.id = s.id;
      c.rev = s.revision;
    }
    const g = c.g, p = g.miners[i];
    if (!p) continue;
    const report = observe(c, t, me, s, i, p, rules.cashXP(p));
    if (!report) continue;
    c.done = p.phase >= 3;
    if (c.home) {
      if (c.done || s.ack[i] === t.pickaxe.seq) return home(c, t, me);
      break;
    }
    c.shaft = s;
    if (c.picture !== g) {
      c.picture = g;
      c.floor = rules.floorFor(g, i);
      c.visible = Array.from({length: 195}, (_, cell) => rules.visible(g, i, cell));
    }
    c.view = { ...report, g, seat: i, floor: c.floor, visible: c.visible, run: c.ticket.id };
    break;
  }
  return expired ? home(c, t, me) : c;
}

export function input(c, t, me, hall, code, blocked = false) {
  if (!owns(c, t, me)) return c;
  if (c.done) {
    if (code === 20) return null;
    if (code === 21) return enter(t, me, hall) || c;
  } else if (c.view.loading) {
    if (code === 20) {
      if (!t.pickaxe.assigned) return home(c, t, me);
      // A deposit may already have landed in a temporarily missing snapshot.
      if (!c.home) c.home = { deadline: (hall?.beat || t.pickaxe.pulse) + 150, frames: 0 };
    }
  } else if (c.shaft && hall) {
    const i = c.view.seat, k = t.pickaxe;
    if (blocked || code === 15) {
      // Let the referee acknowledge an outstanding step as a no-op; never rewind seq.
      if (k.seq !== c.shaft.ack[i] && k.order !== 15) k.order = 0;
      if (c.pending !== 15) c.pending = 0;
      if (code !== 15) code = 0;
    } else if (c.view.g.miners[i].phase === 0) {
      // Only after the HUD has drawn an unobscured board can this count as seen.
      const p = c.view.g.miners[i], q = c.view.g.miners[1 - i];
      if (p.met && q?.phase === 0 && p.depth === q.depth && c.view.visible[q.pos]) {
        c.seen = i ? c.shaft.first : c.shaft.second;
      }
      code = code || controls(t.mineKeys);
    }
    transmit(c, k, c.shaft, i, code, hall.beat);
  }
  return c;
}
