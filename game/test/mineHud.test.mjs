import test from "node:test";
import assert from "node:assert/strict";
import { mineHud } from "../mineHud.js";

let serial = 0;
function setup(width = 390, height = 844) {
  const p = {
    pos: 97, dir: 2, depth: 1, phase: 0, bag: 3, cap: 14, bank: 18, hp: 3,
    stamina: 80, fuel: 91, seconds: 420, stolen: 0, lost: 0, diamonds: 1,
    met: 0, immune: 0, stun: 0, offers: [3, 4, 0], perks: 0, event: 0, eventTick: 0,
  };
  const floor = { tiles: Array(195).fill(0), loose: Array(195).fill(0), warden: -1 };
  const visible = Array(195).fill(false);
  for (let i = 93; i <= 101; i++) visible[i] = true;
  const g = { seed: 71, tick: 12, miners: [p, null] };
  return { g, seat: 0, floor, visible, peerName: "Moss", earned: 7,
    width, height, now: 0, reduceMotion: false, run: ++serial };
}

function frame(ui, taps = []) {
  const lines = {};
  const code = mineHud(ui, (id, text, x, y, w, h, size, css, button = false, hold = false) => {
    assert.ok(!lines[id], `duplicate ${id}`);
    lines[id] = { text, x, y, w, h, size, css, button, hold };
    return button && taps.includes(id);
  });
  return { code, lines, text: Object.values(lines).map(l => l.text).join(" ") };
}

test("opaque shaft, lit terrain, facing and carried goods; darkness hides everything else", () => {
  const ui = setup();
  ui.floor.tiles[94] = 2;
  ui.floor.tiles[95] = 3;
  ui.floor.loose[96] = 5;
  const { code, lines, text } = frame(ui);
  assert.equal(code, 0);
  assert.match(lines.mineNight.css, /background:/);
  assert.equal(lines.mineNight.w, ui.width);
  assert.equal(lines.mineNight.h, ui.height);
  assert.match(text, /7:00/);
  assert.match(text, /3\/14/);
  assert.match(text, /bank.*18/i);
  assert.notEqual(lines.mineCell94.css, lines.mineCell95.css);
  assert.ok(lines.mineLoot96 && lines.mineSelf);
  ui.floor.tiles[0] = 11;
  ui.floor.warden = 1;
  ui.floor.loose[2] = 99;
  assert.deepEqual(frame(ui).lines, lines);
  ui.g.miners[0].dir = 3;
  assert.notDeepEqual(frame(ui).lines.mineFacing, lines.mineFacing);
  ui.visible.fill(true);
  assert.ok(frame(ui).lines.mineWarden);
});

test('complete sprite stamps fit the native box layer budget on the map and report',()=>{
  const ui=setup(),p=ui.g.miners[0];
  ui.g.miners[1]={...p,pos:98};ui.floor.warden=94;
  function check(prefix, lines) {
    let ink=0;
    for (const [key,{css}] of Object.entries(lines)) if(key.startsWith(prefix)) {
      const count=css.split('no-repeat').length-1;
      assert.ok(count<=16, `${key} ${count} layers`);
      ink+=count;
    }
    assert.ok(ink>= (prefix==='mineWarden'?24:71));
  }
  const {lines}=frame(ui);
  for (const key of ['mineSelf','minePeer','mineWarden']) check(key,lines);
  p.phase=3;check('mineEmblem',frame(ui).lines);
});

test('a heavier sack grows visibly on either miner without showing a hidden peer',()=>{
  const ui=setup(),p=ui.g.miners[0];
  const size=frame(ui).lines.mineSack.w;
  p.bag=p.cap;
  assert.ok(frame(ui).lines.mineSack.w>size);
  ui.g.miners[1]={...p,pos:98};
  assert.ok(frame(ui).lines.minePeerSack);
  ui.visible[98]=false;
  assert.ok(!frame(ui).lines.minePeerSack);
});

test("the other seat can only change a live frame when visible here; theft is silent", () => {
  const ui = setup(), p = ui.g.miners[0];
  const alone = frame(ui);
  const other = ui.g.miners[1] = { ...p, pos: 70, dir: 4 };
  p.met = 1;
  p.event = 6;
  p.eventTick = ui.g.tick;
  p.lost = 5;
  assert.deepEqual(frame(ui), alone);
  other.pos = 98;
  other.depth = 2;
  assert.deepEqual(frame(ui), alone);
  other.depth = 1;
  other.phase = 3;
  assert.deepEqual(frame(ui), alone);
  other.phase = 0;
  const seen = frame(ui);
  assert.ok(seen.lines.minePeer && seen.lines.minePeerFacing);
  assert.doesNotMatch(seen.text, /Moss/);
  ui.seat = 1;
  assert.equal(frame(ui).lines.mineSelf.x, seen.lines.minePeer.x);
  ui.visible[97] = false;
  assert.ok(!frame(ui).lines.minePeer);
});

test("mimic keeps its disguise; reduced motion and tick-based messages are stable", () => {
  const ui = setup();
  ui.reduceMotion = true;
  ui.floor.tiles[96] = 8;
  const first = frame(ui);
  ui.floor.tiles[96] = 9;
  ui.now += .4;
  assert.deepEqual(frame(ui), first);
  const p = ui.g.miners[0];
  p.event = 3;
  p.eventTick = ui.g.tick;
  assert.match(frame(ui).text, /deposit|banked/i);
  ui.g.tick += 30;
  assert.deepEqual(frame(ui), first);
});

function press(ui, ...ids) {
  return frame(ui, ids.map(id => "mine" + id)).code;
}

test("only arrows repeat; sprint is local and resets per run", () => {
  const ui = setup();
  const dirs = ["Up", "Right", "Down", "Left"];
  const held = Object.keys(frame(ui).lines).filter(k => frame(ui).lines[k].hold);
  assert.deepEqual(held.sort(), dirs.map(id => "mine" + id).sort());
  assert.deepEqual(dirs.map(id => press(ui, id)), [1, 2, 3, 4]);
  assert.equal(press(ui, "Sprint"), 0);
  assert.deepEqual(dirs.map(id => press(ui, id)), [16, 17, 18, 19]);
  assert.equal(press(ui, "Right", "Bonk"), 5);
  ui.run++;
  assert.equal(press(ui, "Up"), 1);
});

test("context actions, cart boundaries and perk-gated blast", () => {
  const ui = setup(), p = ui.g.miners[0];
  assert.deepEqual(["Bonk", "Steal", "Shove"].map(id => press(ui, id)), [5, 6, 7]);
  assert.equal(press(ui, "Blast"), 0);
  p.perks = 4;
  assert.equal(press(ui, "Blast"), 8);
  ui.floor.tiles[98] = 4;
  assert.match(frame(ui).lines.mineUse.text, /deposit/i);
  assert.equal(press(ui, "Use"), 9);
  assert.equal(press(ui, "Out"), 10);
  ui.floor.tiles[98] = 5;
  assert.match(frame(ui).lines.mineUse.text, /descend/i);
  assert.equal(press(ui, "Use"), 9);
  p.pos = 104;
  ui.visible.fill(true);
  ui.floor.tiles[105] = 4;
  assert.equal(press(ui, "Out"), 0);
});

function checkLayout(ui, lines) {
  const targets = [];
  for (const [id, l] of Object.entries(lines)) {
    const { x, y, w, h, size, css, button } = l;
    const tag = `${ui.width}x${ui.height} ${id} ${x},${y} ${w}x${h}`;
    assert.ok(w > 0 && h > 0 && size > 0, tag);
    assert.ok(x - w / 2 >= -.01 && x + w / 2 <= ui.width + .01, tag);
    assert.ok(y - h / 2 >= -.01 && y + h / 2 <= ui.height + .01, tag);
    assert.doesNotMatch(css, /undefined|NaN|Infinity/, tag);
    if (!button) continue;
    assert.ok(w >= 44 && h >= 44, tag);
    for (const [name, b] of targets) {
      assert.ok(Math.abs(x - b.x) >= (w + b.w) / 2 || Math.abs(y - b.y) >= (h + b.h) / 2, `${tag} overlaps ${name}`);
    }
    targets.push([id, l]);
  }
}
const sizes = [[480, 320], [320, 320], [360, 360], [499, 400], [500, 320], [320, 499],
  [568, 320], [390, 844], [844, 390], [720, 720], [1440, 900], [320, 568], [667, 320], [1024, 768]];
test("all keys are separate 44px targets clear of the 15 x 13 board", () => {
  for (const size of sizes) {
    const ui = setup(...size);
    ui.visible.fill(true);
    ui.floor.tiles = ui.floor.tiles.map((_, i) => i % 17);
    ui.floor.tiles[97] = 4;
    ui.g.miners[0].perks = 255;
    const { lines } = frame(ui);
    assert.equal(Object.keys(lines).filter(k => k.startsWith("mineCell")).length, 195);
    assert.ok(lines.mineDown && lines.mineUse && lines.mineOut && lines.mineBlast);
    checkLayout(ui, lines);
    const s = lines.mineShaft;
    assert.ok(lines.mineCell97.w >= 10 && lines.mineSelf.w >= 10, `${size} unreadable tiles`);
    const chrome = Object.entries(lines).filter(([id,b]) => b.button || /^mine(Stat|Depth|Title|Tip|Locked)/.test(id));
    for (const [id, b] of chrome) {
      assert.ok(b.size >= 11 && b.h >= b.size * 1.12, `${size} unreadable ${id}`);
      assert.ok(Math.abs(s.x - b.x) >= (s.w + b.w) / 2 || Math.abs(s.y - b.y) >= (s.h + b.h) / 2, `${size} overlaps map: ${id}`);
      for (const [name, other] of chrome) {
        if (id === name) continue;
        assert.ok(Math.abs(other.x - b.x) >= (other.w + b.w) / 2 || Math.abs(other.y - b.y) >= (other.h + b.h) / 2,
          `${size} ${id} overlaps ${name}`);
      }
    }
  }
});

test("help is compact and private; quitting needs confirmation even during choices", () => {
  for (const size of sizes) {
    for (const phase of [0, 1, 2]) {
      const ui = setup(...size);
      ui.g.miners[0].phase = phase;
      const main = frame(ui);
      checkLayout(ui, main.lines);
      assert.equal(press(ui, "Help", "Up"), 0);
      const help = frame(ui);
      checkLayout(ui, help.lines);
      for (const term of [/ore/i, /cart/i, /stairs/i, /behind/i, /steal/i]) assert.match(help.text, term);
      assert.doesNotMatch(help.text, /Moss/);
      assert.ok(!help.lines.mineUp);
      assert.equal(press(ui, "Back"), 0);
      assert.deepEqual(frame(ui), main);
      assert.equal(press(ui, "Quit"), 0);
      const quit = frame(ui);
      checkLayout(ui, quit.lines);
      assert.match(quit.text, /bank/i);
      assert.equal(press(ui, "Stay"), 0);
      assert.deepEqual(frame(ui), main);
      assert.equal(press(ui, "Quit"), 0);
      assert.equal(press(ui, "Confirm"), 15);
      ui.run++;
      assert.deepEqual(frame(ui), main);
    }
  }
});

test("offers map by slot; vault pays out or continues without live actions", () => {
  const ui = setup(), p = ui.g.miners[0];
  p.phase = 1;
  const { lines } = frame(ui);
  assert.match(lines.minePick0.text, /Magnet/i);
  assert.match(lines.minePick1.text, /Deep Pockets/i);
  assert.match(lines.minePick2.text, /Greed/i);
  assert.deepEqual([0, 1, 2].map(i => press(ui, "Pick" + i)), [12, 13, 14]);
  p.phase = 2;
  assert.equal(press(ui, "Cash"), 10);
  assert.equal(press(ui, "Deeper"), 11);
  assert.equal(press(ui, "Up", "Bonk", "Pick1"), 0);
});

test("extraction without a peer name retains the ledger without a placeholder", () => {
  const ui = setup();
  ui.peerName = "";
  Object.assign(ui.g.miners[0], { phase: 3, met: 1, stolen: 5, lost: 3 });
  const { lines, text } = frame(ui);
  assert.ok(!lines.mineReveal);
  assert.match(text, /Stole 5.*Lost 3/);
});

test("only met miners earn a name reveal on extraction; terminal overrides prompts", () => {
  for (const size of sizes) {
    const ui = setup(...size), p = ui.g.miners[0];
    press(ui, "Quit");
    for (const phase of [3, 4, 5, 6]) {
      p.phase = phase;
      p.met = 0;
      assert.doesNotMatch(frame(ui).text, /Moss|stole|lost|met /i);
      p.met = 1;
      p.stolen = 5;
      p.lost = 3;
      const result = frame(ui);
      checkLayout(ui, result.lines);
      if (phase === 3) assert.equal(result.lines.mineReveal.text, "Met Moss");
      else assert.doesNotMatch(result.text, /Moss|met /i);
      assert.match(result.lines.mineTheft.text, /Stole 5.*Lost 3/);
      assert.match(result.text, /7 XP/);
      assert.equal(press(ui, "Home"), 20);
      assert.equal(press(ui, "Again"), 21);
      assert.equal(press(ui, "Confirm", "Up"), 0);
    }
  }
});

test("portrait uses the extra height for an illustrated ore-to-cart-to-stairs route", () => {
  const ui = setup();
  const { lines, text } = frame(ui);
  assert.match(text, /ore.*cart.*stairs/i);
  assert.ok(lines.mineRouteCart.y > lines.mineShaft.y + lines.mineShaft.h / 2);
  assert.ok(lines.mineRouteCart.y < lines.mineTip.y - 20);
  assert.ok(lines.mineBeam.y < lines.mineShaft.y - lines.mineShaft.h / 2);
  assert.match(lines.mineLamp0.css, /gradient/);
});

test("contact hints respect both miners’ cart zones, immunity and menu protection", () => {
  const ui = setup(), p = ui.g.miners[0];
  ui.visible.fill(true);
  ui.floor.tiles[92] = ui.floor.tiles[102] = 4;
  const peer = ui.g.miners[1] = { ...p };
  for (const [from, to] of [[94,93], [100,101], [93,94], [101,100], [111,112]]) {
    p.pos = from;
    peer.pos = to;
    peer.dir = from < to ? 2 : 4;
    assert.match(frame(ui).lines.mineTip.text, from === 111 ? /Behind/ : /Protected/);
  }
  for (const miner of [p,peer]) {
    miner.immune = 10;
    assert.match(frame(ui).lines.mineTip.text, /Protected/);
    miner.immune = 0;
  }
  for (const phase of [1,2]) {
    peer.phase = phase;
    const { lines } = frame(ui);
    assert.ok(lines.minePeer);
    assert.match(lines.mineTip.text, /Protected/);
  }
});

test("protection hints end when the contact is no longer protected", () => {
  const ui = setup(), p = ui.g.miners[0];
  ui.g.miners[1] = { ...p, pos: 98 };
  p.event = 8;
  p.eventTick = ui.g.tick - 1;
  assert.match(frame(ui).lines.mineTip.text, /Behind/);
});

test("encounter hints and toasts disappear as soon as line of sight breaks", () => {
  const ui = setup(), p = ui.g.miners[0];
  ui.g.miners[1] = { ...p, pos: 98, dir: 2 };
  assert.match(frame(ui).lines.mineTip.text, /behind.*steal/i);
  ui.visible[98] = false;
  const quiet = frame(ui).lines.mineTip;
  p.eventTick = ui.g.tick;
  for (const code of [5, 6, 7, 8, 12]) {
    p.event = code;
    assert.deepEqual(frame(ui).lines.mineTip, quiet);
  }
});
