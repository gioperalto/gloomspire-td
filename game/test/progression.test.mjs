import test from "node:test";
import assert from "node:assert/strict";
import * as rules from "../progression.js";

function profile() {
  return Object.fromEntries(Object.keys(rules.profileSchema).map(key => [key, 0]));
}

test("native zero defaults start at L1 P0; only the three starters are available", () => {
  assert.ok(rules.profileSchema, "export a per-player schema");
  for (const p of [profile(), {}]) {
    assert.equal(rules.level(p), 1);
    assert.equal(rules.prestige(p), 0);
    for (let id = 0; id <= 8; id++) assert.equal(rules.unlocked(p, id), id < 3);
  }
});

const badIds = [-1, 9, 0.5, 3.5, NaN, Infinity, "0", "3", true, null, undefined, {}, [1], 1n];

test("exact XP thresholds open level gates, never prestige gates or malformed IDs", () => {
  const p = profile();
  for (const [id, target, cost] of [[3, 10, 100], [4, 20, 250], [5, 30, 475]]) {
    p.xp = cost - 1;
    assert.equal(rules.level(p), target - 1);
    assert.equal(rules.unlocked(p, id), false);
    p.xp++;
    assert.equal(rules.level(p), target);
    assert.equal(rules.unlocked(p, id), true);
  }
  p.xp = 0xffffffff;
  assert.equal(rules.level(p), 40);
  for (const id of [6, 7, 8, ...badIds]) assert.equal(rules.unlocked(p, id), false);
  for (const id of badIds) assert.equal(rules.requirement(id), "Unavailable");
  assert.deepEqual(Array.from({ length: 9 }, (_, id) => rules.requirement(id)), [
    "Level 1", "Level 1", "Level 1", "Level 10", "Level 20", "Level 30", "Prestige 1", "Prestige 3", "Prestige 2",
  ]);
});

const cap = 812.5;
function atXP(amount) {
  const xp = Math.floor(amount);
  return { xp, xpFraction: Math.round((amount - xp) * 1000000) };
}

test("account levels stay monotone across the four 1.5× brackets", () => {
  const p = profile();
  const levels = [];
  for (p.xp = 0; p.xp <= Math.ceil(cap); p.xp++) {
    const current = rules.level(p);
    if (levels.at(-1) !== current) levels.push(current);
  }
  assert.deepEqual(levels, Array.from({length: 40}, (_, i) => i + 1));
  for (const [xp, expected] of [[95,9], [100,10], [175,15], [250,20], [362.5,25], [475,30], [643.75,35], [812.5,40]])
    assert.equal(rules.level(atXP(xp)), expected);
});

test("only voluntary L40 prestige resets XP and temporary gates; permanent rewards stop at P3", () => {
  const p = profile();
  for (let rank = 0; rank <= 3; rank++) {
    assert.equal(rules.level(p), 1);
    assert.equal(rules.prestige(p), rank);
    assert.equal(rules.hasCrest(p), rank >= 2);
    for (const id of [0, 1, 2]) assert.ok(rules.unlocked(p, id));
    for (const id of [3, 4, 5]) assert.ok(!rules.unlocked(p, id));
    assert.equal(rules.unlocked(p, 6), rank >= 1);
    assert.equal(rules.unlocked(p, 8), rank >= 2);
    assert.equal(rules.unlocked(p, 7), rank >= 3);
    Object.assign(p, atXP(cap - 0.000001));
    assert.equal(rules.level(p), 39);
    assert.equal(rules.promote(p), false);
    assert.equal(rules.experience(reload(p)), cap - 0.000001);
    p.xpFraction++;
    assert.equal(rules.level(p), 40);
    assert.equal(rules.prestige(p), rank);
    assert.equal(rules.promote(p), rank < 3);
    assert.equal(rules.promote(p), false);
  }
  assert.equal(rules.prestige(p), 3);
  assert.equal(rules.experience(reload(p)), cap);
});

test("corrupt profile fields cannot create unlocks or non-integer levels", () => {
  for (const value of [-1, 2.5, Infinity, NaN, "3900", true, 2 ** 32]) {
    const p = { xp: value, prestige: value };
    assert.equal(rules.level(p), 1);
    assert.equal(rules.prestige(p), 0);
    assert.equal(rules.unlocked(p, 8), false);
    assert.equal(rules.promote(p), false);
  }
  assert.equal(rules.prestige({ prestige: 4 }), 0);
});

test("Custom accepts one unlocked source per tier, including repeats; it is never a source", () => {
  const p = profile(), repeats = [2, 2, 2, 2, 2, 2];
  assert.ok(rules.validBuild(p, 0));
  assert.ok(!rules.validBuild(p, 3));
  assert.ok(!rules.validBuild(p, 8, repeats));
  p.prestige = 2;
  assert.ok(rules.validBuild(p, 8, repeats));
  assert.ok(rules.validBuild(p, 8, [1, 2, 0, 6, 6, 0]));
  for (const source of [3, 4, 5, 7, 8, ...badIds]) {
    for (let tier = 0; tier < 6; tier++) {
      const picks = repeats.slice();
      picks[tier] = source;
      assert.equal(rules.validBuild(p, 8, picks), false);
    }
  }
  p.prestige = 3;
  Object.assign(p, atXP(cap));
  assert.ok(rules.validBuild(p, 8, [2, 3, 4, 5, 6, 7]));
  for (const id of badIds) assert.equal(rules.validBuild(p, id, repeats), false);
  for (const picks of [null, undefined, {}, "000000", { length: 6 }, Array(6), [1, 2, , 3, 4, 5],
    repeats.slice(1), [...repeats, 1], [0, 1, 2, 3, 4, 8]]) assert.equal(rules.validBuild(p, 8, picks), false);
});

// Persist only declared fields, at their native widths, across a fresh object
// boundary. No user data, browser storage, or module state participates.
function reload(p) {
  const copy = {};
  for (const [key, type] of Object.entries(rules.profileSchema)) {
    const T = { u8: Uint8Array, u16: Uint16Array, u32: Uint32Array }[type];
    copy[key] = new T([p[key]])[0];
    assert.equal(copy[key], p[key], key);
  }
  return JSON.parse(JSON.stringify(copy));
}

test("choosing is atomic; saved Custom survives switching and profile reload without aliasing", () => {
  let p = profile();
  const picks = [6, 1, 0, 2, 1, 6];
  assert.equal(rules.choose(p, 8, picks), false);
  assert.deepEqual(rules.selected(p), { id: 0, picks: null });
  p.prestige = 2;
  assert.equal(rules.customPicks(p), null);
  assert.ok(rules.choose(p, 8, picks));
  picks[0] = 0;
  rules.selected(p).picks[5] = 0;
  p = reload(p);
  assert.deepEqual(rules.selected(p), { id: 8, picks: [6, 1, 0, 2, 1, 6] });
  const saved = { ...p };
  assert.equal(rules.choose(p, 8, [1, 2, 3, 4, 5, 6]), false);
  assert.equal(rules.choose(p, 7), false);
  assert.deepEqual(p, saved);
  assert.ok(rules.choose(p, 1));
  assert.deepEqual(rules.selected(reload(p)), { id: 1, picks: null });
  assert.deepEqual(rules.customPicks(reload(p)), [6, 1, 0, 2, 1, 6]);
  for (const id of [0, 7]) {
    p.prestige = 3;
    const all = Array(6).fill(id);
    assert.ok(rules.choose(p, 8, all));
    assert.deepEqual(rules.customPicks(reload(p)), all);
  }
});

test("promotion deselects newly locked courts and stale Custom, not permanent selections", () => {
  const picks = [0, 1, 2, 3, 4, 5];
  for (const id of [3, 4, 5, 6, 8]) {
    const p = { ...profile(), ...atXP(cap), prestige: 2 };
    assert.ok(rules.choose(p, id, picks));
    const before = reload(p);
    assert.ok(rules.promote(p));
    assert.deepEqual(rules.selected(reload(p)), { id: id === 6 ? 6 : 0, picks: null });
    assert.equal(rules.validBuild(p, 8, picks), false);
    assert.equal(rules.customPicks(p), null);
    if (id !== 6) assert.equal(rules.selected({ ...before, xp: 0 }), null);
  }
  const p = { ...profile(), ...atXP(cap), prestige: 2 };
  assert.ok(rules.choose(p, 8, Array(6).fill(6)));
  assert.ok(rules.promote(p));
  assert.deepEqual(rules.selected(reload(p)), { id: 8, picks: Array(6).fill(6) });
  assert.equal(rules.selected({ ...p, custom: 0xffffffff }), null);
});

const modes = ["solo", "reflex", "1v1", "2v2"];
const loss = { outcome: "loss", waves: 6, active: 4 };

test("every cleared wave pays 5 XP, compounded from wave 21; PvP doubles the entire payout", () => {
  for (const mode of modes) {
    const local = mode === "solo" || mode === "reflex";
    const multiplier = local ? 1 : 2;
    for (const [waves, total] of [[1,5], [6,30], [19,95], [20,100], [21,106], [22,113.2], [23,121.84], [24,132.208]]) {
      const terminal = { ...loss, waves, active: 1 };
      assert.equal(rules.reward(mode, terminal), total * multiplier, `${mode} wave ${waves}`);
      assert.equal(rules.reward(mode, { ...terminal, outcome: "win" }), local && waves < 20 ? 0 : total * multiplier);
      assert.equal(rules.reward(mode, { ...terminal, outcome: "draw" }), local ? 0 : total * 2);
    }
  }
});

test("PvP doubles the same fixed-point reward through deep Overdrive, up to the cap", () => {
  for (let waves = 1; waves <= 50; waves++) {
    const end = { ...loss, waves, active: 1 };
    const solo = rules.reward("solo", end);
    assert.equal(rules.reward("reflex", end), solo);
    for (const mode of ["1v1", "2v2"]) assert.equal(rules.reward(mode, end), Math.min(cap, solo * 2));
  }
});

test("eight solo clears leave 12.5 XP to Prestige; the next three waves reach the cap", () => {
  let p = profile();
  for (let run = 1; run <= 8; run++) {
    const ticket = rules.beginRun(p, 42, "solo");
    assert.equal(rules.settle(p, 42, ticket, { ...loss, waves: 20 }), 100);
    p = reload(p);
    assert.equal(p.xp, run * 100);
    for (const [id, threshold] of [[3,1], [4,3], [5,5]]) assert.equal(rules.unlocked(p, id), run >= threshold);
    assert.equal(rules.promote(p), false);
  }
  const ticket = rules.beginRun(p, 42, "solo");
  assert.equal(rules.settle(p, 42, ticket, { ...loss, waves: 3, active: 1 }), 12.5);
  p = reload(p);
  assert.equal(rules.experience(p), cap);
  assert.ok(rules.promote(p));
  assert.equal(rules.level(p), 1);
  assert.equal(rules.experience(reload(p)), 0);
});

test("the last fractional XP field cannot overshoot the Prestige cap", () => {
  assert.equal(rules.experience({ xp: 812, xpFraction: 999999 }), cap);
  const p = { ...profile(), ...atXP(cap - 0.000001) };
  const ticket = rules.beginRun(p, 9, "2v2");
  assert.equal(rules.settle(p, 9, ticket, loss), 0.000001);
  assert.equal(rules.experience(reload(p)), cap);
});

test("no pay for quits, idle lanes, malformed receipts or unsupported modes; cap long runs", () => {
  for (const mode of modes) {
    assert.equal(rules.reward(mode, { ...loss, outcome: "quit" }), 0);
    assert.equal(rules.reward(mode, { ...loss, active: 0 }), 0);
    assert.equal(rules.reward(mode, { outcome: "loss", waves: 0, active: 0 }), 0);
    for (const n of [NaN, -1, Infinity, "3", 3.2, null, undefined, 2 ** 32]) {
      assert.equal(rules.reward(mode, { ...loss, waves: n }), 0);
      assert.equal(rules.reward(mode, { ...loss, active: n }), 0);
    }
    for (const result of [null, {}, { ...loss, waves: 3 }, { ...loss, outcome: "playing" }]) {
      assert.equal(rules.reward(mode, result), 0);
    }
    assert.equal(rules.reward(mode, { ...loss, waves: 0xffffffff }), cap);
  }
  for (const mode of [null, "pvp", "other", ["1v1"], "toString"]) assert.equal(rules.reward(mode, loss), 0);
  assert.equal(rules.reward("solo", { ...loss, outcome: "draw" }), 0);
});

test("fractional Overdrive XP survives reloads and advances whole levels without double grants", () => {
  let p = profile();
  for (const [mode, waves, amount, total] of [["solo",23,121.84,121.84], ["reflex",22,113.2,235.04],
    ["1v1",23,243.68,478.72], ["2v2",22,226.4,705.12]]) {
    const ticket = rules.beginRun(p, 1, mode), end = { ...loss, waves };
    assert.equal(rules.settle(p, 1, ticket, end), amount);
    p = reload(p);
    assert.equal(rules.settle(p, 1, ticket, end), 0);
    assert.equal(rules.experience(p), total);
  }
  assert.equal(rules.level(p), 36);
  const ticket = rules.beginRun(p, 1, "solo");
  assert.equal(rules.settle(p, 1, ticket, { ...loss, waves: 200 }), 107.38);
  assert.equal(rules.experience(reload(p)), cap);
  assert.ok(rules.promote(p));
  assert.equal(rules.experience(reload(p)), 0);
});

test("only the issuing player can settle, even with equal IDs and fresh profile objects", () => {
  const a = profile(), b = profile();
  a.prestige = 2;
  assert.ok(rules.choose(a, 8, [6, 6, 6, 6, 6, 6]));
  const first = rules.beginRun(a, 11, "2v2"), second = rules.beginRun(b, 22, "2v2");
  assert.equal(first.id, second.id);
  const again = reload(a), ticket = structuredClone(first);
  const win = { ...loss, outcome: "win" };
  assert.equal(rules.settle(b, 22, ticket, win), 0);
  assert.equal(rules.settle(again, 11, second, loss), 0);
  assert.equal(rules.settle(again, 11, ticket, win), 60);
  assert.equal(rules.settle(again, 11, ticket, win), 0);
  const rejoined = reload(again);
  assert.equal(rules.settle(rejoined, 11, first, win), 0);
  assert.equal(rejoined.xp, 60);
  assert.equal(rules.selected(rejoined).id, 8);
  assert.equal(b.xp, 0);
  assert.equal(rules.selected(b).id, 0);
  assert.equal(rules.settle(b, 22, second, loss), 60);
  assert.equal(reload(b).xp, 60);
});

test("new runs supersede old ones; ignore wrong-mode, future, duplicate and out-of-order receipts", () => {
  const p = profile();
  const old = rules.beginRun(p, 5, "reflex"), current = rules.beginRun(p, 5, "reflex");
  assert.ok(current.id > old.id);
  const before = { ...p };
  for (const ticket of [old, { ...current, id: current.id + 1 }, { ...current, mode: "solo" },
    { ...current, id: String(current.id) }, null]) assert.equal(rules.settle(p, 5, ticket, loss), 0);
  assert.deepEqual(p, before);
  assert.equal(rules.settle(p, 5, current, loss), 30);
  assert.equal(rules.settle(p, 5, old, loss), 0);
  for (const mode of modes) {
    const ticket = rules.beginRun(p, 5, mode);
    assert.equal(rules.settle(p, 5, ticket, loss), mode === "solo" || mode === "reflex" ? 30 : 60);
    assert.equal(rules.settle(p, 5, ticket, loss), 0);
  }
  assert.equal(p.xp, 30 + 2 * 30 + 2 * 60);
});

test("invalid starts cannot overwrite a live ticket, wrap u32 or reopen a retired ID", () => {
  const p = profile();
  p.runId = 0xfffffffe;
  for (const mode of ["", "pvp", "other", null, ["solo"]]) assert.equal(rules.beginRun(p, 1, mode), null);
  assert.equal(rules.beginRun(p, null, "solo"), null);
  assert.equal(rules.beginRun({ ...p, chosenClass: 8 }, 1, "solo"), null);
  const last = rules.beginRun(p, 1, "solo");
  assert.equal(last.id, 0xffffffff);
  assert.equal(rules.beginRun(p, 1, "1v1"), null);
  assert.equal(rules.settle(p, 1, last, loss), 30);
  assert.equal(rules.settle(reload(p), 1, last, loss), 0);
  assert.equal(rules.beginRun(p, 1, "solo"), null);
});

test("only valid terminal receipts consume tickets, including quits and idle outcomes", () => {
  for (const terminal of [{ outcome: "quit" }, { ...loss, active: 0 }]) {
    const p = profile(), ticket = rules.beginRun(p, 7, "solo");
    const before = { ...p };
    for (const partial of [null, {}, { ...loss, outcome: "build" }, { ...loss, waves: "6" },
      { ...loss, active: 7 }, { ...loss, outcome: "win" }]) {
      assert.equal(rules.settle(p, 7, ticket, partial), 0);
      assert.deepEqual(p, before);
    }
    assert.equal(rules.settle(p, 7, ticket, terminal), 0);
    assert.equal(rules.settle(reload(p), 7, ticket, loss), 0);
    assert.equal(p.xp, 0);
  }
});

test("XP saturates without promoting; no overflow, pending or settled grants cross a reset", () => {
  let p = { ...profile(), ...atXP(cap - 3) };
  const final = rules.beginRun(p, 23, "solo");
  assert.equal(rules.settle(p, 23, final, loss), 3);
  p = reload(p);
  assert.equal(rules.experience(reload(p)), cap);
  assert.equal(rules.level(p), 40);
  assert.equal(rules.prestige(p), 0);
  const capped = rules.beginRun(p, 23, "solo");
  assert.equal(rules.settle(p, 23, capped, loss), 0);
  const pending = rules.beginRun(p, 23, "solo");
  assert.ok(rules.promote(p));
  p = reload(p);
  for (const t of [final, capped, pending]) assert.equal(rules.settle(p, 23, t, loss), 0);
  assert.equal(p.xp, 0);
  const next = rules.beginRun(p, 23, "solo");
  assert.ok(next.id > pending.id);
  assert.equal(rules.settle(p, 23, final, loss), 0);
  assert.equal(rules.settle(p, 23, next, loss), 30);
});

test("missing owner and malformed persisted IDs fail closed even on matching receipts", () => {
  const p = profile(), ticket = rules.beginRun(p, 12, "1v1");
  assert.equal(rules.settle(p, null, { ...ticket, player: null }, loss), 0);
  for (const id of [0, -1, 1.5, "1", undefined, 2 ** 32]) {
    assert.equal(rules.settle({ ...p, runId: id }, 12, { ...ticket, id }, loss), 0);
  }
  assert.equal(rules.settle(p, 12, ticket, loss), 60);
});

test('banked Goblin XP survives reload, death, and duplicate observations without a wave multiplier', () => {
  let p = profile(); p.xp=95; p.xpFraction=500000;
  assert.equal(typeof rules.startShift,'function');
  const t=rules.startShift(p,7,42);
  assert.ok(t);
  assert.equal(rules.creditShift(p,8,t,35),0);
  assert.equal(rules.creditShift(p,7,{...t,nonce:41},35),0);
  assert.equal(rules.creditShift(p,7,t,5),5);
  assert.equal(rules.unlocked(p,3),true);
  p=reload(p);
  for (const bad of [5,4,-1,NaN,0.5,2**32]) assert.equal(rules.creditShift(p,7,t,bad),0);
  assert.equal(rules.creditShift(p,7,t,35,true),30);
  assert.equal(rules.experience(p),130.5);
  assert.equal(rules.creditShift(p,7,t,45,true),0);
  assert.equal(p.runMode,0);
  const next=rules.startShift(p,7,43);
  assert.equal(rules.creditShift(p,7,t,70,true),0);
  assert.equal(rules.creditShift(p,7,next,0,true),0);
  assert.equal(rules.experience(p),130.5);
  assert.equal(rules.reward('goblin',{outcome:'win',active:1,waves:20}),0);
});
test('a shift cannot trample an active PvP ticket or mint past Prestige', () => {
  const p=profile(); p.xp=812; p.xpFraction=250000;
  const t=rules.beginRun(p,1,'2v2');
  assert.equal(rules.startShift(p,1,1),null);
  rules.settle(p,1,t,{outcome:'quit'});
  const mine=rules.startShift(p,1,3);
  assert.equal(rules.creditShift(p,1,mine,40),.25);
  assert.equal(rules.creditShift(p,1,mine,60,true),0);
  assert.equal(rules.promote(p),true);
  assert.equal(rules.creditShift(p,1,mine,100),0);
  assert.equal(rules.experience(p),0);
});
