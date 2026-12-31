import test from "node:test";
import assert from "node:assert/strict";
import { schema as mailbox, contact, issue } from "../duelist.js";
import { schema, referee, seat } from "../arena.js";
import * as arena from "../arena.js";
import { connectView, command } from "../duelView.js";
import { act, costs, create, supply, tick } from "../court.js";
import { focus, pick, view } from "../view.js";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

function record(fields) {
  const out = {};
  for (const [key, type] of Object.entries(fields)) {
    const n = Number(type.split("[")[1]?.split("]")[0]);
    const T = {u8: Uint8Array, u16: Uint16Array, u32: Uint32Array}[type.split("[")[0]];
    out[key] = n ? new T(n) : type === "player" ? null : 0;
  }
  return out;
}

function room(size) {
  const a = record(schema), writer = {};
  const peers = Array.from({ length: size }, (_, i) => ({ player: i + 1, duelist: record(mailbox) }));
  let now = 1;
  function step(dt = 0.05, live = peers) {
    now += dt;
    referee(a, live, dt, now, writer);
  }
  step();
  for (const p of peers) contact(p.duelist, a, size);
  step();
  return { a, peers, writer, step };
}

function running(size) {
  const r = room(size);
  for (const t of r.peers) issue(t, r.a, "ready");
  r.step();
  return r;
}

function play(r, n, dt = 0.05) {
  while (n-- > 0) {
    for (const p of r.peers) contact(p.duelist, r.a, r.peers.length);
    r.step(dt);
  }
}

for (const [mode, size] of [["1v1", 2], ["2v2", 4]]) test(`${mode} selection waits for the first arena code`, () => {
  const a = record(schema), t = { player: 1, duelist: record(mailbox) }, c = {};
  assert.equal(connectView(c, t, a, "first"), null);
  assert.ok(command(c, mode));
  assert.equal(t.duelist.want, 0);
  a.code = 14;
  const view = connectView(c, t, a, "first");
  assert.deepEqual([c.size, t.duelist.want, t.duelist.code], [size, size, 14]);
  assert.equal(view.screen, "wait");
  referee(a, [t], 0.05, 1, {});
  assert.equal(connectView(c, t, a, "first").screen, "lobby");
  assert.equal(connectView(c, t, a, "second"), null);
  assert.deepEqual([c.size, t.duelist.want], [0, 0]);
});

// Run the table's real frame loop with confirmed Class Orbit actions in place of the native HUD.
function table(a, t) {
  const source = readFileSync(new URL("../table.js", import.meta.url), "utf8");
  let action, frame;
  const step = runInNewContext(source.replace(/^import .*$/gm, "").replace("export function step", "function step") + "\nstep", {
    create, act, tick, view, pick, focus, connectView, command,
    spawn: data => data, on() {}, buffers: { dolls: new Float32Array(272 * 16) },
    canvas: { width: 720, height: 720 }, room: { name: "first" }, me: t.player,
    having: key => key === "arena" ? [{ arena: a }] : [t],
    hud(s, ui) {
      frame = { s, ...ui };
      return action ? { action } : null;
    },
  });
  return key => {
    action = key;
    step(0.05);
    return frame;
  };
}

for (const mode of ["1v1", "2v2"]) for (const local of ["solo", "reflex"])
  test(`${local} confirmation supersedes ${mode} before the first arena code`, () => {
    const a = record(schema), t = { player: 1, duelist: record(mailbox) }, writer = {};
    const step = table(a, t);
    step(mode);
    step(local);
    const run = step().s;
    assert.equal(run.mode, local);
    assert.equal(t.duelist.want, 0);
    const left = run.left;
    referee(a, [t], 0.05, 1, writer);
    step();
    referee(a, [t], 0.05, 1.05, writer);
    const after = step();
    assert.ok(a.code);
    assert.deepEqual([t.duelist.code, t.duelist.want, seat(a, t.player)], [a.code, 0, -1]);
    assert.ok(after.started && !after.duel);
    assert.equal(after.s, run);
    assert.ok(run.left < left);
  });

test("leave, a different room or a replacement arena discards the selection", () => {
  for (const change of ["leave", "room", "code"]) {
    const a = record(schema), t = { player: 1, duelist: record(mailbox) }, c = {};
    if (change === "code") a.code = 13;
    connectView(c, t, a, "first");
    command(c, "2v2");
    if (change === "leave") command(c, "leave");
    a.code = 14;
    assert.equal(connectView(c, t, a, change === "room" ? "second" : "first"), null, change);
    assert.deepEqual([c.size, t.duelist.want], [0, 0], change);
  }
});

test("local adapter owns only its mailbox, scouts read-only and returns to a clean local menu", () => {
  const {a, peers, step} = room(4);
  const controls = peers.map(() => ({}));
  const view = i => connectView(controls[i], peers[i], structuredClone(a), "room");
  for (let i = 0; i < 4; i++) {
    assert.equal(view(i), null);
    command(controls[i], "2v2");
    assert.equal(view(i).screen, "lobby");
    assert.equal(view(i).mine, i);
    command(controls[i], "ready");
  }
  step();
  assert.equal(view(2).screen, "play");
  command(controls[2], "next");
  assert.equal(view(2).watch, 3);
  assert.equal(command(controls[2], "summon", 2, 2), false);
  command(controls[2], "homeLane");
  view(2);
  assert.ok(command(controls[2], "summon", 2, 2));
  step();
  assert.equal(view(2).lane.grid[2], 3);
  assert.equal(view(0).lane.grid[2], 0);
  const rejoin = {};
  assert.equal(connectView(rejoin, peers[2], a, "room").mine, 2);
  command(controls[2], "leave");
  step();
  assert.equal(view(2), null);
  assert.equal(view(1).screen, "result");
  assert.equal(view(1).outcome, "Victory");
  assert.equal(view(0).outcome, "Defeat");
  assert.equal(connectView(controls[1], peers[1], record(schema), "new"), null);
});

for (const size of [2, 4]) test(`${size} players: command, ack, missed updates, cold follow and writer migration`, () => {
  const r = running(size), {a, peers, writer} = r;
  const host = peers[0], rival = peers[1];
  const clients = peers.map(() => ({}));
  const read = i => arena.follow(structuredClone(a), clients[i]);
  assert.ok(issue(host, a, "summon", 2, 3));
  assert.equal(issue(host, a, "hire"), false);
  assert.ok(issue(rival, a, "hire"));
  play(r, 2, 0.025);
  assert.equal(a.age, 1);
  assert.equal(read(0).lanes[0].grid[3], 4);
  assert.equal(read(1).lanes[1].grid[3], 0);
  assert.equal(read(1).lanes[1].essence, 115);
  assert.ok(issue(rival, a, "summon", 6, 3));
  play(r, 160);
  assert.equal(read(1).lanes[1].essence, 115);
  assert.equal(a.rejected, 2);
  assert.ok(issue(host, a, "curse", 0));
  const replay = structuredClone(host.duelist);
  play(r, 238);
  assert.equal(read(0).lanes[0].income, 17);
  assert.equal(read(0).lanes[0].left, 1);
  play(r, 105);
  assert.equal(a.age, 104);
  assert.equal(a.phase, 2);
  assert.equal(read(1).lanes[1].incoming, 0);
  for (let i = 0; i < size; i++) assert.deepEqual(read(i), writer.game);
  writer.game = null;
  play(r, 7);
  assert.deepEqual(read(0), writer.game);
  for (let t = 0; t < 2000 && a.wave === 1; t++) play(r, 1);
  assert.equal(a.wave, 2);
  Object.assign(host.duelist, replay, { sent: a.beat, seq: a.ack[0] + 1 });
  play(r, 1);
  assert.equal(read(0).lanes[0].income, 17);
  assert.equal(read(0).lanes[0].grid[3], 4);
  assert.deepEqual(read(1).hearts, writer.game.hearts);
});

for (const size of [2, 4]) test(`${size} unique seats require every ready vote and cannot skip build`, () => {
  const {a, peers, step} = room(size);
  assert.deepEqual(peers.map(p => seat(a, p.player)), peers.map((_, i) => i));
  assert.equal(a.size, size);
  for (const p of peers.slice(1)) assert.ok(issue(p, a, "ready"));
  step();
  assert.equal(a.wave, 0);
  assert.ok(issue(peers[0], a, "ready"));
  step();
  assert.equal(a.wave, 1);
  assert.equal(a.age, 0);
  assert.equal(a.ready, 0);
  assert.equal(issue(peers[0], a, "ready"), false);
  assert.equal(issue({ player: 8, duelist: record(mailbox) }, a, "hire"), false);
});

test("a vanished player reference cannot supply the final ready bit", () => {
  const {a, peers, step} = room(2);
  issue(peers[0], a, "ready");
  step();
  assert.equal(a.ready, 1);
  a.a1 = null;
  issue(peers[1], a, "ready");
  step(0.05, [peers[1]]);
  assert.equal(a.phase, 0);
  assert.equal(a.ready, 0);
});

test("even a fresh heartbeat cannot revive expired, skipped or duplicate purchases", () => {
  const r = running(2), {a, peers} = r;
  play(r, 100);
  const t = peers[0], p = t.duelist;
  issue(t, a, "hire");
  p.sent -= 8;
  play(r, 1);
  assert.equal(arena.follow(a, {}).lanes[0].miners, 1);
  assert.ok(issue(t, a, "hire"));
  p.seq++;
  play(r, 1);
  assert.equal(arena.follow(a, {}).lanes[0].miners, 1);
  p.seq--;
  play(r, 20);
  assert.equal(arena.follow(a, {}).lanes[0].miners, 2);
});

test("duplicates, mismatched mode and stale votes cannot fill a lobby", () => {
  const {a, peers, step} = room(4);
  const [p, q, r, s] = peers;
  issue(p, a, "ready");
  contact(s.duelist, a, 0);
  step(0.05, [p, p, q, r, s]);
  assert.equal(a.ready, 0);
  assert.equal(seat(a, s.player), -1);
  contact(s.duelist, a, 2);
  step();
  assert.equal(seat(a, s.player), -1);
  contact(s.duelist, a, 4);
  step();
  assert.equal(a.ready, 0);
  assert.equal(a.wave, 0);
});

for (const size of [2, 4]) test(`${size} real clocks run to draw, unanimous rematch, leave and cleanup`, () => {
  const r = running(size), {a, peers, step} = r;
  for (let t = 0; t < 12000 && a.phase !== 3; t++) play(r, 1);
  assert.equal(a.phase, 3);
  assert.equal(a.winner, 2);
  assert.deepEqual([...a.hearts], [0, 0]);
  for (const t of peers) issue(t, a, "ready");
  step();
  assert.equal(a.phase, 1);
  assert.equal(a.wave, 1);
  assert.equal(arena.follow(a, {}).lanes[0].minted, 0);
  contact(peers[1].duelist, a, 0);
  step();
  assert.equal(a.phase, 3);
  assert.equal(a.winner, 0);
  assert.equal(seat(a, peers[1].player), -1);
  for (const p of peers) contact(p.duelist, a, 0);
  step();
  assert.equal(a.phase, 0);
  assert.equal(a.size, 0);
  assert.equal(a.wave, 0);
  for (const key of ["stock", "sends", "tiles", "away", "ack", "hearts"]) assert.ok(a[key].every(n => n === 0), key);
  assert.equal(a.forfeit, 0);
});

test("same turn number in a different room cannot carry a scouted lane or an order", () => {
  const first = running(2), next = running(2), c = {};
  connectView(c, first.peers[1], first.a, "first");
  command(c, "next");
  assert.equal(first.a.turn, next.a.turn);
  const view = connectView(c, next.peers[1], next.a, "second");
  assert.equal(view.watch, 1);
  assert.equal(view.writable, true);
  assert.equal(view.lane.essence, 175);
});

for (const size of [2, 4]) test(`${size} independent followers agree on a non-forfeit team win`, () => {
  const r = running(size), {a, peers} = r;
  const clients = peers.map(() => ({}));
  const views = () => peers.map((t, i) => connectView(clients[i], t, structuredClone(a), "court"));
  views();
  for (let n = 0; n < 16000 && a.phase !== 3; n++) {
    if (a.phase === 1 && a.age === 170) {
      views();
      for (let i = 1; i < size; i += 2) command(clients[i], "curse", 0);
    }
    if (a.phase === 1 && a.age === 10) {
      const live = views();
      for (let i = 1; i < size; i += 2) {
        const s = live[i].lane;
        if (s.essence >= 150) command(clients[i], "summon", 2, s.used / 3);
      }
    }
    play(r, 1);
  }
  assert.equal(a.phase, 3);
  assert.equal(a.forfeit, 0);
  assert.equal(a.winner, 1);
  assert.equal(a.hearts[0], 0);
  assert.ok(a.hearts[1] > 0);
  assert.deepEqual(views().map(v => v.outcome), peers.map((_, i) => i % 2 ? "Victory" : "Defeat"));
});

test("missing writer freezes, impostor cannot take seat, rejoin drops pending input; stalled peer forfeits", () => {
  const r = running(4), {a, peers, step} = r;
  const [p, q] = peers;
  issue(p, a, "hire");
  const other = {player: 90, duelist: structuredClone(p.duelist)};
  step(0.1, [...peers.slice(1), other]);
  assert.equal(a.missing, 1);
  assert.equal(a.age, 0);
  assert.equal(seat(a, other.player), -1);
  play(r, 2);
  assert.equal(a.missing, 0);
  assert.equal(arena.follow(a, {}).lanes[0].miners, 1);
  for (let j = 0; j < 210 && a.phase !== 3; j++) {
    for (const peer of peers) if (peer !== q) contact(peer.duelist, a, 4);
    step(0.1);
  }
  assert.equal(a.phase, 3);
  assert.equal(a.winner, 0);
  assert.equal(seat(a, q.player), -1);
  play(r, 1);
  assert.equal(seat(a, q.player), -1);
  for (const t of peers) if (t !== q) issue(t, a, "ready");
  step();
  assert.equal(a.phase, 0);
  assert.equal(a.ready, 0);
});

for (const size of [2, 4]) test(`${size} from normal purchases through Overdrive and Heart loss`, () => {
  const r = running(size), {a, peers} = r;
  const plan = [[2,2],[0,3],[1,9],[0,8],[3,20],[3,21],[4,7],[3,22],[3,19],[2,4],
    [5,30],[3,26],[3,27],[4,10],[5,34],[3,25],[3,28],[3,24],[3,29],[3,32],[3,33],[3,38],[3,39]];
  const cache = {};
  function all(key, arg, cell) {
    for (const t of peers) assert.ok(issue(t, a, key, arg, cell));
    play(r, 1);
    assert.equal(a.rejected, 0, key);
  }
  const lane = () => arena.follow(structuredClone(a), cache).lanes[0];
  for (let w = 1; w <= 50 && a.phase !== 3; w++) {
    assert.equal(a.wave, w);
    play(r, 300);
    if (w === 6) all("hire");
    if (lane().used >= lane().cap - 10 && lane().cap < 100) all("expand");
    if (w % 2 && lane().gold >= 20) all("curse", 0);
    while (plan.length && costs[plan[0][0]] <= lane().essence && supply[plan[0][0]] + lane().used <= lane().cap)
      all("summon", ...plan.shift());
    if (!plan.length) for (let j = 0; j < 60; j++) {
      const s = lane();
      if (s.grid[j] === j + 1 && !s.up[j] && costs[s.tier[j]] <= s.essence) all("evolve", j);
    }
    play(r, 400 - a.age);
    assert.equal(a.phase, 2);
    if (w >= 21) assert.equal(lane().army.kind[lane().allies], 26);
    for (let n = 0; n < 5000 && a.phase === 2; n++) {
      if (n === 63) r.writer.game = null;
      play(r, 1);
    }
  }
  assert.ok(a.wave >= 22, `ended at ${a.wave}`);
  assert.equal(a.phase, 3);
  assert.equal(a.winner, 2);
});
