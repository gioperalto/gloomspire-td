import test from "node:test";
import assert from "node:assert/strict";
import { create, act, tick, payout } from "../court.js";
function advance(s, n) {
  for (let i = 0; i < n; i++) tick(s);
}
test("quarter gold is preserved across mining upgrades", () => {
  const s = create("solo");
  assert.deepEqual(
    [s.essence, s.gold, s.income, s.miners, s.speed, s.cap, s.heart],
    [175, 0, 15, 1, 1, 15, 1000],
  );
  advance(s, 20);
  assert.equal(s.gold, 2.5);
  assert.ok(act(s, "speed"));
  assert.equal(s.essence, 35);
  advance(s, 20);
  assert.equal(s.gold, 6);
  assert.equal(act(s, "hire"), false);
});
test("Apex footprint, occupied taps, evolution and refunds", () => {
  const s = create();
  s.essence = 2000;
  for (const i of [-1, 5, 54, 60, 0.5]) assert.equal(act(s, "summon", 5, i), false);
  assert.ok(act(s, "summon", 5, 46));
  for (const i of [46, 47, 52, 53]) assert.equal(act(s, "summon", 0, i), false);
  assert.ok(act(s, "evolve", 53));
  assert.equal(s.used, 10);
  assert.equal(act(s, "evolve", 46), false);
  assert.equal(act(s, "summon", 4, 0), false);
  const before = s.essence;
  assert.ok(act(s, "sell", 47));
  assert.equal(s.used, 0);
  assert.equal(s.essence - before, Math.floor((2000 - before) * 0.75));
  assert.ok(act(s, "summon", 4, 53));
});
test("capped workforce, supply and Curse income stay separate", () => {
  const s = create("reflex");
  s.essence = 10000;
  for (const [key, n] of [
    ["hire", 9],
    ["speed", 4],
  ]) {
    for (let i = 0; i < n; i++) assert.ok(act(s, key));
    assert.equal(act(s, key), false);
  }
  advance(s, 300);
  assert.equal(s.gold, 1350);
  for (let i = 0; i < 8; i++) assert.ok(act(s, "expand"));
  assert.equal(s.gold, 470);
  assert.equal(s.income, 15);
  assert.equal(s.cap, 100);
  assert.equal(act(s, "expand"), false);
  assert.ok(act(s, "curse", 3));
  assert.ok(act(s, "curse", 0));
  tick(s);
  assert.equal(s.income, 23);
  assert.equal(s.gold, 334.5);
  assert.equal(act(s, "curse", 5), false);
});
test("automatic deployment and manual Ready use the same formation", () => {
  const a = create(),
    b = create();
  for (const s of [a, b]) assert.ok(act(s, "summon", 0, 14));
  advance(a, 399);
  assert.equal(a.phase, "build");
  tick(a);
  assert.ok(act(b, "ready"));
  assert.equal(a.phase, "battle");
  assert.equal(act(a, "sell", 14), false);
  assert.deepEqual(a.army, b.army);
  assert.equal(a.allies, 1);
  assert.equal(a.army.x[0], -0.5);
  assert.equal(a.army.z[0], -2.5);
  assert.ok(a.count > 1);
});
function atBattle(wave) {
  const s = create("reflex");
  s.wave = wave - 1;
  payout(s);
  advance(s, s.left);
  assert.equal(s.phase, "battle");
  return s;
}
test("boss rotation, reflex stacking, endless scaling", () => {
  for (let w = 1; w <= 22; w++) {
    const s = atBattle(w);
    assert.ok(s.count > 0);
    assert.equal(!!s.army.boss[0], w <= 20 && w % 5 === 0);
  }
  const a = atBattle(21), b = atBattle(22);
  assert.ok(Math.abs(b.army.hp[0] / a.army.hp[0] - 1.2) < 0.001);
  const s = create("reflex");
  advance(s, 320);
  assert.ok(act(s, "curse", 0));
  assert.ok(act(s, "curse", 0));
  act(s, "ready");
  assert.equal(s.count, 5);
  assert.equal(s.queued[0], 0);
});
test("Blood Moon Totem speeds every hostile, including Brute and Knight, up to five stacks", () => {
  function roster(totems) {
    const s = create("reflex");
    act(s, "summon", 0, 2);
    s.queued.set([1, 1, 1, totems, 1, 1]);
    act(s, "ready");
    return s;
  }
  const base = roster(0);
  assert.deepEqual([...base.army.kind.slice(base.allies, base.count)], [6, 6, 6, 29, 30, 31, 33, 34]);
  for (const stacks of [1, 6]) {
    const s = roster(stacks);
    assert.equal(s.count, base.count);
    assert.equal(s.army.pace[0], base.army.pace[0]);
    for (let i = s.allies; i < s.count; i++)
      assert.equal(s.army.pace[i], Math.fround(base.army.pace[i] * 1.2 ** Math.min(5, stacks)));
  }
});
function settle(s) {
  for (let i = 0; i < 4000 && s.phase === "battle"; i++) tick(s);
  assert.notEqual(s.phase, "battle");
}
test("five wave clear pays and reforms, repeatable tick for tick", () => {
  const play = () => {
    const s = create();
    act(s, "summon", 2, 2);
    for (let w = 1; w <= 5; w++) {
      if (w === 2) act(s, "summon", 0, 3);
      if (w === 3) act(s, "summon", 1, 9);
      if (w === 4) act(s, "summon", 0, 8);
      if (w === 5) act(s, "summon", 3, 44);
      const e = s.essence;
      act(s, "ready");
      assert.equal(s.army.hp[0], s.army.max[0]);
      settle(s);
      assert.equal(s.wave, w + 1);
      assert.equal(s.grid[2], 3);
      assert.ok(s.essence >= e + 15);
      assert.equal(s.heart, 1000);
    }
    return s;
  };
  assert.deepEqual(play(), play());
});
test("an undefended gate takes time to breach, then kills the heart", () => {
  const s = create();
  act(s, "ready");
  advance(s, 100);
  assert.equal(s.heart, 1000);
  settle(s);
  assert.ok(s.heart < 1000);
  while (s.phase === "build" && s.wave < 15) {
    act(s, "ready");
    settle(s);
  }
  assert.equal(s.phase, "lost");
  assert.equal(s.heart, 0);
});
test("both campaigns can reach Overdrive using normal purchases", () => {
  for (let mode of ["solo", "reflex"]) {
    let s = create(mode);
    let order = [
      [2, 2],
      [0, 3],
      [1, 9],
      [0, 8],
      [3, 20],
      [3, 21],
      [4, 7],
      [3, 22],
      [3, 19],
      [2, 4],
      [5, 30],
      [3, 26],
      [3, 27],
      [4, 10],
      [5, 34],
      [3, 25],
      [3, 28],
      [3, 24],
      [3, 29],
      [3, 32],
      [3, 33],
      [3, 38],
      [3, 39],
    ];
    while (s.wave <= 21 && s.phase === "build") {
      if (s.wave === 21) {
        assert.equal(s.left, 100);
        advance(s, 100);
        assert.equal(s.phase, "battle");
        settle(s);
        break;
      }
      advance(s, 390);
      if (s.wave === 6) act(s, "hire");
      if (s.used >= s.cap - 10) act(s, "expand");
      if (mode === "solo") while (act(s, "curse", 0)) {}
      else if (s.wave % 2 === 1) act(s, "curse", 0);
      while (order.length && act(s, "summon", ...order[0])) order.shift();
      if (!order.length) for (let i = 0; i < 60; i++) act(s, "evolve", i);
      act(s, "ready");
      while (s.phase === "battle" && s.age < 5000) tick(s);
    }
    assert.equal(s.wave, 22, mode);
  }
});
test("AI defends against pressure but a single rat does not cancel a counterattack", () => {
  const s = create();
  s.wave = 4;
  advance(s, 320);
  act(s, "curse", 0);
  act(s, "ready");
  assert.equal(s.rival, 980);
  assert.ok(s.incoming >= 0);
  assert.equal(s.count, 7);
});
test("a gold upgrade permanently reduces leak damage without giving income", () => {
  const s = create();
  s.minted = 120 * 80;
  tick(s);
  assert.ok(act(s, "ward"));
  assert.equal(s.income, 15);
  act(s, "ready");
  settle(s);
  const t = create();
  act(t, "ready");
  settle(t);
  assert.ok(s.heart > t.heart);
});
test("ranged swings keep the strike point through target movement or a kill and retarget", () => {
  for (const lethal of [true, false]) {
    const s = create(),
      a = s.army;
    s.essence = 230;
    act(s, "summon", 3, 1);
    act(s, "ready");
    const victim = s.allies + 1,
      point = [a.x[victim], a.z[victim]];
    if (!lethal) a.hp[victim] = 100;
    tick(s);
    assert.equal(a.target[0], victim);
    assert.equal(a.hp[victim] === 0, lethal);
    for (let left = 6; left > 0; left--) {
      assert.equal(a.swing[0], left);
      assert.deepEqual([a.strikeX[0], a.strikeZ[0]], point);
      if (lethal && left < 6) assert.equal(a.target[0], s.allies);
      tick(s);
    }
    if (!lethal) assert.notDeepEqual([a.x[victim], a.z[victim]], point);
  }
});
test("Inquisitor bursts on every third strike at its normal 21-tick cadence", () => {
  const s = create("reflex"),
    a = s.army;
  s.wave = 5;
  s.essence = 350;
  act(s, "summon", 4, 2);
  act(s, "ready");
  const boss = s.allies;
  a.hp.fill(0, boss + 1);
  a.cd[0] = 200;
  a.z[0] = -5.4;
  for (const multiplier of [1, 1, 1.6, 1, 1, 1.6]) {
    const before = a.hp[0];
    tick(s);
    assert.equal(a.hp[0], Math.fround(before - a.power[boss] * multiplier));
    advance(s, 20);
  }
});
test("Stalker jumps to militia, Baron aura adds to the Tithe, Apex heals once in mist", () => {
  const s = create("reflex");
  s.wave = 4;
  act(s, "summon", 1, 59);
  act(s, "ready");
  tick(s);
  assert.equal(s.army.dash[0], 1);
  assert.ok(s.army.z[0] < -4);
  const a = create();
  a.essence = 500;
  act(a, "summon", 0, 2);
  act(a, "summon", 4, 3);
  act(a, "ready");
  a.army.hp[0] = 40;
  a.army.z[0] = -5.4;
  a.army.cd.fill(30, 1);
  tick(a);
  assert.ok(a.army.hp[0] > 43);
  const p = create();
  p.essence = 540;
  act(p, "summon", 5, 2);
  act(p, "ready");
  p.army.hp[0] = 247;
  p.army.cd[0] = 24;
  advance(p, 20);
  assert.ok(p.army.mist[0] > 0);
  advance(p, 46);
  assert.equal(p.army.mist[0], 0);
  assert.ok(p.army.hp[0] > 400);
});
test("malformed tile and transaction inputs do not mutate the treasury", () => {
  const s = create();
  const snapshot = structuredClone(s);
  for (const t of [NaN, -1, 60, 1.5, null, "3"]) assert.equal(act(s, "summon", 0, t), false);
  for (const j of [6, 99, undefined, -1, "0"]) assert.equal(act(s, "curse", j), false);
  assert.deepEqual(s, snapshot);
});
test("overdrive does not plateau after wave 140", () => {
  const s = atBattle(140), t = atBattle(141);
  assert.ok(Math.abs(t.army.power[0] / s.army.power[0] - 1.2) < 0.0001);
});
