import { allocate, orders } from "./minePool.js";
import { createMine, joinMine, stepMine, readMine, writeMine } from "./mineRules.js";

// This named thing, not either miner, owns all transfers. Only active shifts
// need memory. A finished pair releases its record after a reconnect window.
export const schema = { code: "u32", beat: "u32", next: "u32", fraction: "f32" };

function save(s, g) {
  writeMine(g, s.words, 0);
  s.age = g.tick;
  s.revision++;
}

function eligible(s) {
  const g = readMine(s.words, 0);
  return g?.miners[0]?.depth === 1 && g.miners[0].phase === 0 && !g.miners[1];
}

function admit(s) {
  const g = readMine(s.words, 0);
  if (!g || !joinMine(g)) return false;
  save(s, g);
  return true;
}

export function advance(h, shafts, peers, dt, random, make) {
  if (!h.code) h.code = 1 + Math.floor(random() * 4294967294);
  if (!h.beat) h.beat = 1;
  let ticks = h.fraction + Math.min(.5, dt) * 10;
  while (ticks >= 1) {
    ticks--;
    h.beat++;
    allocate(shafts, peers, h.code, h.beat, random, () => {
      const s = make();
      h.next = (h.next + 1) >>> 0 || 1;
      s.id = h.next;
      save(s, createMine(1 + Math.floor(random() * 4294967294)));
      return s;
    }, admit, eligible);
    for (let j = shafts.length - 1; j >= 0; j--) {
      const s = shafts[j];
      if (s.done === (s.runs[1] ? 3 : 1)) {
        if (++s.retired >= 300) shafts.splice(j, 1);
        continue;
      }
      const g = readMine(s.words, 0);
      if (!g?.miners[0]) continue;
      stepMine(g, orders(s, peers, h.code, h.beat));
      for (let i = 0; i < 2; i++) if (g.miners[i]?.phase >= 3) s.done |= 1 << i;
      save(s, g);
    }
  }
  h.fraction = ticks;
}

export function step(t, dt) {
  const peers = [], shafts = [], things = [];
  for (const p of having("pickaxe", "duelist", "player")) peers.push(p);
  for (const item of having("shaft")) {
    things.push(item);
    shafts.push(item.shaft);
  }
  advance(t.foreman, shafts, peers, dt, () => Math.random(), () => spawn({ shaft: {} }).shaft);
  for (const item of things) if (item.shaft.retired >= 300) destroy(item);
}
