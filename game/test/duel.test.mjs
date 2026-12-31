import test from "node:test";
import assert from "node:assert/strict";
import * as duel from "../duel.js";

function advance(game, ticks) {
  while (ticks-- > 0) duel.advance(game);
}

test("four independent builds lock together after 400 ticks and send only across the aisle", () => {
  const g = duel.match(4);
  assert.equal(duel.order(g, 0, "ready"), false);
  assert.equal(duel.order(g, 4, "hire"), false);
  assert.ok(duel.order(g, 2, "summon", 2, 15));
  assert.ok(duel.order(g, 0, "hire"));
  advance(g, 399);
  assert.ok(duel.order(g, 2, "curse", 0));
  assert.equal(duel.order(g, 2, "curse", 5), false);
  assert.deepEqual(g.lanes.map(s => [s.phase, s.left, s.essence, s.income]), [
    ["build", 1, 115, 15], ["build", 1, 175, 15], ["build", 1, 25, 17], ["build", 1, 175, 15],
  ]);
  duel.advance(g);
  assert.deepEqual(g.lanes.map(s => [s.phase, s.gold, s.count, s.allies]), [
    ["battle", 100, 3, 0], ["battle", 50, 3, 0], ["battle", 30, 4, 1], ["battle", 50, 4, 0],
  ]);
  assert.equal(g.lanes[3].army.kind[3], 29);
  assert.equal(duel.order(g, 2, "sell", 15), false);
});

function resolve(g) {
  for (let t = 0; t < 3000 && g.phase === "battle"; t++) duel.advance(g);
  assert.notEqual(g.phase, "battle");
}

test("1v1 simultaneous lethal draws, single loser awards the rival and settlement freezes", () => {
  for (const guard of [false, true]) {
    const g = duel.match(2);
    if (guard) duel.order(g, 1, "summon", 2, 2);
    g.hearts = [1, 1];
    for (const s of g.lanes) s.heart = 1;
    advance(g, 400);
    resolve(g);
    assert.equal(g.phase, "result");
    assert.equal(g.winner, guard ? 1 : 2);
    assert.deepEqual(g.hearts, [0, guard ? 1 : 0]);
    const end = structuredClone(g);
    advance(g, 20);
    assert.deepEqual(g, end);
  }
});

test("each Sovereign enrages once across lane and Sanctum hits", () => {
  const g = duel.match(4);
  for (const s of g.lanes) s.wave = g.wave = 20;
  const [left, , right] = g.lanes;
  right.essence = 540;
  assert.ok(duel.order(g, 0, "summon", 0, 2));
  assert.ok(duel.order(g, 2, "summon", 5, 2));
  advance(g, 400);

  // At the gate the Thrall triggers rage and dies; the other boss slips past mist.
  for (const {army: a} of [left, right]) {
    a.hp.fill(0, 2);
    a.hp[1] = a.max[1] / 2 + 1;
    a.z[0] = 5;
    a.z[1] = 5.6;
  }
  right.army.mist[0] = 2;
  const base = left.army.power[1], boosted = Math.fround(base * 1.55);
  advance(g, 2);
  const a = g.centers[0].army;
  assert.deepEqual([a.power[1], a.power[2]], [boosted, base]);
  // The Patriarch's splash hits both Sovereigns twice.
  for (let i = 0; i < 2; i++) {
    const before = [a.hp[1], a.hp[2]];
    for (let t = 0; t < 60 && a.hp[1] === before[0]; t++) duel.advance(g);
    assert.ok(a.hp[1] < before[0] && a.hp[2] < before[1]);
    assert.deepEqual([a.power[1], a.power[2]], [boosted, boosted]);
  }
});

test("2v2 survivors fight leaks in the Sanctum before Heart damage; income and reset once", () => {
  const g = duel.match(4);
  duel.order(g, 2, "summon", 2, 2);
  advance(g, 400);
  for (let t = 0; t < 900 && !g.centers[0]; t++) duel.advance(g);
  const c = g.centers[0];
  assert.equal(c.allies, 1);
  assert.equal(c.count, 4);
  assert.equal(g.hearts[0], 1000);
  resolve(g);
  assert.equal(g.wave, 2);
  assert.equal(g.hearts[0], 1000);
  assert.ok(g.hearts[1] < 1000);
  assert.deepEqual(g.lanes.map(s => s.heart), [1000, g.hearts[1], 1000, g.hearts[1]]);
  assert.equal(g.lanes[2].kills, 6);
  assert.equal(g.lanes[2].essence, 25 + 6 * 6 + 54 + 15);
  assert.equal(g.lanes[2].grid[2], 3);
  assert.ok(g.lanes.every(s => s.left === 400 && s.phase === "build"));
  assert.ok(g.centers.every(c => !c));
  advance(g, 400);
  assert.equal(g.lanes[2].army.hp[0], 218);
  assert.equal(g.lanes[1].count, 4);
});
