import { advance, match } from "./duel.js";
import { battle, build } from "./duelist.js";

// A build checkpoint plus the referee's tick is sufficient to resume anywhere
// in a wave. No live army arrays, device timers or command history on the wire.
const fields = ["heart", "ward", "essence", "minted", "income", "miners", "speed",
  "cap", "used", "expansions", "kills", "paid"];

export function checkpoint(a, g, cache) {
  a.wave = g.wave;
  a.base = g.age;
  for (let i = 0; i < a.size; i++) {
    const s = g.lanes[i];
    for (let j = 0; j < fields.length; j++) a.stock[i * 12 + j] = s[fields[j]] || 0;
    for (let j = 0; j < 6; j++) a.sends[i * 6 + j] = s.queued[j];
    for (let j = 0; j < 60; j++) {
      const anchor = s.grid[j];
      a.tiles[i * 60 + j] = anchor ? anchor + (s.tier[anchor - 1] + 6 * s.up[anchor - 1]) * 64 : 0;
    }
  }
  a.version = (a.version + 1) >>> 0;
  cache.code = a.code;
  cache.version = a.version;
  cache.game = g;
}

function restore(a) {
  const g = match(a.size);
  g.wave = a.wave;
  g.age = a.base;
  for (let i = 0; i < a.size; i++) {
    const s = g.lanes[i];
    s.wave = a.wave;
    s.left = 400 - g.age;
    for (let j = 0; j < fields.length; j++) s[fields[j]] = a.stock[i * 12 + j];
    s.gold = s.minted / 80;
    g.hearts[i & 1] = s.heart;
    for (let j = 0; j < 6; j++) s.queued[j] = a.sends[i * 6 + j];
    for (let j = 0; j < 60; j++) {
      const code = a.tiles[i * 60 + j];
      s.grid[j] = code & 63;
      if (s.grid[j] === j + 1) {
        s.tier[j] = (code >> 6) % 6;
        s.up[j] = code >= 384 ? 1 : 0;
      }
    }
  }
  return g;
}

function tickNumber(g) {
  return (g.phase === "battle" ? 400 : 0) + g.age;
}

export function follow(a, cache) {
  if (a.phase !== build && a.phase !== battle) return null;
  const target = a.age + (a.phase === battle ? 400 : 0);
  let g = cache.game;
  if (!g || cache.code !== a.code || cache.version !== a.version || tickNumber(g) > target) {
    g = restore(a);
    cache.game = g;
    cache.version = a.version;
    cache.code = a.code;
  }
  for (let n = tickNumber(g); n < target; n++) advance(g);
  return g;
}
