import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../court.js";
import { panel, dock, modes, status } from "../duelHud.js";

for (const [w, h] of [[320, 568], [720, 720], [844, 390]]) test(`PvP touch paths at ${w} by ${h}`, () => {
  let target = "";
  const btn = (id, text, x, y, width) => {
    assert.ok(width >= 48 && x >= width / 2 && x + width / 2 <= w && y >= 26 && y <= h - 26, id);
    return target === text;
  };
  const draw = { w, h, btn, line: () => {} };
  const a = {size: 4, ready: 0, hearts: [1000,1000], a1: {}, b1: {}, a2: {}, b2: {}};
  const ui = {a, size: 4, mine: 0, watch: 0, screen: "lobby", lane: create("pvp")};
  for (const name of ["1v1", "2v2"]) {
    target = name;
    assert.equal(modes(draw, w / 2, h * 0.72, Math.min(160, (w - 42) / 2)), name);
  }
  target = "Ready";
  assert.equal(panel(ui, draw).action, "ready");
  ui.screen = "play";
  target = "Scout";
  assert.equal(status(ui, draw).action, "next");
  assert.deepEqual(dock(ui.lane, -1, false).map(r => r.action), ["hire", "speed", "expand", "drawer", "heart"]);
  assert.equal(dock(ui.lane, 0, false).length, 6);
  target = "Leave";
  assert.equal(status(ui, draw).action, "confirm");
  ui.screen = "confirm";
  target = "Forfeit";
  assert.equal(panel(ui, draw).action, "leave");
  ui.screen = "result";
  target = "Rematch";
  assert.equal(panel(ui, draw).action, "ready");
});

test('Cancel works without an arena or player record',()=>{
  for(const size of [2,4]){
    const lines=[];
    const op=panel({screen:'connecting',size},{w:320,h:568,line:(id,text)=>lines.push(text),btn:(id,text)=>text==='Cancel'});
    assert.ok(lines.includes('Connecting to arena…'));
    assert.equal(op.action,'leave');
  }
});
