import { columns, tileX, tileZ } from "../board.js";
import test from "node:test";
import assert from "node:assert/strict";
import { act, create, payout, tick, waves, rates, names, evolved } from "../court.js";
import { options } from "../orders.js";
import { dock } from "../duelHud.js";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { pick, view } from "../view.js";
import * as profiles from "../progression.js";
import * as accrual from "../accrual.js";

for (const mode of ["solo", "reflex", "pvp"]) test(`${mode}: Overdrive vacant taps clear table selection and yard highlight`, () => {
  const source = readFileSync(new URL("../table.js", import.meta.url), "utf8");
  const pointer = {}, self = { player: 1, duelist: { chosenClass: 0 } };
  const duel = mode === "pvp" ? { screen: "play", writable: true, lane: create(mode), a: { fraction: 0 } } : null;
  let s, tile;
  const table = runInNewContext(source.replace(/^import .*$/gm, "").replace("export function step", "function step") +
    "\n({step, surface, floor, get selected() { return selected; }})", {
    create, act, tick, view, pick, tileX, tileZ, profiles, accrual, pointer,
    spawn: data => data, on() {}, buffers: { dolls: new Float32Array(272*16) },
    canvas: { width: 390, height: 844 }, room: { name: "test" }, me: self.player,
    having: key => key === "duelist" ? [self] : [], connectView: () => duel,
    hud(court, ui) { s = court; tile = ui.tile; if (!ui.started) return { action: mode }; },
  });
  table.step(0);
  table.step(0);
  const v = view(390, 844, duel ? 124 : 62, 149);
  function tap(x) {
    pointer.x = v.cx + x;
    pointer.y = v.cy + 16;
    table.surface.press.pressed = true;
    table.step(0);
    const { selected, floor: { yard: { chosen } } } = table;
    table.surface.press.pressed = false;
    table.step(0);
    return [selected, chosen, tile]; // HUD consumes the selection on the next frame.
  }
  s.wave = 20;
  assert.ok(act(s, "summon", 0, 21));
  assert.deepEqual(tap(0), [22, 23, 22]);
  assert.deepEqual(tap(0), [-1, 0, -1]);
  payout(s);
  assert.deepEqual(tap(0), [-1, 0, -1]);
  assert.deepEqual(tap(-46), [21, 22, 21]);
  assert.ok((duel ? dock : options)(s, tile, false).some(r => r.action === "evolve" && r.enabled));
  assert.deepEqual(tap(0), [-1, 0, -1]);
});

for (const mode of ["solo", "reflex"]) test(`${mode}: wave 20 is the final placement and manual start`, () => {
  const s = create(mode);
  s.wave = 19;
  payout(s);
  assert.equal(s.left, 400);
  assert.ok(act(s, "summon", 0, 2));
  assert.ok(act(s, "ready"));
  payout(s);
  assert.equal(s.wave, 21);
  assert.equal(s.left, 100);
  const before = structuredClone(s);
  assert.equal(act(s, "ready"), false);
  assert.equal(act(s, "summon", 0, 3), false);
  assert.deepEqual(s, before);
  assert.ok(act(s, "evolve", 2));
  for (let t = 0; t < 99; t++) tick(s);
  assert.equal(s.left, 1);
  assert.equal(s.phase, "build");
  assert.equal(act(s, "ready"), false);
  tick(s);
  assert.equal(s.phase, "battle");
  assert.equal(s.allies, 1);
  assert.equal(s.army.kind[1], 26);
  payout(s);
  assert.equal(s.left, 100);
  assert.ok(act(s, "sell", 2));
  assert.equal(act(s, "summon", 0, 2), false);
});

for (const menu of [options, dock]) test(`${menu.name}: Overdrive hides summon and manual start, not existing tower upgrades`, () => {
  const s = create();
  assert.ok(act(s, "summon", 0, 2));
  s.wave = 20;
  assert.equal(menu(s, 3, false).filter(r => r.action === "summon").length, 6);
  payout(s);
  for (const tile of [-1, 2, 3]) {
    const actions = menu(s, tile, false).map(r => r.action);
    assert.ok(!actions.includes("ready"));
    assert.ok(!actions.includes("summon"));
    if (tile === 2) assert.ok(actions.includes("evolve"));
    if (tile === -1 && menu === dock) assert.ok(actions.includes("heart"));
  }
  assert.equal(menu(s, -1, true).filter(r => r.action === "curse").length, 6);
});

// Reuse the same native boxes across the boundary: the old Ready hit target must disappear.
test("Overdrive replaces placement hints, hides Ready and shows the automatic countdown", () => {
  const nodes = [];
  const source = readFileSync(new URL("../hud.js", import.meta.url), "utf8");
  const draw = runInNewContext(source.replace(/^import .*$/gm, "").replace("export function hud", "function hud") + "\nhud", {
    canvas: { safeArea: [0, 0, 390, 844] }, clearWidth: a => a[2],
    fit: () => ({ put(b) { b.style = "visible"; } }),
    box() { const b = { press: {} }; nodes.push(b); return b; },
    columns, options, waves, rates, names, evolved,
  });
  const s = create();
  s.wave = 20;
  act(s, "summon", 0, 2);
  const frame = tile => {
    assert.ok(!draw(s, { started: true, tile }));
    return nodes.filter(b => b.style === "visible").map(b => b.text).join("\n");
  };
  assert.match(frame(39), /Row 8.*9 supply free/);
  assert.match(frame(-1), /Ready/);
  const ready = nodes.find(b => b.text.startsWith("Ready"));
  payout(s);
  ready.press.pressed = true;
  const home = frame(-1);
  assert.match(home, /Overdrive 21.*5s/);
  assert.doesNotMatch(home, /Ready|summon/i);
  assert.match(home, /no new towers/i);
  assert.doesNotMatch(frame(3), /Ready|summon/i);
  assert.match(frame(2), /Evolve/);
  assert.match(frame(-1), /Overdrive 21.*5s/);
});
