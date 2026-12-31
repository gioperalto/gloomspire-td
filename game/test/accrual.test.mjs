import test from "node:test";
import assert from "node:assert/strict";
import { act, create, tick } from "../court.js";
import { beginRun, choose, profileSchema, promote } from "../progression.js";
import { schema, receiptFields, contact, slots, packChoice, lobby, build, battle, result } from "../duelist.js";
import * as xp from "../accrual.js";

function order(run, t, key, arg, cell) {
  const s = run.court;
  return xp.noteAction(run, t, t.player, s, key, act(s, key, arg, cell));
}

test("one local court keeps its first ticket and cannot be restarted or transferred", () => {
  const t = player(), p = t.duelist, s = create(), run = xp.startLocal(t, 11, s);
  assert.ok(order(run, t, "hire"));
  assert.ok(xp.startLocal(t, 11, s) === run);
  assert.equal(xp.startLocal(player(), 11, s), null);
  const other = { ...player(), player: 77 };
  assert.equal(xp.startLocal(other, 77, s), null);
  assert.equal(other.duelist.runId, 0);
  const newer = xp.startLocal(t, 11, create());
  assert.equal(p.runId, 2);
  assert.equal(xp.startLocal(t, 11, s), null);
  s.phase = "lost";
  s.wave = 6;
  assert.equal(xp.finishLocal(run, t, 11), 0);
  assert.equal(xp.finishLocal({ ...run, ticket: newer.ticket }, t, 11), 0);
  assert.ok(order(newer, t, "hire"));
  newer.court.wave = 24;
  newer.court.phase = "lost";
  assert.equal(xp.finishLocal(newer, t, 11), 121.84);
});

test("count distinct waves of accepted orders only, not Ready, retries, UI or stale actions", () => {
  assert.equal(typeof xp.noteAction, "function");
  const t = player(), s = create(), run = xp.startLocal(t, 11, s);
  assert.equal(order(run, t, "ward"), false);
  assert.equal(xp.noteAction(run, t, 11, s, "ready", true), false);
  assert.equal(xp.noteAction(run, t, 11, s, "drawer", true), false);
  assert.equal(xp.noteAction(run, t, 11, s, "speed", 1), false);
  assert.equal(xp.noteAction(run, t, 22, s, "speed", true), false);
  assert.equal(xp.noteAction(run, t, 11, create(), "speed", true), false);
  assert.equal(order(run, t, "hire"), true);
  assert.equal(order(run, t, "hire"), false);
  assert.equal(order(run, t, "ready"), false);
  for (let i = 0; s.phase === "battle" && i < 5000; i++) tick(s);
  assert.equal(s.wave, 2);
  assert.equal(order(run, t, "summon", 0, 0), true);
  s.wave = 5;
  s.gold = 120;
  assert.equal(order(run, t, "ward"), true);
  assert.equal(run.active, 3);
  s.wave = 2;
  assert.equal(xp.noteAction(run, t, 11, s, "speed", true), false);
});

test("a real loss settles completed waves once on the exact launching owner and profile", () => {
  assert.equal(typeof xp.finishLocal, "function");
  for (const mode of ["solo", "reflex"]) {
    const t = player(), p = t.duelist, s = create(mode), run = xp.startLocal(t, 11, s);
    assert.ok(order(run, t, "hire"));
    assert.equal(xp.finishLocal(run, t, 11), 0);
    for (let i = 0; s.phase !== "lost" && i < 30000; i++) tick(s);
    assert.equal(s.phase, "lost");
    assert.ok(s.wave > 1 && s.wave <= 20);
    const clone = structuredClone(t);
    assert.equal(xp.finishLocal(run, clone, 11), 0);
    assert.equal(clone.duelist.runMode, p.runMode);
    assert.equal(xp.finishLocal(run, t, 22), 0);
    assert.equal(xp.finishLocal(run, { ...t, player: 22 }, 22), 0);
    assert.equal(xp.finishLocal(run, t, 11), (s.wave - 1) * 5);
    assert.equal(xp.finishLocal(run, t, 11), 0);
    assert.equal(p.runMode, 0);
    assert.equal(p.xp, (s.wave - 1) * 5);
  }
});

for (const end of ["partial", "quit", "idle"]) test(`${end} activity cannot pay or leave a live claim`, () => {
  const t = player(), s = create(), run = xp.startLocal(t, 11, s);
  if (end === "quit") assert.ok(order(run, t, "hire"));
  s.wave = 7;
  if (end === "partial") assert.ok(order(run, t, "hire"));
  if (end !== "quit") s.phase = "lost";
  assert.equal(xp.finishLocal(run, t, 11, end === "quit"), 0);
  assert.equal(t.duelist.runMode, 0);
  s.phase = "lost";
  s.wave++;
  assert.equal(xp.finishLocal(run, t, 11), 0);
  assert.equal(t.duelist.xp, 0);
});

function player() {
  const fields = schema;
  return { player: 11, duelist: Object.fromEntries(Object.keys(fields).map(k => [k, 0])) };
}

function match(size = 2, mine = 0) {
  const t = player(), p = t.duelist, c = {};
  const a = { code: 1234, beat: 17, matchId: 9, size, phase: build, winner: 0, forfeit: 0,
    choices: new Uint32Array(4), runIds: new Uint32Array(4).fill(1, 0, size), active: new Uint32Array(4), cleared: 0 };
  for (let i = 0; i < size; i++) a[slots[i]] = i === mine ? t.player : 22 + i;
  contact(p, a, size);
  return { t, p, a, c };
}

test("active 1v1 and 2v2 snapshots mint once and persist a native seat receipt, not mailbox changes", () => {
  assert.equal(typeof xp.observeMatch, "function");
  for (const [size, mine, phase] of [[2, 1, build], [4, 2, battle]]) {
    const { c, t, p, a } = match(size, mine);
    const before = { ...p };
    for (const key in receiptFields) {
      assert.equal(schema[key], receiptFields[key]);
      assert.ok(["u8", "u32"].includes(receiptFields[key]));
      assert.ok(!(key in profileSchema));
    }
    xp.observeMatch(c, t, 11, { ...a, phase: lobby, matchId: a.matchId - 1 });
    xp.observeMatch(c, t, 22, a);
    xp.observeMatch(c, t, 11, { ...a, [slots[mine]]: 99 });
    xp.observeMatch(c, t, 11, null);
    assert.deepEqual(p, before);
    a.phase = phase;
    const snapshot = structuredClone(a);
    assert.equal(xp.observeMatch(c, t, 11, a), 0);
    assert.equal(p.runId, 1);
    assert.equal(p.runMode, size === 2 ? 3 : 4);
    assert.equal(p.receiptRun, p.runId);
    assert.equal(p.receiptCode, a.code);
    assert.equal(p.receiptMatch, a.matchId);
    assert.equal(p.receiptSeat, mine + 1);
    assert.equal(p.receiptSize, size);
    const issued = { ...p };
    xp.observeMatch(c, t, 11, a);
    xp.observeMatch({}, t, 11, a);
    assert.deepEqual(p, issued);
    assert.deepEqual(a, snapshot);
    for (const key in schema) if (!(key in profileSchema) && !(key in receiptFields)) assert.equal(p[key], before[key]);
  }
});

test("mint only in the requested room, valid mode, unique seat and confirmed Custom formation", () => {
  const { c, t, p, a } = match();
  p.prestige = 2;
  const picks = [1, 0, 2, 6, 1, 1];
  assert.ok(choose(p, 8, picks));
  a.choices[0] = packChoice(8, picks);
  contact(p, a, 2, a.choices[0]);
  const before = { ...p };
  const invalid = [{ code: 800 }, { size: 3 }, { size: 4 }, { b1: t.player }, { choices: null },
    { choices: [8, 0, 0, 0] }, { choices: [9, 0, 0, 0] }, { choices: [0, 0, 0, 0] },
    { runIds: undefined }, { runIds: [0, 1, 0, 0] }, { runIds: [2, 1, 0, 0] }];
  for (const id of [0, -1, "9", 1.1, 2 ** 32, undefined, NaN]) invalid.push({ matchId: id });
  for (const bad of invalid) {
    xp.observeMatch(c, t, 11, { ...a, ...bad });
    assert.deepEqual(p, before, JSON.stringify(bad));
  }
  for (const code of [0, -1, 1.1, "5", 2 ** 32]) {
    p.code = code;
    xp.observeMatch(c, t, 11, { ...a, code });
    assert.equal(p.runId, 0);
  }
  p.code = a.code;
  p.want = 0;
  xp.observeMatch(c, t, 11, a);
  assert.equal(p.runId, 0);
  p.want = 2;
  xp.observeMatch(c, t, 11, a);
  assert.equal(p.receiptChoice, a.choices[0]);
  assert.equal(p.runId, 1);
});

function end(a, active = [1, 1, 1, 1]) {
  return { ...a, phase: result, wave: 95, cleared: 23, active: new Uint32Array(active) };
}

function reload(t) {
  const p = player().duelist;
  for (const [key, type] of Object.entries(schema)) {
    const Type = type === "u8" ? Uint8Array : Uint32Array;
    p[key] = new Type([t.duelist[key]])[0];
  }
  return { player: t.player, duelist: p };
}

test("cold result after skipped frames uses the original ticket, authoritative clears and own activity", () => {
  for (const [size, mine, winner, active] of [[2, 0, 1, 2], [2, 1, 1, 1], [4, 3, 2, 3], [4, 2, 0, 0]]) {
    const { t, c, a } = match(size, mine);
    xp.observeMatch(c, t, 11, a);
    xp.observeMatch(c, null, 11, null);
    const again = reload(t), p = again.duelist, final = end(a, [0, 0, 0, 0]);
    final.winner = winner;
    final.active[mine] = active;
    if (!active) final.active[0] = 12;
    const before = structuredClone(final);
    assert.ok(choose(p, 1)); // a changed draft cannot retroactively change the locked seat
    assert.equal(xp.observeMatch({}, again, 11, final), active ? 243.68 : 0);
    assert.equal(p.runMode, 0);
    assert.deepEqual([p.xp, p.xpFraction], active ? [243, 680000] : [0, 0]);
    assert.deepEqual(final, before);
    const after = reload(again);
    xp.observeMatch({}, after, 11, a);
    assert.equal(xp.observeMatch({}, after, 11, final), 0);
    assert.deepEqual(after, again);
  }
});

test("only an exact live receipt can settle across a changed mailbox, even on cold return", () => {
  for (const state of ["cancelled", "superseded", "unseen", "live"]) {
    const { t, c, a, p } = match(4, 2);
    if (state !== "unseen") xp.observeMatch(c, t, 11, a);
    if (state === "cancelled") xp.observeMatch(c, t, 11, a, true);
    if (state === "superseded") assert.ok(beginRun(p, 11, "2v2"));
    contact(p, { code: 1235, beat: 1 }, 0);
    const again = reload(t), before = { ...again.duelist }, final = end(a);
    for (const bad of [{ matchId: 10 }, { choices: [0, 0, 1, 0] }, { a2: null }, { b2: 11 }]) {
      assert.equal(xp.observeMatch({}, again, 11, { ...final, ...bad }), 0);
      assert.deepEqual(again.duelist, before);
    }
    assert.equal(xp.observeMatch({}, again, 11, final), state === "live" ? 243.68 : 0);
    assert.equal(xp.observeMatch({}, again, 11, final), 0);
    if (state !== "live") assert.deepEqual(again.duelist, before);
    else assert.deepEqual([again.duelist.runMode, again.duelist.code, again.duelist.want], [0, 1235, 0]);
  }
});

test("stale, malformed, unseated and conflicting results cannot consume a rematch ticket", () => {
  const { c, t, p, a } = match();
  xp.observeMatch(c, t, 11, a);
  const next = { ...a, phase: battle, matchId: 13, runIds: new Uint32Array([2, 2, 0, 0]) };
  xp.observeMatch(c, t, 11, next); // entirely missed previous terminal and rematch start
  assert.equal(p.runId, 2);
  const before = { ...p }, final = end(next);
  for (const stale of [a, end(a), { ...next, matchId: 10 }, { ...final, matchId: 99 }, { ...final, code: 456 }]) {
    assert.equal(xp.observeMatch(c, t, 11, stale), 0);
    assert.deepEqual(p, before);
  }
  for (const bad of [{ a1: null }, { a1: 22, b1: 11 }, { size: 4 }, { choices: [1, 0, 0, 0] },
    { runIds: undefined }, { runIds: a.runIds }, { active: null }, { active: [24, 0, 0, 0] },
    { cleared: "23" }, { winner: 3 }, { winner: "0" },
    { forfeit: 1 }, { forfeit: 4 }, { forfeit: 3, winner: 1 }]) {
    assert.equal(xp.observeMatch({}, t, 11, { ...final, ...bad }), 0, JSON.stringify(bad));
    assert.deepEqual(p, before);
  }
  assert.equal(xp.observeMatch(c, t, 22, final), 0);
  assert.equal(xp.observeMatch(c, t, 11, final), 243.68);
  xp.observeMatch(c, t, 11, { ...next, matchId: 14, runIds: new Uint32Array([3, 3, 0, 0]) });
  assert.equal(p.runId, 3, "a foreign future result must not suppress the next legitimate start");
});

test("forfeit: removed quitter earns nothing; active remaining teammates and opponents keep earned waves", () => {
  for (const mine of [0, 1, 2, 3]) {
    const { c, t, p, a } = match(4, mine);
    xp.observeMatch(c, t, 11, a);
    const final = { ...end(a), a1: null, forfeit: 1, winner: 1 };
    assert.equal(xp.observeMatch(c, t, 11, final), mine === 0 ? 0 : 243.68);
    assert.equal(p.xp, mine === 0 ? 0 : 243);
  }
  const { c, t, p, a } = match();
  xp.observeMatch(c, t, 11, a);
  assert.equal(xp.observeMatch(c, t, 11, { ...end(a), forfeit: 1, winner: 1 }), 0);
  assert.equal(p.runMode, 0);
});

test("a terminal-only observation cannot be reopened by a late active frame", () => {
  const { t, c, a, p } = match();
  const before = { ...p };
  assert.equal(xp.observeMatch(c, t, 11, end(a)), 0);
  xp.observeMatch(c, t, 11, a);
  assert.deepEqual(p, before);
  a.matchId++;
  xp.observeMatch(c, t, 11, a);
  assert.equal(p.runId, 1);
});

test("live adapter never transfers an observed claim to a replacement profile or player", () => {
  const { t, c, a } = match();
  xp.observeMatch(c, t, 11, a);
  const fresh = match().t, copied = reload(t);
  xp.observeMatch(c, fresh, 11, a);
  assert.equal(fresh.duelist.runId, 0);
  assert.equal(xp.observeMatch(c, copied, 11, end(a)), 0);
  assert.equal(xp.observeMatch(c, { ...t, player: 77 }, 77, { ...end(a), a1: 77 }), 0);
  assert.equal(xp.observeMatch(c, t, 11, end(a)), 243.68);
});

test("replaying a seated lobby and its first game after another room and reload cannot pay twice", () => {
  const { t, a, c } = match();
  a.matchId = 1;
  const b = { ...a, code: 1235, runIds: new Uint32Array([2, 1, 0, 0]) };
  const waiting = { ...a, phase: lobby, matchId: 0, runIds: new Uint32Array(4) };
  function play(cache, owner, arena) {
    contact(owner.duelist, arena, 2);
    xp.observeMatch(cache, owner, 11, arena);
    xp.observeMatch(cache, owner, 11, { ...end(arena), cleared: 1 });
  }
  xp.observeMatch(c, t, 11, waiting);
  play(c, t, a);
  play(c, t, b);
  assert.deepEqual([t.duelist.xp, t.duelist.runId], [20, 2]);
  const again = reload(t), p = again.duelist, cold = {};
  contact(p, waiting, 2);
  xp.observeMatch(cold, again, 11, waiting);
  play(cold, again, a);
  assert.deepEqual([p.xp, p.runId, p.receiptCode], [20, 2, b.code]);
  // A genuine launch in A can still be observed first in battle, without a lobby.
  play({}, again, { ...a, phase: battle, matchId: 2, runIds: new Uint32Array([3, 2, 0, 0]) });
  assert.deepEqual([p.xp, p.runId, p.receiptCode], [30, 3, a.code]);
});

test("room switches and cold returns cannot re-mint retired matches with the same numeric ID", () => {
  const { t, c, a, p } = match();
  const b = { ...a, code: 1235, runIds: new Uint32Array([2, 1, 0, 0]) };
  for (const arena of [a, b]) {
    contact(p, arena, 2);
    xp.observeMatch(c, t, 11, arena);
    assert.equal(xp.observeMatch(c, t, 11, end(arena)), 243.68);
  }
  assert.equal(p.runId, 2);
  for (const cache of [c, {}]) {
    contact(p, a, 2);
    xp.observeMatch(cache, t, 11, a);
    assert.equal(p.runId, 2);
    assert.equal(xp.observeMatch(cache, t, 11, end(a)), 0);
  }
  const fresh = {}, next = { ...a, matchId: 10, runIds: new Uint32Array([3, 2, 0, 0]) };
  xp.observeMatch(fresh, t, 11, { ...a, phase: lobby });
  xp.observeMatch(fresh, t, 11, a);
  assert.equal(p.runId, 2);
  xp.observeMatch(fresh, t, 11, next);
  assert.equal(p.runId, 3);
  contact(p, b, 2);
  xp.observeMatch(fresh, t, 11, b);
  assert.equal(xp.observeMatch(fresh, t, 11, end(b)), 0);
  assert.equal(p.runId, 3);
  contact(p, a, 2);
  assert.equal(xp.observeMatch(fresh, t, 11, end(next)), 243.68);
});

test("explicit leave before contact closes only the bound live ticket without paying or re-opening", () => {
  const { c, t, a, p } = match();
  xp.observeMatch(c, t, 11, a, true);
  assert.equal(p.runId, 0);
  xp.observeMatch(c, t, 11, a);
  xp.observeMatch(c, t, 11, { ...a, matchId: a.matchId - 1 }, true);
  assert.equal(p.runMode, 3);
  xp.observeMatch(c, t, 11, a, true);
  assert.equal(p.runMode, 0);
  xp.observeMatch({}, t, 11, a);
  assert.equal(xp.observeMatch({}, t, 11, end(a)), 0);
  assert.equal(p.runId, 1);
});

test("a missed rematch terminal after a lobby cannot be claimed by replaying the build", () => {
  const { c, t, a, p } = match();
  xp.observeMatch(c, t, 11, { ...a, phase: lobby, matchId: 0 });
  xp.observeMatch(c, t, 11, end(a));
  xp.observeMatch(c, t, 11, a);
  assert.equal(p.runId, 0);
});

test("promotion, later same-mode tickets and local starts permanently supersede the original receipt", () => {
  for (const replacement of ["promote", "same-mode", "solo"]) {
    const { c, t, p, a } = match();
    xp.observeMatch(c, t, 11, a);
    if (replacement === "promote") {
      p.xp = 812;
      p.xpFraction = 500000;
      assert.ok(promote(p));
    } else if (replacement === "same-mode") assert.ok(beginRun(p, 11, "1v1"));
    else assert.ok(xp.startLocal(t, 11, create()));
    const again = reload(t), before = { ...again.duelist };
    xp.observeMatch({}, again, 11, a);
    assert.equal(xp.observeMatch({}, again, 11, end(a)), 0);
    assert.deepEqual(again.duelist, before);
    a.matchId++;
    a.runIds[0] = again.duelist.runId + 1;
    xp.observeMatch({}, again, 11, a);
    assert.equal(xp.observeMatch({}, again, 11, end(a)), 243.68);
  }
});

test("only the native owner can launch a selected Solo or Reflex court at wave one", () => {
  assert.equal(typeof xp.startLocal, "function");
  for (const mode of ["solo", "reflex"]) {
    const t = player(), p = t.duelist, s = create(mode);
    assert.equal(xp.startLocal(t, 22, s), null);
    assert.equal(xp.startLocal(null, null, s), null);
    assert.equal(xp.startLocal(t, 11, create("pvp")), null);
    assert.equal(xp.startLocal(t, 11, create(mode, 1)), null);
    assert.equal(xp.startLocal(t, 11, { ...s, wave: 2 }), null);
    assert.equal(xp.startLocal(t, 11, { ...s, phase: "lost" }), null);
    assert.equal(p.runId, 0);
    const run = xp.startLocal(t, 11, s);
    assert.deepEqual(run.ticket, { player: 11, id: 1, mode });
    assert.equal(p.runMode, mode === "solo" ? 1 : 2);
  }
});
