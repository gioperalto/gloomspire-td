import test from "node:test";
import assert from "node:assert/strict";
import { schema, referee, follow } from "../arena.js";
import { schema as mailbox, contact, issue, packChoice, lobby, build, battle, result } from "../duelist.js";
import { profileSchema, promote } from "../progression.js";
import { checkpoint } from "../replay.js";

// Force native widths on every scalar write, not just when copying a snapshot.
function record(fields) {
  const out = {};
  for (const [key, type] of Object.entries(fields)) {
    if (type === "player") { out[key] = null; continue; }
    const [, name, count] = type.match(/^(\w+)(?:\[(\d+)\])?$/);
    const T = { u8: Uint8Array, u16: Uint16Array, u32: Uint32Array, f32: Float32Array }[name];
    const data = new T(count ? Number(count) : 1);
    if (count) out[key] = data;
    else Object.defineProperty(out, key, {
      enumerable: true, get: () => data[0], set: value => { data[0] = value; },
    });
  }
  return out;
}

function room(...profiles) {
  const a = record(schema), writer = {};
  const peers = profiles.map((profile, i) => ({ player: i + 1, duelist: Object.assign(record(mailbox), profile) }));
  let now = 0;
  function step(live = peers) {
    for (const t of live) contact(t.duelist, a, peers.length);
    now += 0.05;
    referee(a, live, 0.05, now, writer);
  }
  function ready(group = peers) {
    for (const t of group) assert.ok(issue(t, a, "ready"));
    step();
  }
  function cold() {
    const g = follow(structuredClone(a), {});
    assert.deepEqual(g, writer.game);
    return g;
  }
  step();
  step();
  return { a, peers, step, writer, ready, cold };
}

const picks = [1, 6, 2, 4, 3, 7];
const custom = packChoice(8, picks);

test("1v1 pins both the builder and Custom sources across reconnect and writer migration", () => {
  const { a, peers, step, writer, ready, cold } = room({ choice: 1 }, { choice: custom, prestige: 3, xp: 250 });
  ready();
  assert.deepEqual(writer.game.lanes.map(s => s.builder), [1, 8]);
  for (const [key, type] of Object.entries(profileSchema)) assert.equal(mailbox[key], type);
  assert.equal(schema.choices, "u32[4]");
  assert.deepEqual([...a.choices], [1, custom, 0, 0]);
  assert.deepEqual(cold().lanes[1].picks, picks);
  assert.ok(issue(peers[1], a, "summon", 2, 10));
  step();
  assert.equal(cold().lanes[1].essence, 20);
  step(peers.slice(0, 1));
  assert.equal(a.missing, 2);
  writer.game = null;
  Object.assign(peers[1].duelist, { choice: 0, xp: 0, prestige: 0 });
  step();
  assert.equal(a.missing, 0);
  for (let n = 0; n < 400; n++) step();
  assert.equal(a.phase, battle);
  const lane = cold().lanes[1];
  assert.deepEqual([lane.builder, lane.picks, lane.army.source[0], lane.army.faction[0]], [8, picks, 2, 8]);
});

test("Ready rejects locked builders, locked Custom tiers and malformed words; only the rejected seat revotes", () => {
  for (const profile of [
    { choice: 3, xp: 99 }, { choice: 6 }, { choice: 7, prestige: 2 },
    { choice: custom, prestige: 2, xp: 812, xpFraction: 500000 }, { choice: custom, prestige: 3, xp: 249 },
    { choice: 9 }, { choice: 16 }, { choice: 2 ** 22 + 8 }, { choice: 0xffffffff },
  ]) {
    const { a, peers, ready, writer } = room({ prestige: 3, xp: 812, xpFraction: 500000 }, profile);
    ready();
    assert.equal(a.phase, lobby, JSON.stringify(profile));
    assert.equal(a.ready, 1);
    assert.equal(a.rejected, 2);
    assert.ok(!writer.game);
    peers[1].duelist.choice = 2;
    ready([peers[1]]);
    assert.equal(a.phase, build);
    assert.equal(a.rejected, 0);
    assert.deepEqual([...a.choices], [0, 2, 0, 0]);
  }
});

test("a different unlocked faction cannot inherit a pending or acknowledged Ready", () => {
  for (const pending of [true, false]) {
    const { a, peers, ready, step } = room({ choice: 1 }, {});
    assert.ok(issue(peers[0], a, "ready"));
    if (!pending) step();
    peers[0].duelist.choice = 2;
    ready([peers[1]]);
    assert.equal(a.phase, lobby);
    assert.equal(a.ready, 2);
    assert.equal(a.rejected, 1);
    ready([peers[0]]);
    assert.deepEqual([...a.choices], [2, 0, 0, 0]);
  }
});

test("direct contact cannot truncate a malformed choice to an unlocked faction on the wire", () => {
  for (const value of [2 ** 32 + 1, 2.5, null, -0.5, "1", NaN]) {
    const { a, peers, ready } = room({}, {});
    contact(peers[0].duelist, a, 2, value);
    ready();
    assert.equal(a.phase, lobby, String(value));
    assert.equal(a.rejected, 1);
  }
});

function until(r, condition) {
  for (let n = 0; n < 12000 && !condition(); n++) r.step();
  assert.ok(condition(), `stuck at wave ${r.a.wave} phase ${r.a.phase}`);
}

function mixed() {
  const r = room({ choice: 6, prestige: 1 }, { choice: 7, prestige: 3 },
    { choice: 5, xp: 475 }, { choice: custom, prestige: 3, xp: 250 });
  r.ready();
  const { a, writer, peers, step } = r;
  // Seed a funded build, then use real mailboxes, costs, footprints and deploy.
  for (const s of writer.game.lanes) {
    s.essence = 2000;
    s.minted = 80000;
    s.gold = 1000;
  }
  checkpoint(a, writer.game, writer);
  function buy(i, key, arg, cell) {
    assert.ok(issue(peers[i], a, key, arg, cell));
    step();
    assert.equal(a.rejected, 0, key);
  }
  buy(1, "summon", 2, 5);
  buy(1, "curse", 3);
  buy(2, "expand");
  buy(2, "expand");
  buy(2, "summon", 5, 22);
  buy(2, "summon", 0, 32); // both graft donor and feast
  buy(2, "summon", 4, 34);
  buy(2, "summon", 1, 39);
  buy(3, "summon", 2, 2);
  return r;
}

test("mixed 2v2 pre-deploy checkpoint replays Tide and a single graft/feast through Sanctum", () => {
  const r = mixed(), { a, writer, cold, step } = r;
  assert.equal(follow(structuredClone(a), {}).lanes[1].curseSpent, 120);
  assert.equal(cold().lanes[2].used, 19);
  until(r, () => a.phase === battle);
  const [, deep, lab] = cold().lanes;
  assert.ok(deep.army.power[0] > 35);
  assert.deepEqual([lab.graftHp[22], lab.graftPower[34], lab.feasts[22], lab.used, lab.grid[32]], [11, 2, 1, 18, 0]);
  assert.equal(a.tiles[2 * 40 + 32], 33);
  assert.equal(a.feasts[2 * 40 + 22], 0);
  until(r, () => writer.game.centers[0]);
  const g = cold(), center = g.centers[0];
  assert.ok(center.allies > 0 && center.allies < center.count);
  assert.equal(center.owners[0], g.lanes[2]);
  assert.equal(center.army.faction[0], 5);
  writer.game = null;
  step();
  assert.equal(cold().lanes[2].feasts[22], 1);
});

test("next build and deploy keep freed supply, consumed cells and full-width permanent gains", () => {
  const r = mixed(), { a, cold, writer } = r;
  const lab = writer.game.lanes[2];
  lab.graftHp[22] = lab.graftPower[34] = lab.feasts[22] = 70000;
  checkpoint(a, writer.game, writer);
  until(r, () => a.wave === 2);
  assert.equal(a.phase, build);
  const fresh = follow(structuredClone(a), {}).lanes[2];
  assert.deepEqual([fresh.graftHp[22], fresh.graftPower[34], fresh.feasts[22], fresh.used, fresh.grid[32]],
    [70011, 70002, 70001, 18, 0]);
  assert.equal(cold().lanes[1].curseSpent, 120);
  writer.game = null;
  until(r, () => a.phase === battle);
  const next = cold().lanes[2];
  assert.deepEqual([next.graftHp[22], next.graftPower[34], next.feasts[22], next.used, next.grid[32]],
    [70011, 70004, 70001, 18, 0]);
});

test("mixed Overdrive: sale, locked placement and migration preserve the exact 100-tick launch", () => {
  const { a, writer, cold, peers, step } = mixed();
  const g = writer.game;
  g.wave = 21;
  g.age = a.age = 0;
  for (const s of g.lanes) { s.wave = 21; s.left = 100; }
  checkpoint(a, g, writer);
  assert.ok(issue(peers[2], a, "sell", 28)); // non-anchor of the Lab apex
  assert.ok(issue(peers[3], a, "summon", 0, 3));
  step();
  assert.equal(a.rejected, 8);
  const sold = cold().lanes[2];
  assert.equal(sold.used, 9);
  for (const i of [22, 23, 27, 28]) assert.equal(sold.grid[i], 0);
  for (let n = 1; n < 99; n++) step();
  assert.equal(cold().lanes[2].left, 1);
  writer.game = null;
  step();
  assert.deepEqual([a.phase, a.age], [battle, 0]);
  const [, deep, lab, draft] = cold().lanes;
  assert.equal(deep.army.kind[deep.allies], 26);
  assert.ok(deep.army.power[0] > 35);
  assert.deepEqual([lab.used, lab.grid[32], lab.feasts[22], lab.graftPower[34]], [9, 33, 0, 2]);
  assert.deepEqual([draft.army.faction[0], draft.army.source[0]], [8, 2]);
});

function profiles(peers) {
  return peers.map(({ duelist }) => Object.fromEntries(Object.keys(profileSchema).map(k => [k, duelist[k]])));
}

test("terminal 2v2 loss: only completed waves count, one mark per active seat, no profile writes", () => {
  const r = room({ choice: 1, runMode: 4, runId: 71 }, { choice: 2 }, { xp: 55 }, { prestige: 3, choice: 7 });
  const { a, peers, step, ready, writer } = r, before = profiles(peers);
  ready();
  const id = a.matchId, turn = a.turn;
  assert.equal(id, 1);
  assert.equal(schema.matchId, "u32");
  assert.equal(schema.runIds, "u32[4]");
  assert.deepEqual([...a.runIds], [72, 1, 1, 1]);
  assert.equal(schema.active, "u32[4]");
  assert.equal(schema.cleared, "u32");
  assert.ok(issue(peers[0], a, "hire"));
  assert.ok(issue(peers[2], a, "summon", 6, 5));
  step();
  assert.equal(a.rejected, 4);
  assert.ok(issue(peers[0], a, "hire"));
  step();
  assert.equal(a.rejected, 4);
  step(peers.slice(1));
  writer.game = null;
  step();
  assert.notEqual(a.turn, turn);
  assert.deepEqual([...a.active], [0, 0, 0, 0]);
  // An inexpensive order every wave, including the fatal one. A teammate
  // cannot earn participation for this player, nor can an invalid order.
  for (let n = 0; n < 12 && a.phase === build; n++) {
    assert.ok(issue(peers[1], a, "summon", 0, n));
    step();
    assert.equal(a.rejected & 2, 0);
    until(r, () => a.phase === battle);
    assert.equal(a.cleared, n);
    assert.equal(a.active[1], n);
    writer.game = null;
    until(r, () => a.phase !== battle);
  }
  assert.deepEqual([a.phase, a.winner, a.forfeit, a.hearts[0]], [result, 1, 0, 0]);
  assert.ok(a.cleared > 1);
  assert.equal(a.cleared, a.wave - 1);
  step();
  assert.equal(a.matchId, id);
  assert.deepEqual([...a.runIds], [72, 1, 1, 1]);
  assert.deepEqual([...a.active], [1, a.cleared, 0, 0]);
  assert.deepEqual(profiles(peers), before);
});

test("only unanimous launch pins each live owner's next run, not a partial or invalidated vote", () => {
  const r = room({ runId: 5 }, { runId: 8 }), { peers, a, ready } = r;
  ready([peers[0]]);
  assert.deepEqual([...a.runIds], [0, 0, 0, 0]);
  peers[0].duelist.runId = 6;
  ready([peers[1]]);
  assert.deepEqual([...a.runIds], [7, 9, 0, 0]);
  peers[0].duelist.runId = 7;
  peers[1].duelist.runId = 9;
  until(r, () => a.phase === result);
  ready([peers[0]]);
  peers[0].duelist.choice = 1;
  ready([peers[1]]);
  assert.equal(a.phase, result);
  assert.deepEqual([...a.runIds], [7, 9, 0, 0]);
  ready([peers[0]]);
  assert.equal(a.phase, build);
  assert.deepEqual([...a.runIds], [8, 10, 0, 0]);
});

test("Prestige during rematch voting re-locks a draft without destroying prior evidence", () => {
  const draft = packChoice(8, [0, 1, 2, 3, 4, 5]);
  const r = room({ choice: draft, xp: 812, xpFraction: 500000, prestige: 2 }, { choice: 1 });
  const { a, peers, ready, cold, step } = r;
  ready();
  assert.ok(issue(peers[0], a, "hire"));
  until(r, () => a.phase === result);
  assert.equal(a.winner, 2);
  const id = a.matchId, cleared = a.cleared;
  assert.ok(cleared > 0);
  ready([peers[0]]);
  assert.equal(a.ready, 1);
  assert.ok(promote(peers[0].duelist));
  peers[1].duelist.choice = 9;
  ready([peers[1]]);
  assert.deepEqual([a.phase, a.matchId, a.cleared, a.ready, a.rejected], [result, id, cleared, 0, 3]);
  assert.deepEqual([...a.choices], [draft, 1, 0, 0]);
  assert.deepEqual([...a.active], [1, 0, 0, 0]);
  peers[0].duelist.choice = 7;
  peers[1].duelist.choice = 0;
  const before = profiles(peers);
  ready();
  assert.deepEqual([a.phase, a.matchId, a.cleared], [build, id + 1, 0]);
  assert.deepEqual([...a.choices], [7, 0, 0, 0]);
  assert.deepEqual([...a.active], [0, 0, 0, 0]);
  assert.equal(cold().lanes[0].builder, 7);
  until(r, () => a.wave === 2);
  assert.ok(issue(peers[1], a, "hire"));
  step();
  contact(peers[1].duelist, a, 0);
  referee(a, peers, 0, (a.beat - 1) / 2, {});
  assert.deepEqual([a.phase, a.forfeit, a.cleared], [result, 2, 1]);
  assert.deepEqual([...a.active], [0, 0, 0, 0]);
  ready([peers[0]]);
  assert.deepEqual([a.phase, a.matchId, a.cleared], [lobby, id + 1, 0]);
  assert.deepEqual([...a.runIds], [0, 0, 0, 0]);
  assert.deepEqual([...a.choices], [0, 0, 0, 0]);
  step();
  ready();
  assert.equal(a.matchId, id + 2);
  until(r, () => a.wave === 2);
  assert.deepEqual([...a.active], [0, 0, 0, 0]);
  assert.deepEqual(profiles(peers), before);
});

test("an exhausted owner run sequence cannot launch a wrapped ticket", () => {
  const { a, ready } = room({ runId: 0xffffffff }, {});
  ready();
  assert.deepEqual([a.phase, a.ready, a.rejected, a.matchId], [lobby, 2, 1, 0]);
});

test("a full u32 match sequence cannot reuse a (code, matchId) during rematch", () => {
  const r = room({}, {}), { a, ready } = r;
  a.matchId = 0xfffffffe;
  const code = a.code;
  ready();
  assert.equal(a.matchId, 0xffffffff);
  until(r, () => a.phase === result);
  const cleared = a.cleared;
  ready();
  assert.deepEqual([a.phase, a.code, a.matchId, a.cleared, a.ready, a.rejected],
    [result, code, 0xffffffff, cleared, 0, 3]);
});
test('compact lane checkpoints use 40 independent slots per seat, including the final corner', () => {
  const { a, writer, cold } = mixed();
  for (const field of ['tiles','graftHp','graftPower','feasts']) assert.equal(a[field].length,160);
  for (const [i,lane] of writer.game.lanes.entries()) lane.graftHp[39]=40000+i;
  checkpoint(a,writer.game,writer);
  const lanes=cold().lanes;
  for (let i=0;i<4;i++) {
    assert.equal(a.graftHp[40*i+39],40000+i);
    assert.equal(lanes[i].graftHp[39],40000+i);
    assert.deepEqual(lanes[i].grid,writer.game.lanes[i].grid);
  }
});
