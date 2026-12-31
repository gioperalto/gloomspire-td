import * as shifts from "../mineClient.js";
import * as rules from "../mineRules.js";
import * as foreman from "../foreman.js";
import { schema as shaftFields } from "../shaft.js";
import { tileX, tileZ } from "../board.js";
import * as profiles from "../progression.js";
import * as accrual from "../accrual.js";
import { packChoice, readChoice } from "../duelist.js";
import test from "node:test";
import assert from "node:assert/strict";
import { schema as mailbox, contact, issue } from "../duelist.js";
import { schema, referee, seat } from "../arena.js";
import * as arena from "../arena.js";
import { connectView, command } from "../duelView.js";
import { act, costs, create, expansion, supply, tick } from "../court.js";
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
function table(a, t, live = { name: "first", arena: a, peers: [t] }) {
  const source = readFileSync(new URL("../table.js", import.meta.url), "utf8");
  let action, frame;
  const dolls = new Float32Array(272*16);
  const step = runInNewContext(source.replace(/^import .*$/gm, "").replace("export function step", "function step") + "\nstep", {
    create, act, tick, view, pick, focus, tileX, tileZ, connectView, command, profiles, readChoice, packChoice, accrual, shifts, mineRules:live.rules,
    spawn: data => data, on() {}, buffers: { dolls },
    canvas: { width: 720, height: 720 }, room: live, me: t.player,
    having: key => key === "arena" ? [{ arena: live.arena }] : key === "foreman" ? [{foreman:live.hall}] :
      key === "shaft" ? (live.shafts || []).map(shaft=>({shaft})) : live.peers,
    hud(s, ui) {
      frame = { s, ...ui, dolls };
      return typeof action === "object" ? action : action ? { action } : null;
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
  const plan = [[2,2], [0,3], [1,8], [0,7], [3,17], [3,18], [4,6], [3,16], [3,19], [2,1], [5,25], [3,22], [3,23], [5,28]];
  const cache = {};
  function all(key, arg, cell) {
    for (const t of peers) assert.ok(issue(t, a, key, arg, cell));
    play(r, 1);
    assert.equal(a.rejected, 0, key);
  }
  const lane = () => arena.follow(structuredClone(a), cache).lanes[0];
  for (let w = 1; w <= 50 && a.phase !== 3; w++) {
    assert.equal(a.wave, w);
    const duration = w > 20 ? 100 : 400;
    assert.equal(lane().left, duration);
    play(r, w > 20 ? 30 : 300);
    if (w > 20) {
      const before = structuredClone(lane().grid);
      assert.ok(issue(peers[0], a, "summon", 0, 39));
      play(r, 1);
      assert.equal(a.rejected & 1, 1);
      assert.deepEqual(lane().grid, before);
    }
    if (w === 6) all("hire");
    if (lane().used >= lane().cap - 6 && lane().cap < 60 && lane().gold >= expansion(lane())) all("expand");
    if (w % 2 && lane().gold >= 20) all("curse", 0);
    while (w <= 20 && plan.length && costs[plan[0][0]] <= lane().essence && supply[plan[0][0]] + lane().used <= lane().cap)
      all("summon", ...plan.shift());
    if (!plan.length) for (let j = 0; j < 40; j++) {
      const s = lane();
      if (s.grid[j] === j + 1 && !s.up[j] && costs[s.tier[j]] <= s.essence) all("evolve", j);
    }
    play(r, duration - a.age - 1);
    assert.equal(a.phase, 1);
    assert.equal(arena.follow(structuredClone(a), {}).lanes[0].left, 1);
    play(r, 1);
    assert.equal(a.phase, 2);
    assert.equal(a.age, 0);
    const fresh = arena.follow(structuredClone(a), {});
    assert.ok(fresh.lanes.every(s => s.phase === "battle" && s.left === 0));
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

for (const [mode,size] of [['1v1',2],['2v2',4]]) test(`${mode} connects continuously or cancels before initialization`, () => {
  for (const cancel of [true,false]) {
    const a=record(schema), t={player:1,duelist:record(mailbox)}, step=table(a,t);
    step(mode);
    assert.equal(step().connecting,size);
    assert.equal(step(cancel?'leave':undefined).connecting,size);
    assert.equal(!!step().connecting,!cancel);
    a.code=17;
    assert.equal(step().duel?.screen,cancel?undefined:'wait');
    referee(a,[t],.05,1,{});
    assert.equal(step().duel?.screen,cancel?undefined:'lobby');
    assert.equal(t.duelist.want,cancel?0:size);
  }
});

test('camera only kicks for the active viewed battle, never under reduced motion',()=>{
  const source=readFileSync(new URL('../table.js',import.meta.url),'utf8');
  function path(done,shake,center,reduceMotion=false){
    const lane=Object.assign(create('pvp'),{phase:'battle',done,shake});
    const duel={lane,center:center && {...lane,...center},screen:'play',a:{fraction:0}};
    const step=runInNewContext(source.replace(/^import .*$/gm,'').replace('export function step','function step')+'\n()=>{step(.05);return cameraRig.at[3]}',{
      create,view,focus,tileX,tileZ,connectView:()=>duel,spawn:data=>data,on(){},buffers:{dolls:new Float32Array(272*16)},
      canvas:{width:390,height:844},room:{name:'test'},me:{reduceMotion},having:()=>[],hud(){}
    });
    return Array.from({length:106},step);
  }
  const quiet=path(false,0),hit=path(false,7);
  assert.notDeepEqual(hit,quiet);
  assert.deepEqual(path(true,7),quiet);
  assert.deepEqual(path(true,7,{done:false,shake:0}),quiet);
  assert.deepEqual(path(true,0,{done:false,shake:7}),hit);
  assert.deepEqual(path(true,7,{done:true,shake:7}),quiet);
  assert.deepEqual(path(true,0,{done:false,shake:7},true),path(false,0,null,true));
});
for (const mode of ["solo", "reflex", "1v1", "2v2"]) test(mode + " confirms only valid unlocked builds and persists the exact draft", () => {
  const a = record(schema), t = { player:1, duelist:record(mailbox) };
  a.code = 45;
  const step = table(a,t), p = t.duelist;
  for (const arg of [7,8,9,1.2,null]) {
    step({action:mode,arg});
    const frame = step();
    assert.equal(frame.started,false);
    assert.equal(p.want,0);
    assert.equal(p.chosenClass,0);
  }
  p.prestige = 2;
  const picks = [1,0,2,6,1,2], arg = packChoice(8,picks);
  step({action:mode,arg});
  const frame = step();
  assert.equal(frame.profile,p);
  assert.deepEqual(profiles.selected(p),{id:8,picks});
  if (mode.includes("v")) {
    assert.equal(p.choice,arg);
    assert.equal(frame.duel.screen,"wait");
  } else {
    assert.equal(frame.s.builder,8);
    assert.deepEqual(frame.s.picks,picks);
    frame.s.phase="lost";
    step(mode);
    assert.deepEqual(step().s.picks,picks);
  }
});

test("the home screen can Prestige at the fractional cap and resets locked choices",()=>{
  const t={player:1,duelist:record(mailbox)},step=table(record(schema),t);
  Object.assign(t.duelist,{xp:812,xpFraction:500000,chosenClass:5});
  step("promote");
  assert.equal(t.duelist.prestige,1);
  assert.equal(t.duelist.chosenClass,0);
  assert.equal(profiles.experience(t.duelist),0);
});


test("Custom tiles and deployed units carry source IDs without lifting projectile targets", () => {
  const t={player:1,duelist:record(mailbox)}, step=table(record(schema),t);
  t.duelist.prestige=2;
  step({action:"solo",arg:packChoice(8,[1,2,6,0,2,1])});
  const {s,dolls}=step();
  assert.ok(act(s,"summon",2,2));
  step();assert.equal(dolls[13],6);
  step("ready");assert.equal(dolls[13],6);
  assert.equal(dolls[29],0);
  assert.doesNotMatch(readFileSync(new URL("../host.js",import.meta.url),"utf8"),/d\.aim\.xyz/);
});

for (const mode of ["solo", "reflex"]) test(`${mode} rejects Hire without its owner and credits the restored owner's retry`, () => {
  const t = { player: 1, duelist: record(mailbox) }, p = t.duelist;
  const live = { name: "first", arena: record(schema), peers: [t] };
  const step = table(live.arena, t, live);
  step(mode);
  const s = step().s;
  live.peers = [];
  step("hire");
  assert.deepEqual([s.miners, s.essence], [1, 175]);
  live.peers = [t];
  step("hire");
  assert.deepEqual([s.miners, s.essence], [2, 115]);
  for (let n = 0; n < 8000 && s.phase !== "lost"; n++) step();
  assert.equal(s.phase, "lost");
  if (mode === "solo") assert.equal(s.wave, 5);
  assert.deepEqual([p.xp, p.runMode], [(s.wave - 1) * 5, 0]);
});

for (const mode of ["solo", "reflex"]) test(`${mode} cannot accept orders for a replacement profile with a copied ticket`, () => {
  const t = { player: 1, duelist: record(mailbox) };
  const live = { name: "first", arena: record(schema), peers: [t] };
  const step = table(live.arena, t, live);
  step(mode);
  const s = step().s, replacement = structuredClone(t);
  live.peers = [replacement];
  step("hire");
  step("ready");
  assert.deepEqual([s.phase, s.miners, s.essence], ["build", 1, 175]);
  live.peers = [t];
  step("hire");
  for (let n = 0; n < 8000 && s.phase !== "lost"; n++) step();
  assert.equal(s.phase, "lost");
  assert.ok(t.duelist.xp > 0);
  live.peers = [replacement];
  step();
  assert.equal(replacement.duelist.xp, 0);
  assert.notEqual(replacement.duelist.runMode, 0);
});

function awayAtLoss(mode, replacement, hire = true) {
  const p = record(mailbox), t = { player: 1, duelist: p };
  const live = { name: "first", arena: record(schema), peers: [t] };
  const step = table(live.arena, t, live);
  step({ action: mode, arg: 1 });
  const s = step().s;
  if (hire) step("hire");
  step("ready");
  assert.equal(s.phase, "battle");
  const clone = structuredClone(t);
  live.peers = replacement ? [clone] : [];
  for (let n = 0; n < 8000 && s.phase !== "lost"; n++) step();
  assert.equal(s.phase, "lost");
  assert.ok(s.wave > 1);
  assert.equal(p.xp, 0);
  assert.ok(p.runMode);
  return { p, t, live, step, s, clone };
}

for (const mode of ["solo", "reflex"]) for (const replacement of [false, true]) {
  for (const home of [false, true]) test(`${mode} defers lethal tick with ${replacement ? "clone" : "missing record"}, ${home ? "Home" : "stay"}`, () => {
    const { p, t, live, step, s, clone } = awayAtLoss(mode, replacement);
    if (home) step("quit");
    assert.equal(step().started, !home);
    assert.equal(p.xp, 0);
    assert.deepEqual(clone.duelist, p);
    live.peers = [{ ...t }]; // new native wrapper, same owner profile
    step();
    step();
    assert.deepEqual([p.xp, p.runMode, p.runId], [(s.wave - 1) * 5, 0, 1]);
    live.peers = [clone];
    step();
    assert.equal(clone.duelist.xp, 0);
    assert.ok(clone.duelist.runMode);
  });
}

for (const mode of ["solo", "reflex"]) {
  test(`${mode} Retry waits for the launching profile and settles before the next ticket`, () => {
    const { p, t, live, step, s, clone } = awayAtLoss(mode, true);
    step(mode);
    assert.deepEqual(clone.duelist, p);
    assert.equal(step().s, s);
    live.peers = [t];
    step(mode);
    const next = step().s;
    assert.deepEqual([next.phase, next.builder, p.runId, p.xp], ["build", 1, 2, (s.wave - 1) * 5]);
    step("quit");
    assert.deepEqual([p.runMode, p.xp], [0, (s.wave - 1) * 5]);
  });

  test(`${mode} stale Retry cannot overwrite a superseding ticket`, () => {
    const { p, t, live, step } = awayAtLoss(mode, false);
    assert.ok(profiles.beginRun(p, t.player, mode));
    live.peers = [t];
    step(mode);
    step("quit");
    assert.deepEqual([p.runId, p.xp, p.runMode], [2, 0, mode === "solo" ? 1 : 2]);
  });

  test(`${mode} idle loss still closes on delayed return without XP`, () => {
    const { p, t, live, step } = awayAtLoss(mode, true, false);
    step("quit");
    live.peers = [t];
    step();
    assert.deepEqual([p.runId, p.xp, p.runMode], [1, 0, 0]);
  });
}

for (const mode of ["solo", "reflex"]) test(`${mode} closes an absent owner's active quit without paying cleared waves`, () => {
  const p = record(mailbox), t = { player: 1, duelist: p };
  const live = { name: "first", arena: record(schema), peers: [t] };
  const step = table(live.arena, t, live);
  step(mode);
  const s = step("hire").s;
  step("ready");
  for (let n = 0; n < 2000 && s.wave === 1; n++) step();
  assert.equal(s.wave, 2);
  live.peers = [];
  step("quit");
  assert.ok(p.runMode);
  live.peers = [t];
  assert.equal(step().started, false);
  assert.deepEqual([p.xp, p.runMode], [0, 0]);
});

for (const mode of ["solo", "reflex"]) test(`${mode} grants once on loss, never on quit; retry uses the same class`,()=>{
  const p = record(mailbox), t = {player:1,duelist:p}, step = table(record(schema),t);
  step({action:mode,arg:1});
  const first = step().s;
  step("hire");step("ready");
  for (let n=0;n<2000 && first.wave===1 && first.phase!=="lost";n++) step();
  assert.ok(first.wave>1);
  step("quit");assert.equal(profiles.experience(p),0);assert.equal(p.runMode,0);
  step({action:mode,arg:1});
  const s=step().s;
  step("hire");
  for (let n=0;n<8000 && s.phase!=="lost";n++) step(s.phase==="build"?"ready":undefined);
  assert.equal(s.phase,"lost");assert.ok(s.wave>1);
  const expected = (s.wave-1)*5;
  assert.equal(profiles.experience(p),expected);
  step();step();assert.equal(profiles.experience(p),expected);
  step(mode);assert.equal(step().s.builder,1);
  step("quit");assert.equal(profiles.experience(p),expected);
});

function duelPair(t, code, choice = 1) {
  const a = { ...record(schema), code }, writer = {};
  const rival = { player: 2, duelist: record(mailbox) }, peers = [t, rival];
  const live = { name: "first", arena: a, peers };
  let frame = table(a, t, live), now = 0;
  function step() { referee(a, peers, 0.05, now += 0.05, writer); }
  function advance(key) {
    contact(rival.duelist, a, 2);
    const ui = frame(key);
    step();
    return ui;
  }
  advance({ action: "1v1", arg: choice });
  function ready() {
    assert.ok(issue(rival, a, "ready"));
    advance("ready");
    assert.equal(a.phase, 1);
  }
  function finish() {
    for (let n = 0; n < 12000 && a.phase !== 3; n++) advance();
    assert.equal(advance().duel.screen, "result");
    assert.deepEqual([a.cleared, a.active[0], a.forfeit], [5, 1, 0]);
  }
  return { a, rival, live, advance, step, ready, finish,
    frame: key => frame(key), reload() { frame = table(a, t, live); } };
}

function afterClear() {
  const t = { player: 1, duelist: record(mailbox) }, pair = duelPair(t, 1234);
  pair.ready();
  pair.advance("hire");
  for (let n = 0; n < 2000 && !pair.a.cleared; n++) pair.advance();
  assert.deepEqual([pair.a.cleared, pair.a.active[0], t.duelist.runMode], [1, 1, 3]);
  return { ...pair, t, p: t.duelist };
}

test("a seated first result after a menu detour pays the cleared wave only to the launching profile", () => {
  const { a, live, rival, frame, t, p, step } = afterClear();
  live.name = "second";
  live.arena = { ...record(schema), code: 1235 };
  assert.equal(frame().started, false);
  step();
  assert.deepEqual([p.code, p.want, a.missing], [1235, 0, 1]);
  contact(rival.duelist, a, 0);
  step();
  assert.deepEqual([a.phase, a.forfeit, seat(a, t.player)], [3, 2, 0]);
  live.name = "first";
  live.arena = a;
  const copy = structuredClone(t);
  live.peers = [copy];
  frame();
  assert.deepEqual([copy.duelist.xp, copy.duelist.runMode], [0, 3]);
  live.peers = [t];
  frame();
  assert.deepEqual([p.xp, p.runMode, p.runId], [10, 0, 1]);
  frame();
  assert.equal(p.xp, 10);
});

for (const missing of ["arena", "owner", "both"]) test(`Connecting Cancel before a rival forfeits closes the exact run with missing ${missing}`, () => {
  const { a, rival, t, p, frame, live, step } = afterClear();
  if (missing !== "owner") live.arena = undefined;
  if (missing !== "arena") live.peers = [rival];
  const ui = frame("leave");
  assert.equal(ui.duel, null);
  assert.equal(ui.connecting, 2);
  const immediate = [p.want, p.runMode];
  contact(rival.duelist, a, 0);
  step();
  assert.equal(a.phase, 3);
  live.arena = a;
  live.peers = [t, rival];
  assert.ok(!frame().connecting);
  frame();
  assert.deepEqual([p.xp, p.want, p.runMode, p.runId], [0, 0, 0, 1]);
  assert.deepEqual(immediate, missing === "arena" ? [0, 0] : [2, 3]);
});

test("a temporary unrelated profile cannot consume the missing owner's Cancel", () => {
  const { a, live, rival, frame, t, p, step } = afterClear();
  live.peers = [];
  live.arena = undefined;
  assert.equal(frame("leave").connecting, 2);
  const other = structuredClone(t);
  other.duelist.receiptCode = other.duelist.code = 1235;
  live.peers = [other];
  frame();
  assert.deepEqual([other.duelist.runMode, other.duelist.want], [3, 2]);
  contact(rival.duelist, a, 0);
  step();
  live.arena = a;
  live.peers = [t];
  frame();
  assert.deepEqual([p.xp, p.want, p.runMode], [0, 0, 0]);
});

for (const newer of [true, false]) test(`pending Cancel ignores a ${newer ? "higher-ID" : "copied"} replacement ticket`, () => {
  const { a, live, rival, frame, t, p, step } = afterClear();
  live.peers = [];
  live.arena = undefined;
  assert.equal(frame("leave").connecting, 2);
  const other = structuredClone(t);
  if (newer) Object.assign(other.duelist, { code: 1235, receiptCode: 1235, runId: 2, receiptRun: 2 });
  const before = { ...other.duelist };
  live.peers = [other];
  frame();
  assert.deepEqual(other.duelist, before);
  contact(rival.duelist, a, 0);
  step();
  assert.equal(a.phase, 3);
  live.arena = a;
  live.peers = [t];
  frame();
  frame();
  assert.deepEqual([p.xp, p.want, p.runMode, p.runId], [0, 0, 0, 1]);
});

test("a replacement while the arena is visible cannot rebind the displayed Cancel", () => {
  const { a, live, rival, frame, t, p, step } = afterClear();
  const other = structuredClone(t);
  Object.assign(other.duelist, { code: 1235, receiptCode: 1235, runId: 2, receiptRun: 2 });
  const before = { ...other.duelist };
  live.peers = [other];
  frame();
  live.arena = undefined;
  assert.equal(frame("leave").connecting, 2);
  contact(rival.duelist, a, 0);
  step();
  live.arena = a;
  live.peers = [t];
  frame();
  assert.deepEqual([p.xp, p.want, p.runMode], [0, 0, 0]);
  assert.deepEqual(other.duelist, before);
});

test("the previous match ID in a cleared lobby does not block a replacement record", () => {
  const { a, live, rival, frame, t, step } = afterClear();
  contact(rival.duelist, a, 0);
  step();
  assert.equal(frame("ready").duel.screen, "result");
  step();
  assert.deepEqual([a.phase, a.matchId], [0, 1]);
  live.peers = [structuredClone(t)];
  assert.equal(frame().duel?.screen, "lobby");
});

test("a pending Cancel must not close a newer run for the returning owner", () => {
  const { live, frame, t, p } = afterClear();
  live.peers = [];
  assert.equal(frame("leave").connecting, 2);
  assert.ok(profiles.beginRun(p, t.player, "1v1"));
  live.peers = [t];
  frame();
  assert.deepEqual([p.runId, p.runMode, p.xp], [2, 3, 0]);
});

test("an active snapshot without the launch field cannot open a ticket or crash rejoin", () => {
  const t = { player: 1, duelist: record(mailbox) };
  const { ready, live, a, frame } = duelPair(t, 1234);
  ready();
  live.arena = { ...a, runIds: undefined };
  frame();
  assert.equal(t.duelist.runId, 0);
  live.arena = a;
  frame();
  assert.equal(t.duelist.runId, 1);
});

test("cold first build in a second room pays, including a direct rematch without a lobby", () => {
  const t = { player: 1, duelist: record(mailbox) }, p = t.duelist;
  const first = duelPair(t, 1234);
  first.ready();
  first.advance("hire");
  first.finish();
  assert.equal(p.xp, 50);
  const second = duelPair(t, 1235), games = [];
  for (const id of [1, 2]) {
    second.ready();
    if (id === 1) second.reload(); // Ready consumed; no local frame of the new game yet.
    second.advance("hire");
    second.finish();
    games.push([p.receiptCode, p.receiptMatch, p.runId, p.xp]);
  }
  assert.deepEqual(games, [[1235, 1, 2, 100], [1235, 2, 3, 150]]);
});

test("only a live, unlocked, intact receipt restores the pinned selection", () => {
  const p = { ...record(mailbox), prestige: 2 }, t = { player: 1, duelist: p };
  const picks = [1, 2, 0, 6, 1, 2];
  const { a, advance, ready } = duelPair(t, 1234, packChoice(8, picks));
  ready();
  advance();
  assert.equal(p.receiptRun, 1);
  assert.ok(profiles.choose(p, 2));
  for (const change of [{ runMode: 0 }, { runId: 2 }, { prestige: 1 }, { receiptChoice: 2 }, { receiptSeat: 2 }]) {
    const other = { ...p, ...change };
    connectView({}, { player: 1, duelist: other }, a, "first");
    assert.equal(other.chosenClass, 2);
  }
  connectView({}, t, a, "first");
  assert.deepEqual(profiles.selected(p), { id: 8, picks });
});

for (const custom of [false, true]) test(`rejoining restores the pinned ${custom ? "Custom draft" : "Lycan"} after confirming elsewhere`, () => {
  const p = record(mailbox), t = { player: 1, duelist: p };
  const picks = [1, 2, 0, 6, 1, 2];
  if (custom) p.prestige = 2;
  const choice = custom ? packChoice(8, picks) : 1;
  const { a, live, advance, ready, finish } = duelPair(t, 1234, choice);
  ready();
  advance("hire");
  const pinned = profiles.selected(p);
  live.name = "second";
  live.arena = { ...record(schema), code: 1235 };
  const other = custom ? packChoice(8, [0, 1, 2, 0, 1, 2]) : 2;
  advance({ action: "1v1", arg: other });
  assert.equal(advance("leave").duel.screen, "wait");
  assert.notDeepEqual(profiles.selected(p), pinned);
  assert.deepEqual([p.want, p.runId, a.missing], [0, 1, 1]);
  live.name = "first";
  live.arena = a;
  assert.equal(advance().duel.lane.builder, pinned.id);
  assert.deepEqual([a.missing, p.choice], [0, choice]);
  const restored = profiles.selected(p);
  finish();
  ready();
  advance("hire");
  finish();
  assert.deepEqual([restored, profiles.selected(p), a.choices[0], p.runId, p.xp], [pinned, pinned, choice, 2, 100]);
});

test("a short visit to another menu restores the seated faction and pays both games across rematch", () => {
  const p = record(mailbox);
  const { a, rival, live, advance, ready, finish } = duelPair({ player: 1, duelist: p }, 1234);
  const games = [];
  for (const id of [1, 2]) {
    ready();
    assert.deepEqual([a.matchId, a.phase], [id, 1]);
    const builder = advance("hire").duel.lane.builder;
    assert.equal(a.acted, 1);
    if (id === 1) {
      live.name = "second";
      live.arena = { ...record(schema), code: 1235 };
      assert.equal(advance().started, false);
      assert.deepEqual([p.want, p.choice, a.missing], [0, 0, 1]);
      live.name = "first";
      live.arena = a;
      assert.equal(advance().duel.lane.builder, 1);
      assert.equal(a.missing, 0);
    }
    finish();
    games.push([builder, a.choices[0], p.choice, p.chosenClass, p.runId, p.xp]);
  }
  assert.deepEqual(games, [[1, 1, 1, 1, 1, 50], [1, 1, 1, 1, 2, 100]]);
  assert.equal(rival.duelist.xp, 0);
});

for(const size of [2,4]) test(`${size} seats: actual table pays only the owner's cleared waves at the result`,()=>{
  const a=record(schema), writer={}, peers=Array.from({length:size},(_,i)=>({player:i+1,duelist:record(mailbox)}));
  const t=peers[0],step=table(a,t);
  let now=0;
  function advance(key){
    for(const other of peers.slice(1)) contact(other.duelist,a,size,2);
    const view=step(key);
    referee(a,peers,.05,now+=.05,writer);
    return view;
  }
  advance();advance({action:size===2?"1v1":"2v2",arg:1});advance();
  for(const other of peers.slice(1)) assert.ok(issue(other,a,"ready"));
  advance("ready");advance();assert.equal(a.phase,1);
  advance("hire");
  for(let i=0;i<12000 && a.phase!==3;i++)advance();
  assert.equal(a.phase,3);assert.ok(a.cleared>0);assert.equal(a.active[0],1);
  advance();advance();assert.equal(profiles.experience(t.duelist),a.cleared*10);
  for(const other of peers.slice(1))assert.equal(profiles.experience(other.duelist),0);
  assert.equal(t.duelist.runMode,0);
  const xp=profiles.experience(t.duelist);
  for(const other of peers.slice(1))assert.ok(issue(other,a,"ready"));
  advance("ready");advance();assert.equal(a.phase,1);
  advance("leave");advance();assert.equal(profiles.experience(t.duelist),xp);
  assert.equal(t.duelist.runMode,0);
});

for (const custom of [false,true]) test(`Ready detour before first build: ${custom?'Custom':'Lycan'} earns both payments`,()=>{
  const p={...record(mailbox),prestige:2}, t={player:1,duelist:p};
  const choice=custom?packChoice(8,[1,2,0,6,1,2]):1;
  const {a,ready,advance,finish,live,frame,reload}=duelPair(t,1234,choice);
  ready();
  assert.equal(p.runId,0);
  live.name='second';live.arena={...record(schema),code:1235};
  frame({action:'1v1',arg:2});frame('leave');
  assert.equal(p.chosenClass,2);
  live.name='first';live.arena=a;
  if(custom)reload();
  for(const id of [1,2]){
    if(id===2)ready();
    assert.equal(advance('hire').duel.lane.builder,choice&15);
    assert.deepEqual([p.runId,p.receiptChoice,p.chosenClass],[id,choice,choice&15]);
    finish();assert.equal(p.xp,50*id);
  }
});

test('Cancel survives an unrelated arena observation and a stale result with a copied profile',()=>{
  const {a,rival,frame,t,p,step,live}=afterClear();
  const copy=structuredClone(t);
  live.peers=[];live.arena=undefined;
  assert.equal(frame('leave').connecting,2);
  contact(rival.duelist,a,0);step();
  assert.equal(a.phase,3);
  live.name='second';live.arena={...a,code:1235};live.peers=[copy]; frame();
  live.name='first';live.arena=a;frame();frame();
  assert.equal(copy.duelist.xp,0);
  live.peers=[t];frame();frame();
  assert.deepEqual([p.xp,p.runMode,p.want],[0,0,0]);
});

for(const id of [1,8])test(`lost owner: Connecting retains builder ${id}`,()=>{
  const t={player:1,duelist:{...record(mailbox),prestige:2}};
  const {live,ready,frame}=duelPair(t,1234,packChoice(id,[1,2,0,6,1,2]));
  ready();frame();live.peers=[];
  const ui=frame();assert.equal(ui.connecting,2);assert.equal(ui.connectingClass,id);
});

test('2v2 mid-combat host handoff freezes all four lanes and resumes identically',()=>{
  const r=running(4),{a,peers,writer}=r;
  for(const t of peers)assert.ok(issue(t,a,'summon',0,1));
  play(r,455);assert.equal(a.phase,2);
  const snapshot=structuredClone(a), game=structuredClone(writer.game), next={};
  for(let j=0;j<50;j++){
    for(const peer of peers.slice(1))contact(peer.duelist,a,4);
    referee(a,peers.slice(1),.05,24+j*.05,next);
  }
  assert.equal(a.missing,1);assert.equal(a.age,snapshot.age);
  for(const peer of peers)contact(peer.duelist,a,4);
  referee(a,peers,.05,26.5,next);
  assert.equal(a.missing,0);assert.equal(a.age,snapshot.age+1);
  const baseline={game,version:snapshot.version,code:snapshot.code};
  referee(snapshot,peers,.05,26.5,baseline);
  assert.deepEqual(next.game,baseline.game);
});

test('fresh table after native-width profile round trip preserves XP and never replays a settled result',()=>{
  const {a,rival,t,p,step,frame}=afterClear();
  p.xpFraction=750000;
  contact(rival.duelist,a,0);step();frame();
  assert.equal(profiles.experience(p),10.75);
  const rebuilt=record(mailbox);
  for(const [k,type] of Object.entries(mailbox))rebuilt[k]=new (type==='u8'?Uint8Array:Uint32Array)([p[k]])[0];
  const fresh=table(a,{player:t.player,duelist:rebuilt});
  fresh();fresh();assert.equal(profiles.experience(rebuilt),10.75);
  assert.equal(rebuilt.runMode,0);
});

test('late 2v2 view and replacement referee catch up in bounded batches, never exposing a partial lane',()=>{
  const r=running(4),{a,peers,writer}=r;
  for(const t of peers)assert.ok(issue(t,a,'summon',0,1));
  play(r,455);const published=a.age;
  const c={}, fresh={};
  let d=connectView(c,peers[0],a,'first');
  assert.equal(d.screen,'sync');assert.ok(!d.lane&&!d.writable);
  assert.equal(c.cache.game.age,6);
  let steps=0;
  while(d.screen==='sync'&&steps++<100)d=connectView(c,peers[0],a,'first');
  assert.equal(d.screen,'play');assert.deepEqual(c.cache.game,writer.game);
  for(let i=1;i*6<published;i++){
    referee(a,peers,.05,(a.beat-1)/2,fresh,6);
    assert.equal(a.age,published);assert.equal(fresh.game.age,i*6);
  }
  referee(a,peers,0,(a.beat-1)/2,fresh,6);
  assert.deepEqual(fresh.game,writer.game);
});

function mineTable() {
  const t={player:1,duelist:record(mailbox),pickaxe:{}}, hall={...record(foreman.schema),code:31,beat:1};
  const live={name:'town',arena:record(schema),peers:[t],hall,shafts:[],rules};
  const step=table(live.arena,t,live);
  const advance=()=>foreman.advance(hall,live.shafts,live.peers,.1,()=>0,()=>record(shaftFields));
  step('goblin');advance();
  return {t,hall,live,step,advance};
}

function unobservedDeposit() {
  const w=mineTable();
  for(const arg of [2,2,4,9]) {
    w.step({action:'mine',arg});
    for(let i=0;i<4;i++)w.advance();
  }
  assert.equal(rules.readMine(w.live.shafts[0].words).miners[0].bank,4);
  assert.equal(w.t.duelist.xp,0);
  return w;
}

test('a room detour cannot rebind an unobserved Goblin deposit to a copied profile',()=>{
  const {t,hall,live,step}=unobservedDeposit(), copy=structuredClone(t);
  live.peers=[copy];step();assert.equal(copy.duelist.xp,0);
  live.name='other';live.hall={code:37,beat:1};step();
  live.name='town';live.hall=hall;step();step();
  live.peers=[t];live.name='other';live.hall={code:37,beat:2};step();
  live.name='town';live.hall=hall;step();step();
  assert.deepEqual([copy.duelist.xp,t.duelist.xp],[0,2]);
});

test('Home during a missing shaft reconciles the accepted deposit before closing',()=>{
  const {t,live,step}=unobservedDeposit(), shafts=live.shafts;
  live.shafts=[];
  assert.ok(step({action:'mine',arg:20}).mine.loading);
  assert.equal(t.duelist.runMode,5);
  live.shafts=shafts;
  step();assert.ok(!step().mine);
  assert.deepEqual([t.duelist.xp,t.duelist.runMode],[2,0]);
});

test('Home exits a permanently missing assigned shaft after a bounded wait',()=>{
  const {t,live,step,hall}=unobservedDeposit();
  step();live.shafts=[];step({action:'mine',arg:20});
  assert.equal(t.duelist.runMode,5);
  for(let i=0;i<160;i++){hall.beat++;step();}
  assert.ok(!step().mine);
  assert.deepEqual([t.duelist.xp,t.duelist.runMode],[2,0]);
});

test('Help and Quit block held keys, unacknowledged steps and queued actions, not confirmation',()=>{
  const {t,step,advance}=mineTable();
  const blocked={action:'mine',arg:0,blocked:true};
  const start=step().mine.g.miners[0].pos;
  t.mineKeys={east:{held:true}};
  step();step({action:'mine',arg:10}); // queued behind the unacknowledged step
  for(let i=0;i<6;i++){step(blocked);advance();}
  const p=step(blocked).mine.g.miners[0];
  assert.deepEqual([p.pos,p.phase,t.pickaxe.walk],[start,0,0]);
  step();advance();
  assert.equal(step(blocked).mine.g.miners[0].pos,start+1);
  step({...blocked,arg:15});advance();
  assert.equal(step().mine.g.miners[0].phase,6);
});

test('Goblin key requests an immediate shift, no class vote or tower clock, then Home works', () => {
  const a=record(schema), t={player:1,duelist:record(mailbox),pickaxe:{}}, hall={code:31,beat:4};
  const live={name:'town',arena:a,peers:[t],hall,shafts:[]};
  const step=table(a,t,live);
  step('goblin');
  assert.equal(t.duelist.runMode,5);
  assert.equal(t.duelist.want,0);
  assert.equal(t.pickaxe.hall,hall.code);
  assert.equal(t.duelist.runId,1);
  const screen=step();
  assert.equal(screen.started,false);
  assert.ok(screen.mine.loading);
  step({action:'mine',arg:20});
  assert.equal(t.duelist.runMode,0);
  assert.ok(!step().mine);
  step('solo');
  assert.equal(step().s.mode,'solo');
  assert.equal(t.duelist.runId,2);
});

test('a cold home screen can enter Goblin Mode after an interrupted local court, without paying it',()=>{
  const a=record(schema), t={player:1,duelist:record(mailbox),pickaxe:{}}, hall={code:31,beat:4};
  const live={name:'town',arena:a,peers:[t],hall,shafts:[]};
  assert.ok(profiles.beginRun(t.duelist,1,'solo'));
  const step=table(a,t,live);
  step('goblin');assert.equal(t.duelist.runMode,5);
  assert.equal(t.duelist.runId,2);assert.equal(t.duelist.xp,0);
  live.hall={code:37,beat:1};live.name='other';
  assert.ok(step().mine.interrupted);
  step({action:'mine',arg:20});assert.equal(t.duelist.runMode,0);
});
