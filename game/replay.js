import { cells } from "./board.js";
import { buildTicks } from "./court.js";
import { advance, match } from "./duel.js";
import { battle, build, packChoice } from "./duelist.js";

// A build checkpoint plus the referee's tick is sufficient to resume anywhere
// in a wave. No live army arrays, device timers or command history on the wire.
const fields = ["heart", "ward", "essence", "minted", "income", "miners", "speed",
  "cap", "used", "expansions", "kills", "paid"];

export function checkpoint(a, g, cache, afterPayout = false) {
  a.wave = g.wave;
  a.base = g.age;
  for (let i = 0; i < a.size; i++) {
    const s = g.lanes[i];
    a.choices[i] = packChoice(s.builder, s.picks);
    a.curseSpent[i] = s.curseSpent;
    for (let j = 0; j < fields.length; j++) a.stock[i * 12 + j] = s[fields[j]] || 0;
    for (let j = 0; j < 6; j++) a.sends[i * 6 + j] = s.queued[j];
    for (let j = 0; j < cells; j++) {
      const k = i * cells + j, anchor = s.grid[j];
      a.tiles[k] = anchor ? anchor + (s.tier[anchor - 1] + 6 * s.up[anchor - 1]) * 64 : 0;
      a.graftHp[k] = s.graftHp[j];
      a.graftPower[k] = s.graftPower[j];
      a.feasts[k] = s.feasts[j];
    }
  }
  a.version = (a.version + 1) >>> 0;
  cache.code = a.code;
  cache.version = a.version;
  // Drop the finished army and other battle-only state at the wave boundary.
  // The writer and even a brand-new follower now start from the same build.
  cache.game = afterPayout ? restore(a) : g;
  return cache.game;
}

function restore(a) {
  const g = match(a.size, a.choices);
  g.wave = a.wave;
  g.age = a.base;
  for (let i = 0; i < a.size; i++) {
    const s = g.lanes[i];
    s.wave = a.wave;
    s.curseSpent = a.curseSpent[i];
    s.left = buildTicks(g.wave) - g.age;
    for (let j = 0; j < fields.length; j++) s[fields[j]] = a.stock[i * 12 + j];
    s.gold = s.minted / 80;
    g.hearts[i & 1] = s.heart;
    for (let j = 0; j < 6; j++) s.queued[j] = a.sends[i * 6 + j];
    for (let j = 0; j < cells; j++) {
      const k = i * cells + j, code = a.tiles[k];
      s.graftHp[j] = a.graftHp[k];
      s.graftPower[j] = a.graftPower[k];
      s.feasts[j] = a.feasts[k];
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
  return (g.phase === "battle" ? buildTicks(g.wave) : 0) + g.age;
}

// Live clients and a replacement referee share this work limit. A build
// only accrues integer income; bound the heavy combat ticks, not menu time.
export const catchUpBudget = 6;
export function follow(a, cache, budget = Infinity) {
  if (a.phase !== build && a.phase !== battle) return null;
  const target = a.age + (a.phase === battle ? buildTicks(a.wave) : 0);
  let g = cache.game;
  if (!g || cache.code !== a.code || cache.version !== a.version || tickNumber(g) > target) {
    g = restore(a);
    cache.game = g;
    cache.version = a.version;
    cache.code = a.code;
  }
  const start = tickNumber(g);
  const limit = Math.min(target, Math.max(start, buildTicks(g.wave)) + budget);
  for (let n = start; n < limit; n++) advance(g);
  // Never expose the partial simulation to the HUD or process an order on it.
  if (limit < target) return null;
  return g;
}
