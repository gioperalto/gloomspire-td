import test from "node:test";
import assert from "node:assert/strict";
import * as court from "../court.js";
import { match, advance } from "../duel.js";
const { act, create, tick } = court;

test("each court resolves its own six purchases, evolutions and refunds", async () => {
  const lanes = Array.from({ length: 9 }, (_, b) => create("reflex", b, [7, 6, 5, 4, 3, 2]));
  assert.deepEqual(lanes.map(s => s.builder), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  const { builders } = await import("../roster.js");
  assert.equal(builders.length, 9);
  for (const field of ["names", "evolved", "costs"]) assert.deepEqual(lanes[0][field], court[field]);
  assert.deepEqual(lanes[1].costs, [45, 90, 155, 235, 360, 550]);
  assert.deepEqual(lanes[2].costs, [50, 95, 155, 240, 365, 560]);
  for (const s of lanes) {
    const b = s.builder, info = builders[b];
    assert.ok(info.name && info.description && info.passive);
    assert.deepEqual([...s.picks], b === 8 ? [7, 6, 5, 4, 3, 2] : Array(6).fill(b));
    for (let t = 0; t < 6; t++) {
      const src = builders[s.picks[t]];
      for (const key of ["names", "evolved", "costs"]) {
        assert.ok(s[key][t]);
        assert.equal(s[key][t], src[key][t]);
      }
      const price = s.costs[t];
      s.essence = price - 1;
      assert.equal(act(s, "summon", t, 0), false);
      s.essence = 2 * price;
      assert.ok(act(s, "summon", t, 0));
      assert.equal(s.essence, price);
      assert.ok(act(s, "evolve", 0));
      assert.equal(s.essence, 0);
      assert.ok(act(s, "sell", 0));
      assert.equal(s.essence, Math.floor(1.5 * price));
    }
  }
  assert.equal(create("solo", -1).builder, 0);
  assert.deepEqual([...create("solo", 8, [8, 2.5, "2", 4]).picks], [0, 0, 0, 4, 0, 0]);
});
// Deploy through the actual treasury. Pin only local geometry and enemy bulk for single-hit probes.
function board(builder, units, picks = [], wave = 1) {
  const s = create("reflex", builder, picks);
  s.wave = wave;
  s.essence = 20000;
  s.cap = court.maxSupply;
  for (const [t, cell, rank] of units) {
    assert.ok(act(s, "summon", t, cell));
    if (rank) assert.ok(act(s, "evolve", cell));
  }
  return s;
}
function fight(...args) {
  const s = board(...args);
  assert.ok(act(s, "ready"));
  const a = s.army;
  a.x.fill(0);
  a.z.fill(0);
  a.z.fill(-0.6, s.allies);
  a.hp.fill(10000, s.allies);
  a.max.fill(10000, s.allies);
  a.cd.fill(1000, s.allies);
  return s;
}
function ticks(s, n) { while (n-- > 0) tick(s); }

test("Custom keeps Vampire skills without Tithe healing or captain haste", () => {
  for (const id of [0, 8]) {
    const s = fight(id, [[0, 2], [1, 3]], [], 5), a = s.army;
    a.range[3] = 3;
    a.hp[0] = 50;
    a.hp[2] = 1;
    tick(s);
    assert.equal(a.hp[0] > 50, id === 0);
    assert.equal(s.haste > 0, id === 0);
    assert.equal(a.dash[1], 1);
    assert.equal(s.kills, 1);
    assert.equal(s.bounty, 35);
  }
});
test("Deep profits only from completed 100 gold sends; no friendly healing, even from an ally", () => {
  function sent(n, id = 7) {
    const s = board(id, [[0, 2]], [7]);
    s.cap = court.initialSupply;
    s.gold = 40 + n * 20;
    s.minted = s.gold * 80;
    assert.ok(act(s, "expand"));
    for (let i = 0; i < n; i++) assert.ok(act(s, "curse", 0));
    assert.equal(act(s, "curse", 0), false);
    assert.equal(s.curseSpent, id === 7 ? 20 * n : 0);
    assert.equal(s.gold, 0);
    act(s, "ready");
    return s;
  }
  const none = sent(0), few = sent(4), full = sent(10);
  assert.equal(few.army.power[0], none.army.power[0]);
  assert.equal(full.army.power[0], Math.fround(none.army.power[0] * 1.04));
  assert.equal(full.army.period[0], Math.fround(none.army.period[0] / 1.02));
  assert.equal(sent(10, 8).army.power[0], none.army.power[0]);
  for (const faction of [7, 8]) {
    const s = fight(8, [[0, 0], [3, 1]], [7, 0, 0, 0]);
    s.army.faction[0] = faction;
    s.army.hp[0] = 10;
    tick(s);
    assert.equal(s.army.hp[0] === 10, faction === 7);
  }
});
test("Deep apex wave reaches the rear on each sixth second, even during recovery", () => {
  const s = fight(7, [[5, 2]]), a = s.army;
  a.cd[0] = 400;
  a.z[3] = -16;
  a.pace.fill(0);
  for (let n = 0; n < 2; n++) {
    const before = [...a.hp.slice(1, 4)];
    ticks(s, 119);
    assert.deepEqual([...a.hp.slice(1, 4)], before);
    tick(s);
    assert.ok(before.every((v, j) => a.hp[j+1] < v));
  }
  assert.equal(a.mist[0], 0);
});
test("Deep role attacks: anchor, finish, disorient and sweep", () => {
  for (let t = 0; t < 5; t++) {
    const s = fight(7, [[t, 2]]), a = s.army;
    a.hp[1] = 3000;
    tick(s);
    if (t === 0) assert.ok(a.armor[0] > 0);
    if (t === 1) assert.ok(a.hp[1] < 3000 - a.power[0]);
    if (t === 2) assert.ok(a.slow[1] > 0);
    if (t >= 3) assert.ok(a.hp[2] < a.max[2]);
  }
});
test("Lycan epochs run for 160 ticks, evasion is deterministic, feral cleaves faster", () => {
  const s = fight(1, [[4, 0]]), a = s.army;
  a.cd[0] = 200;
  a.power[1] = 10;
  for (let i = 0; i < 5; i++) {
    a.cd[1] = 0;
    tick(s);
  }
  // 40% evasion and 40% armor
  assert.equal(a.hp[0], a.max[0] - 18);
  a.cd[1] = 1000;
  ticks(s, 155);
  a.x.fill(0);
  assert.equal(a.hp[2], a.max[2]);
  a.cd[0] = 0;
  a.cd[1] = 0;
  a.slow[0] = a.stun[0] = 20;
  tick(s);
  assert.equal(a.hp[0], a.max[0] - 28);
  assert.equal(a.hp[2], a.max[2] - a.power[0] * 0.5);
  const cd = a.cd[0];
  tick(s);
  assert.equal(cd - a.cd[0], 1.5);
  ticks(s, 158);
  a.cd[0] = 30;
  tick(s);
  assert.equal(a.cd[0], 29);
});
test("Alpha howl locks nearby allies even on a Custom board and grants drain", () => {
  const s = board(8, [[5, 0], [0, 2], [0, 39]], [0, 0, 0, 0, 0, 1]);
  act(s, "ready");
  const a = s.army;
  a.hp[1] = 10;
  a.cd.fill(500);
  a.cd[1] = 0;
  a.x[3] = a.x[1];
  a.z[3] = a.z[1];
  a.hp.fill(20000, 3);
  tick(s);
  assert.equal(a.hp[1], Math.fround(10 + a.power[1] * 0.2));
  assert.deepEqual([...a.feral.slice(0, 3)], [1, 1, 0]);
  ticks(s, 320);
  assert.deepEqual([...a.feral.slice(0, 3)], [1, 1, 0]);
});
test("Alpha howl preserves a Custom Gargoyle's stronger dive splash", () => {
  for (const alpha of [false, true]) {
    const units = alpha ? [[2, 0], [5, 1]] : [[2, 0]];
    const s = fight(8, units, [0, 0, 2, 0, 0, 1]), a = s.army, j = s.allies;
    if (alpha) a.cd[1] = 100;
    a.hp.fill(100, j);
    tick(s);
    assert.equal(!!a.howl[0], alpha);
    assert.equal(a.hp[j], 100 - 36);
    assert.equal(a.hp[j + 1], Math.fround(100 - 28.8));
  }
});

test("Lycan net opens from range, paired wolves flank and strikes shred armor", () => {
  const s = fight(1, [[0, 0]]), a = s.army;
  a.z[0] = 3;
  tick(s);
  const j = a.target[0], z = a.z[j];
  assert.ok(a.root?.[j] > 0);
  assert.ok(a.range[0] < 1.1);
  ticks(s, 10);
  assert.equal(a.z[j], z);
  assert.ok(a.z[0] < 3);
  const pack = fight(1, [[1, 0], [1, 1]]);
  tick(pack);
  assert.ok(pack.army.hp[2] < 10000 - 2 * pack.army.power[0]);
  const solo = fight(1, [[1, 1]]);
  tick(solo);
  assert.equal(solo.army.hp[1], 10000 - solo.army.power[0]);
  const shred = fight(1, [[3, 2]]);
  tick(shred);
  assert.ok(shred.army.armor[1] < 0);
});
test("bleed stacks on hits, can finish after the mauler dies, and pays once", () => {
  const s = fight(1, [[2, 0]]), a = s.army;
  tick(s);
  a.cd[0] = 100;
  const hp = a.hp[1];
  ticks(s, 10);
  const dot = hp - a.hp[1];
  assert.ok(dot > 0);
  a.cd[0] = 0;
  tick(s);
  const second = a.hp[1];
  ticks(s, 10);
  assert.ok(second - a.hp[1] > dot);
  a.hp[0] = 0;
  a.hp[1] = 1;
  ticks(s, 20);
  assert.equal(a.hp[1], 0);
  assert.deepEqual([s.kills, s.bounty], [1, 6]);
});
test("mixed Ravagers stack bleed up to the strongest cap regardless of hit order", () => {
  for (const [ranks, expected] of [
    [[1, 1, 1, 0], 27.336], [[0, 1, 1, 1], 27.336],
    [[1, 0, 0, 0, 0, 0, 0], 32.232], [[0, 0, 0, 0, 0, 0, 1], 32.232],
    [[0, 0, 0, 0, 0, 0], 20.4], [[1, 1, 1, 1, 1, 1, 1, 1, 0], 54.264],
  ]) {
    const s = fight(1, ranks.map((rank, i) => [2, i, rank])), a = s.army, j = s.allies;
    a.pace.fill(0);
    tick(s);
    assert.equal(a.wound[j], Math.fround(expected), `wound for ${ranks}`);
    const before = a.hp[j];
    a.cd.fill(100);
    ticks(s, 9);
    assert.equal(a.hp[j], Math.fround(before - expected));
    ticks(s, 40);
    a.cd[ranks.indexOf(0)] = 0;
    tick(s);
    assert.equal(a.wound[j], Math.fround(4.08));
  }
});

test("Gargoyle reduces early damage only, reflects only melee and never steals life", () => {
  for (const [id, reach] of [[2, 1], [2, 3], [8, 1]]) {
    const s = fight(id, [[0, 2]], [2]), a = s.army;
    assert.ok(a.max[0] > 150);
    a.hp[0] = 150;
    a.cd[0] = 300;
    a.range[1] = reach;
    a.power[1] = 20;
    ticks(s, 79);
    for (const n of [80, 81]) {
      const before = a.hp[0], enemy = a.hp[1];
      a.cd[1] = 0;
      tick(s);
      assert.equal(before - a.hp[0], id === 2 && n === 80 ? 10 : 20);
      assert.equal(enemy - a.hp[1], id === 2 && reach === 1 ? 4 : 0);
    }
  }
});
test("Gargoyle dive takes the largest cluster, screech delays attacks, artillery stays put", () => {
  const s = fight(2, [[2, 0]]), a = s.army;
  a.z[2] = a.z[3] = -5;
  tick(s);
  assert.ok(a.z[0] < -4);
  assert.equal(a.hp[1], 10000);
  assert.ok(a.hp[2] < 10000 && a.hp[3] < 10000);
  assert.ok(a.stun[2] && a.stun[3]);
  const scream = fight(2, [[1, 0]]);
  tick(scream);
  assert.ok(scream.army.cd[1] > 999);
  const gun = fight(2, [[3, 0]]);
  gun.army.z[0] = 5;
  tick(gun);
  assert.equal(gun.army.z[0], 5);
  assert.ok(gun.army.hp[2] < 10000);
});
for (const [name, id, tier, duration] of [["Cherub", 2, 1, 50], ["Deep", 7, 2, 45]]) {
  test(`${name} slows recovery through turn ${duration} but not the next`, () => {
    const s = fight(id, [[tier, 0, 1]]), a = s.army;
    tick(s);
    a.cd[0] = 100;
    ticks(s, duration - 2);
    assert.equal(a.slow[1], 1);
    const before = a.cd[1];
    tick(s);
    assert.equal(a.cd[1], Math.fround(before - 0.7));
    assert.equal(a.slow[1], 0);
    tick(s);
    assert.equal(a.cd[1], Math.fround(before - 0.7) - 1);
  });
  test(`${name} mixed ranks keep the longer slow in either attack order`, () => {
    for (const first of [1, 0]) {
      const s = fight(id, [[tier, 0, first], [tier, 1, 1 - first]]), a = s.army;
      tick(s);
      assert.equal(a.slow[2], duration - 1);
      a.cd[first] = 0; // Only the weaker unit refreshes on the next tick.
      tick(s);
      assert.equal(a.slow[2], duration - 2);
    }
  });
}

test("Gargoyle protector splits front damage; bell stuns its entire row every fourth swing", () => {
  const s = fight(2, [[0, 0], [4, 1]]), a = s.army;
  a.power[2] = 40;
  a.cd[2] = 0;
  tick(s);
  assert.ok(a.hp[1] < a.max[1]);
  assert.ok(a.hp[0] > a.max[0] - 20);
  assert.equal(a.max[0] + a.max[1] - a.hp[0] - a.hp[1], 20);
  const bell = fight(2, [[5, 2]]), b = bell.army;
  b.x[2] = 2.8;
  b.z[3] = -3;
  b.pace.fill(0);
  for (let n = 1; n <= 8; n++) {
    const before = b.hp[2];
    tick(bell);
    assert.equal(b.hp[2] < before, n % 4 === 0);
    assert.equal(b.stun[2] > 0, n % 4 === 0);
    assert.equal(b.hp[3], 10000);
    ticks(bell, b.period[0] - 1);
  }
});
test("Flesh front and rear grafts snapshot donor stats once per wave and reset on sale", () => {
  const s = board(5, [[0, 0], [4, 5], [2, 10], [1, 4]]);
  const plain = board(8, [[0, 0], [4, 5], [2, 10], [1, 4]], [5, 5, 5, 5, 5, 5]);
  for (const lane of [s, plain]) act(lane, "ready");
  const a = s.army, b = plain.army;
  assert.ok(a.max[0] > b.max[0]);
  assert.ok(a.power[2] > b.power[2]);
  assert.equal(a.max[1], b.max[1]);
  for (const key of ["graftHp", "graftPower", "feasts"]) {
    assert.ok(s[key] instanceof Uint32Array);
    assert.equal(s[key].length, 40);
  }
  const hp = Math.floor(b.max[2] / 10), power = Math.floor(b.power[3] / 10);
  assert.equal(a.max[0], b.max[0] + hp);
  assert.equal(a.power[2], b.power[2] + power);
  ticks(s, 300);
  assert.equal(s.phase, "build");
  assert.ok(act(s, "ready"));
  assert.equal(s.graftHp[0], 2 * hp);
  assert.equal(s.graftPower[5], 2 * power);
  ticks(s, 300);
  assert.ok(act(s, "sell", 0));
  assert.ok(act(s, "sell", 5));
  assert.equal(s.graftHp[0], 0);
  assert.equal(s.graftPower[5], 0);
});
test("Flesh apex eats adjacent T1 only, frees supply and carries its growth until sold", () => {
  for (const id of [5, 8]) {
    const s = board(id, [[5, 0], [0, 2], [0, 4], [1, 7]], [0, 0, 0, 0, 0, 5]);
    const cash = s.essence;
    act(s, "ready");
    assert.equal(s.feasts[0], 1);
    assert.equal(s.grid[2], 0);
    assert.equal(s.grid[4], 5);
    assert.equal(s.grid[7], 8);
    assert.equal(s.used, 13);
    assert.equal(s.allies, 3);
    assert.equal(s.essence, cash);
    const a = s.army;
    const hp = a.max[0], power = a.power[0];
    const plain = fight(5, [[5, 0]]);
    assert.ok(hp > plain.army.max[0] && power > plain.army.power[0]);
    a.x.fill(0); a.z.fill(0); a.cd.fill(100, 1);
    tick(s);
    assert.equal(s.kills, 3);
    assert.ok(act(s, "ready"));
    assert.deepEqual([a.max[0], a.power[0]], [hp, power]);
    ticks(s, 250);
    assert.ok(act(s, "sell", 6));
    assert.equal(s.feasts[0], 0);
  }
});
test("Flesh contact, pursuit, acid, saw and arc all change actual strikes", () => {
  for (let t = 0; t < 5; t++) {
    const s = fight(5, [[t, 0]]), a = s.army;
    if (t === 1) a.hp[1] = 2000;
    tick(s);
    if (t === 0) assert.ok(a.slow[1]);
    if (t === 1) assert.ok(a.hp[1] < 2000 - a.power[0]);
    if (t === 2) assert.ok(a.armor[1] < 0);
    if (t >= 3) assert.ok(a.hp[2] < 10000);
  }
});
test("swamp casts boost spell damage only for Hag, hex rewards a real human, never sends", () => {
  for (const id of [4, 8]) for (const sent of [false, true]) {
    const s = fight(id, [[3, 0]], [0, 0, 0, 4]), a = s.army;
    a.summoned[1] = +sent;
    tick(s);
    assert.equal(a.hp[1], 10000 - a.power[0]);
    a.cd[0] = 0;
    tick(s);
    assert.equal(a.hp[1], 10000 - (id === 4 ? 2.25 : 2) * a.power[0]);
    a.hp[1] = 1;
    a.cd[0] = 0;
    tick(s);
    assert.equal(s.bounty, sent ? 0 : id === 4 ? 8 : 6);
    assert.equal(s.kills, 1);
  }
});
for (const overlap of ["both", "caster", "target"]) {
  test(`Mire Hag swamp keeps the longest expiry on ${overlap} tiles in either rank order`, () => {
    for (const first of [1, 0]) {
      const s = fight(4, [[3, 0, first], [3, 1, 1 - first], [0, 2]]), a = s.army;
      // Casters share cell 22 unless split across 22/23. Their nearest targets
      // share cell 17 unless split across 16/18. Put the Wisp on a shared tile.
      a.pace.fill(0);
      a.x[0] = 0;
      a.x[1] = overlap === "target" ? 1.2 : 0.4;
      a.x[3] = overlap === "caster" ? -0.8 : 0.2;
      a.x[4] = 1.2;
      a.hp.fill(0, overlap === "caster" ? 5 : 4);
      a.x[2] = 0;
      a.z[2] = overlap === "target" ? -0.6 : 0;
      a.cd[2] = 100;
      tick(s);
      const left = first ? 121 : 81, right = first ? 81 : 121;
      const expiry = [s.swamp[22], s.swamp[23], s.swamp[16], s.swamp[17], s.swamp[18]];
      a.cd.fill(500);
      for (const [turn, damage] of [[81, 18.75], [120, 18.75], [121, 15]]) {
        ticks(s, turn - s.age - 1);
        const before = a.hp[3];
        a.cd[2] = 0;
        tick(s);
        assert.equal(before - a.hp[3], damage, `tick ${turn}, first rank ${first}`);
        a.cd[2] = 500;
      }
      assert.deepEqual(expiry, overlap === "target" ? [left, right, 0, 121, 0] :
        overlap === "caster" ? [121, 0, left, 0, right] : [121, 0, 0, 121, 0]);
    }
  });
}

test("Hag apex turns a commander into a harmless, killable frog for exactly 100 ticks", () => {
  for (const wave of [10, 15]) {
    const s = fight(4, [[5, 2]], [], wave), a = s.army;
    a.cd.fill(500);
    a.cd[1] = 0;
    const hp = a.hp[0];
    tick(s);
    if (wave === 15) {
      assert.equal(a.hp[1], 10000);
      assert.ok(a.hp[0] < hp);
      continue;
    }
    assert.equal(a.hp[1], 1);
    ticks(s, 99);
    assert.equal(a.hp[0], hp);
    tick(s);
    assert.equal(a.hp[1], 10000);
    assert.ok(a.hp[0] < hp);
  }
  const s = fight(4, [[5, 2]], [], 10);
  tick(s);
  assert.equal(s.army.hp[1], 0);
  assert.equal(s.bounty, 35);
  ticks(s, 110);
  assert.equal(s.army.hp[1], 0);
});
test("Hag support casts hex, plant roots and bog splash in combat", () => {
  for (const t of [0, 1, 2, 4]) {
    const s = fight(4, [[t, 2]]), a = s.army;
    tick(s);
    if (t === 0) assert.ok(a.hex[1]);
    if (t === 1 || t === 4) assert.ok(a.root[1]);
    if (t === 2) assert.ok(a.hp[2] < 10000 && s.swamp.some(Boolean));
  }
});
test("webbed enemies lose one fifth movement and recovery; lethal basics hatch two limited-life allies", () => {
  for (const id of [3, 8]) {
    const s = fight(id, [[1, 2]], [0, 3]), a = s.army;
    a.z[0] = 2;
    a.x[2] = 0.7;
    a.x[3] = -0.7;
    const z = a.z[1];
    tick(s);
    const rate = id === 3 ? 0.8 : 1;
    assert.equal(a.cd[1], Math.fround(1000 - rate));
    assert.equal(a.z[1], Math.fround(z + a.pace[1] * rate));
    a.hp[1] = 1;
    a.cd[0] = 0;
    tick(s);
    assert.equal(s.kills, 1);
    assert.equal(s.bounty, 6);
    assert.equal(s.allies, id === 3 ? 3 : 1);
    if (id === 3) {
      assert.equal(a.target[0], 3);
      assert.equal(a.hp[3], 0);
      a.cd[0] = 400;
      ticks(s, 20);
      assert.ok(a.hp[4] < 10000 || a.hp[5] < 10000);
      ticks(s, 150);
      assert.equal(a.hp[1] + a.hp[2], 0);
    }
  }
});
test("Arachnid apex lays an egg before hatching elite fighters midwave without reusing enemy indices", () => {
  const s = fight(8, [[5, 2, 1]], [0, 0, 0, 0, 0, 3]), a = s.army;
  ticks(s, 40);
  assert.equal(s.allies, 1);
  assert.ok(a.egg?.[0]);
  ticks(s, 40);
  assert.equal(s.allies, 3);
  assert.ok(a.hp[1] > 36 && a.hp[2] > 36);
  assert.equal(a.web[3], 0);
  const before = a.hp[3] + a.hp[4] + a.hp[5];
  a.cd[0] = 120;
  ticks(s, 40);
  assert.ok(a.hp[3]+a.hp[4]+a.hp[5] < before);
});
test("Arachnid Custom skills: venom, silk trap, acid, first strike and goliath stun without hive births", () => {
  for (let t = 0; t < 5; t++) {
    const s = fight(8, [[t, 0]], [3, 3, 3, 3, 3, 3]), a = s.army;
    tick(s);
    if (t === 0) assert.ok(a.poison[1]);
    if (t === 1) {
      ticks(s, 2 * a.period[0]);
      assert.ok(a.root[1]);
    }
    if (t === 2) assert.ok(a.armor[1] < 0);
    if (t === 3) assert.ok(a.hp[1] < 10000 - a.power[0]);
    if (t === 4) assert.ok(a.stun[1] > 0);
    assert.equal(a.web[1], 0);
  }
});
test("Lich gains nearby bone on both sides of a death, absorbs the next hit and raises bounded skeletons", () => {
  const s = fight(6, [[0, 0], [0, 1], [0, 2]], [], 18), a = s.army;
  a.x[2] = 2.8;
  a.z[2] = 4;
  a.cd[1] = a.cd[2] = 500;
  a.hp[3] = 1;
  tick(s);
  assert.ok(a.shield?.[0] > 0);
  assert.equal(a.shield[0], a.shield[1]);
  assert.equal(a.shield[2], 0);
  const bone = a.shield[0];
  a.hp[1] = 1;
  a.shield[1] = 0;
  a.x[1] = a.x[s.allies+1];
  a.z[1] = a.z[s.allies+1];
  a.cd[s.allies+1] = 0;
  tick(s);
  assert.equal(a.hp[1], 0);
  assert.ok(a.shield[0] > bone);
  const before = a.shield[0];
  a.power[s.allies+2] = 2;
  a.cd[s.allies+2] = 0;
  tick(s);
  assert.equal(a.shield[0], before - 2);
  assert.equal(a.hp[0], a.max[0]);
  for (let n = 0; n < 14; n++) {
    a.x.fill(0); a.z.fill(0);
    for (let j = s.allies + 1; j < s.count; j++) if (a.hp[j]) a.hp[j] = 1;
    a.cd[0] = 0;
    tick(s);
  }
  assert.ok(s.allies > 3 && s.allies < 19);
  assert.ok(a.life[3] > 0);
});
test("Custom undead keep pierce, charge and frost breath without harvesting deaths", () => {
  for (let t = 0; t < 6; t++) {
    const s = fight(8, [[t, 0, 1]], [6, 6, 6, 6, 6, 6]), a = s.army;
    a.armor.fill(0.3, 1);
    tick(s);
    if (t === 0) assert.ok(a.armor[0] > 0);
    if (t === 1) assert.ok(a.hp[1] < 10000 - a.power[0] * 0.7);
    if (t === 2) assert.ok(a.slow[1]);
    if (t === 3) assert.ok(a.hp[1] < 10000 - a.power[0]);
    if (t === 4) assert.ok(a.hp[2] < 10000);
    if (t === 5) for (let b = 1; b < 4; b++) {
      assert.ok(a.stun[b]);
      assert.ok(a.armor[b] <= 0);
      assert.ok(a.hp[b] < 10000);
    }
    a.hp.fill(1, 1);
    ticks(s, 120);
    assert.equal(s.allies, 1);
    assert.equal(a.shield[0], 0);
  }
});
// Private synthetic lanes: commit a real four-lane launch, then force a
// single leak across the gate so both lane orderings exercise Sanctum.
function join(left, right, leaks = 1) {
  const g = match(4);
  g.lanes[0] = left;
  g.lanes[2] = right;
  for (const s of [left, right]) s.mode = "pvp";
  for (let i = 0; i < 400; i++) advance(g);
  for (const s of [left, right]) {
    s.army.hp.fill(0, s.allies);
    s.army.cd.fill(200, 0, s.allies);
  }
  const a = left.army, j = left.allies;
  a.hp.fill(100, j, j+leaks);
  a.z.fill(5.64, j, j+leaks);
  // The only ally here is temporarily untargetable.
  if (left.allies) a.mist[0] = 3;
  advance(g);
  assert.ok(g.centers[0]);
  return g;
}

test("Sanctum Custom hex neither steals nor extends Hag bounty in either lane order", () => {
  for (const hagFirst of [true, false]) for (const longHag of [true, false]) {
    const hag = board(4, [[longHag ? 3 : 0, 0, 1]]);
    const custom = board(8, [[longHag ? 0 : 3, 0]], [4, 0, 0, 4]);
    const [left, right] = hagFirst ? [hag, custom] : [custom, hag];
    assert.ok(act(right, "summon", 1, 1));
    const g = join(left, right);
    const c = g.centers[0], a = c.army, j = c.allies;
    a.x.fill(0); a.z.fill(0); a.mist.fill(0);
    a.pace.fill(0);
    a.hp[j] = 1000;
    const finisher = a.kind.indexOf(1);
    a.cd.fill(0, 0, j);
    a.cd[finisher] = 100;
    advance(g);
    const side = a.hexSide[j];
    a.cd.fill(100);
    for (let n = 1; n < 24; n++) advance(g);
    a.hp[j] = 1;
    a.cd[finisher] = 0;
    advance(g);
    assert.deepEqual([left.kills, right.kills], [0, 1]);
    assert.equal(hag.bounty - 6 * hag.kills, longHag ? 2 : 0);
    assert.equal(custom.bounty, 6 * custom.kills);
    assert.equal(c.lanes[side] === hag, true);
  }
});

for (const [mark, id, tier, duration] of [["web", 3, 1, 40], ["hex", 4, 0, 24]]) {
  for (const finish of ["reflection", "parry", "basic", "bleed"]) {
    test(`Sanctum ${finish} honors ${mark} through its last tick only`, () => {
      for (const remaining of [2, 1, 0]) {
        const caster = board(id, [[tier, 0]]);
        const guard = finish === "parry" ? board(0, [[2, 0]]) :
          finish === "bleed" ? board(1, [[2, 0]]) : board(2, [[0, 0]]);
        const g = join(caster, guard), c = g.centers[0], a = c.army, j = c.allies;
        a.x.fill(0); a.z.fill(0); a.mist.fill(0); a.pace.fill(0);
        a.z[0] = 2; // The melee attacker can reach only the guard.
        a.cd.fill(100);
        a.cd[0] = 0;
        if (finish === "bleed") a.cd[1] = 0;
        advance(g);
        assert.equal(a[mark][j], duration - 1);
        a.cd.fill(100);
        for (let n = 1; n < duration - remaining; n++) advance(g);
        assert.equal(a[mark][j], remaining);
        a.hp[j] = 1;
        if (finish === "parry") a.hits[1] = 2;
        if (finish === "bleed") a.clock[j] = 39;
        else a.cd[finish === "basic" ? 1 : j] = 0;
        advance(g);
        assert.deepEqual([guard.kills, guard.bounty, caster.kills], [1, 6, 0]);
        assert.equal(caster.bounty, mark === "hex" && remaining ? 2 : 0);
        assert.equal(c.allies, mark === "web" && remaining ? 4 : 2);
        if (c.allies === 4) assert.ok(c.owners[2] === caster && c.owners[3] === caster);
        if (remaining <= 1) assert.equal(a[mark][c.allies], 0);
      }
    });
  }
  test(`stunned and untargeted turns each consume one ${mark} tick before transfer`, () => {
    for (const remaining of [1, 2]) {
      const g = match(4), caster = board(id, []), guard = board(2, [[0, 0]]);
      g.lanes[0] = caster;
      g.lanes[2] = guard;
      for (let i = 0; i < 400; i++) advance(g);
      const a = caster.army;
      guard.army.hp.fill(0, 1);
      guard.army.range[0] = 10;
      a.hp.fill(0, 1);
      a.hp[0] = 1;
      a.z[0] = 5.64;
      a.stun[0] = 1;
      a[mark][0] = remaining + 1;
      advance(g);
      assert.equal(a[mark][0], remaining);
      advance(g); // No target: leak, then face the other lane's guard in Sanctum.
      assert.equal(a[mark][0], remaining - 1);
      assert.deepEqual([guard.kills, guard.bounty], [1, 6]);
      assert.equal(caster.bounty, mark === "hex" && remaining === 2 ? 2 : 0);
      assert.equal(g.centers[0].allies, mark === "web" && remaining === 2 ? 3 : 1);
    }
  });
}

test("Sanctum bleed hatches spiderlings on the last web tick but not after expiry", () => {
  for (const hp of [72, 76]) {
    const spiders = board(3, [[1, 0]]), wolves = board(1, [[2, 0]]);
    const g = join(spiders, wolves), c = g.centers[0], a = c.army;
    a.x.fill(0); a.z.fill(0); a.mist.fill(0);
    a.hp[2] = hp;
    a.clock[2] = 0;
    a.cd[0] = a.cd[1] = 0;
    advance(g);
    a.cd.fill(100);
    for (let n = 1; n < 39; n++) advance(g);
    assert.equal(a.web[2], 1);
    assert.ok(a.hp[2] > 0);
    advance(g);
    if (hp === 72) {
      assert.equal(c.allies, 4);
      assert.ok(c.owners[2] === spiders && c.owners[3] === spiders);
    } else {
      assert.equal(a.web[2], 0);
      for (let n = 0; n < 10; n++) advance(g);
      assert.equal(c.allies, 2);
    }
    assert.deepEqual([wolves.kills, wolves.bounty, spiders.kills], [1, 6, 0]);
  }
});

test("Sanctum attributes web births and their kills to the right defender", () => {
  const left = board(0, []), right = board(3, [[0, 2]]);
  const g = join(left, right, 2), c = g.centers[0], a = c.army;
  a.hp[1] = a.hp[2] = 1;
  a.z.fill(0);
  a.x.fill(0);
  a.cd[0] = 0;
  a.cd[1] = a.cd[2] = 100;
  advance(g);
  assert.equal(c.allies, 3);
  assert.ok(c.owners.every(owner => owner === right));
  assert.equal(c.owners.length, 3);
  advance(g);
  assert.deepEqual([left.kills, right.kills, left.bounty, right.bounty], [0, 2, 0, 12]);
});
test("Sanctum transfers delayed wound credit, hex tags and haste without refreshing durations", () => {
  for (const id of [1, 3, 4]) {
    const left = board(0, [[0, 2]]), right = board(id, []), g = match(4);
    g.lanes[0] = left;
    g.lanes[2] = right;
    for (let n = 0; n < 400; n++) advance(g);
    left.army.hp.fill(0, 1);
    left.haste = 40;
    right.army.hp.fill(0, 1);
    const r = right.army;
    r.hp[0] = 1;
    r.z[0] = 5.64;
    if (id === 1) { r.bleed[0] = 30; r.wound[0] = 5; r.clock[0] = 8; }
    if (id === 3) r.web[0] = 100;
    if (id === 4) r.hex[0] = 100;
    advance(g);
    const c = g.centers[0];
    if (id !== 1) {
      c.army.x.fill(0); c.army.z.fill(0); c.army.cd[0] = 0;
      advance(g);
      if (id === 3) assert.ok(c.owners[1] === right && c.owners[2] === right);
    }
    assert.equal(right.bounty, id === 1 ? 6 : id === 4 ? 2 : 0);
    assert.equal(left.bounty, id === 1 ? 0 : 6);
    assert.equal(c.haste, id === 1 ? 38 : 37);
  }
});
test("a venom tap cannot reassign the other lane’s stacked bleed finisher", () => {
  const left = board(1, [[2, 0]]), right = board(3, [[0, 1]]);
  const g = join(left, right), c = g.centers[0], a = c.army;
  a.mist.fill(0);
  a.x.fill(0); a.z.fill(0);
  a.hp[2] = 10000;
  a.cd[0] = 0;
  advance(g);
  a.cd[0] = 0;
  a.cd[1] = 0;
  advance(g);
  a.hp[2] = 1;
  a.cd.fill(100);
  for (let n = 0; n < 10 && !c.done; n++) advance(g);
  assert.equal(left.kills, 1);
  assert.equal(right.kills, 0);
  assert.equal(left.bounty, 6);
  assert.ok(c.owners[2] === right);
});
test("Court cadence still resets to a whole period after a slowed opening swing", () => {
  const s = fight(0, [[1, 2]]), a = s.army;
  a.slow[0] = 50;
  tick(s);
  assert.equal(a.cd[0], a.period[0]);
});
test("new hatchlings also web on basic strikes, without an unbounded army", () => {
  const s = fight(3, [[0, 2]]), a = s.army;
  a.hp[1] = 1;
  tick(s);
  a.cd[0] = 100;
  a.x.fill(0); a.z.fill(0);
  tick(s);
  assert.ok(a.web[4] || a.web[5]);
  // Build before the placement lock; the packed wave must start on its own.
  const mass = board(3, Array.from({length:40},(_, i) => [0, i, 1]), [], 20);
  mass.wave = 21;
  court.payout(mass);
  mass.queued.fill(65535);
  for (let n = 0; n < 100; n++) tick(mass);
  assert.equal(mass.phase, "battle");
  assert.equal(mass.wave, 22);
  const cols = mass.army;
  const original = mass.count - mass.allies;
  cols.x.fill(0); cols.z.fill(0); cols.hp.fill(1, mass.allies); cols.cd.fill(500, mass.allies);
  for (let n = 0; n < 120 && mass.phase === "battle"; n++) tick(mass);
  assert.equal(mass.count, court.limit);
  assert.equal(mass.kills, original);
  assert.equal(mass.bounty, 19*6);
  assert.equal(mass.births.length, 0);
  assert.ok(Object.values(cols).every(col => col.every(Number.isFinite)));
});
test("feral cadence preserves half ticks across consecutive attacks", () => {
  const s = fight(1, [[4, 0], [5, 1]]), a = s.army;
  a.cd[1] = 200;
  const swings = [];
  for (let i = 1; i <= 35; i++) {
    tick(s);
    if (a.swing[0] === 6) swings.push(i);
  }
  assert.deepEqual(swings, [1, 13, 24, 35]);
});
test("Juggernaut rejects the last feral tick’s Banshee slow before changing back", () => {
  const s = fight(1, [[4, 2]]), a = s.army;
  a.kind[1] = 30;
  a.clock[0] = 319;
  a.cd[0] = 100;
  a.cd[1] = 0;
  tick(s);
  assert.equal(a.slow[0], 0);
  tick(s);
  assert.equal(a.cd[0], 97.5);
  // Human form can evade, so give the Banshee two attempts.
  for (let i = 0; i < 2; i++) { a.cd[1] = 0; tick(s); }
  assert.ok(a.slow[0] > 0);
});
test("a polymorphed commander returns to normal before the 101st allied turn", () => {
  const s = fight(4, [[5, 2]], [], 10), a = s.army;
  a.cd[0] = 101;
  a.pace.fill(0);
  ticks(s, 100);
  assert.equal(s.kills, 0);
  tick(s);
  assert.ok(a.hp[1] > 1 && a.hp[1] < 10000);
  assert.equal(s.kills, 0);
});
