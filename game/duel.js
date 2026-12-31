import { act, buildTicks, combat, create, deploy, mine, payout } from "./court.js";
import { readChoice } from "./duelist.js";

// A1, B1, A2, B2. Low bit is team; the opposite seat guards the same lane number.
export function match(size, choices) {
  if (size !== 2 && size !== 4) throw new RangeError("Invalid court size");
  const lanes = Array.from({ length: size }, (_, i) => {
    const { builder, picks } = readChoice(choices ? choices[i] : 0);
    return create("pvp", builder, picks);
  });
  for (const s of lanes) s.paid = 0;
  return { lanes, centers: [null, null], phase: "build", wave: 1, age: 0, hearts: [1000, 1000], winner: -1 };
}

function syncTeam(g, team, source) {
  g.hearts[team] = source.heart;
  for (let i = team; i < g.lanes.length; i += 2) {
    g.lanes[i].heart = source.heart;
    g.lanes[i].ward = source.ward;
  }
}

export function order(g, i, key, arg, cell) {
  if (g.phase !== "build" || !Number.isInteger(i) || !g.lanes[i] || key === "ready") return false;
  const s = g.lanes[i];
  const sold = key === "sell" ? s.grid[arg] - 1 : -1;
  if (!act(s, key, arg, cell)) return false;
  // Empty tiles have no tier or evolution bits in the build checkpoint.
  if (sold >= 0) s.tier[sold] = s.up[sold] = 0;
  syncTeam(g, i & 1, s);
  return true;
}

function launch(g) {
  g.phase = "battle";
  g.age = 0;
  for (let i = 0; i < g.lanes.length; i += 2) {
    const a = g.lanes[i], b = g.lanes[i + 1];
    const outgoing = a.queued;
    a.queued = b.queued;
    b.queued = outgoing;
    for (const lane of [a, b]) {
      const incoming = lane.queued.findIndex(n => n > 0);
      deploy(lane);
      lane.incoming = incoming;
      lane.done = false;
      if (g.lanes.length === 4) lane.leaks = [];
    }
  }
}

// Join the two resolved lanes without resurrecting anyone or refreshing cooldowns.
function sanctum(a, b) {
  const c = create("sanctum");
  c.phase = "battle";
  c.wave = a.wave;
  c.heart = a.heart;
  c.ward = a.ward;
  c.owners = [];
  c.lanes = [a, b];
  c.haste = Math.max(a.haste, b.haste);
  const fields = Object.keys(c.army);
  function transfer(s, i, hp, z) {
    const j = c.count++;
    for (const key of fields) c.army[key][j] = s.army[key][i];
    c.army.hp[j] = hp;
    // In a lane all effects belong to its one defender. Remap the original
    // caster even when that unit died before the leak reached the gate.
    const side = s === a ? 0 : 1;
    c.army.side[j] = side;
    if (c.army.bleed[j]) c.army.woundSide[j] = side;
    if (c.army.poison[j]) c.army.venomSide[j] = side;
    if (c.army.web[j]) c.army.webSide[j] = side;
    if (c.army.hex[j]) c.army.hexSide[j] = side;
    c.army.z[j] = c.army.pz[j] = z;
    c.army.target[j] = -1;
    c.army.swing[j] = 0;
  }
  for (const lane of [a, b]) {
    for (let i = 0; i < lane.allies; i++) {
      if (lane.army.hp[i] <= 0) continue;
      transfer(lane, i, lane.army.hp[i], 1 + c.allies % 4);
      c.owners.push(lane);
      c.allies++;
    }
  }
  for (const lane of [a, b]) {
    for (const leak of lane.leaks) transfer(lane, leak.i, leak.hp, -4 - (c.count - c.allies) % 5);
  }
  return c;
}

function defend(g, team) {
  const a = g.lanes[team], b = g.lanes[team + 2];
  if (!a.done) a.done = !!combat(a, true);
  if (!b) return a.done;
  if (!b.done) b.done = !!combat(b, true);
  if (!a.done || !b.done) return false;
  if (!a.leaks.length && !b.leaks.length) return true;
  const c = g.centers[team] || (g.centers[team] = sanctum(a, b));
  if (!c.done) c.done = !!combat(c, true);
  return c.done;
}

export function advance(g) {
  if (g.phase === "result") return;
  for (const s of g.lanes) mine(s);
  g.age++;
  if (g.phase === "build") {
    for (const s of g.lanes) s.left--;
    if (g.age === buildTicks(g.wave)) launch(g);
    return;
  }
  let clear = true;
  for (let team = 0; team < 2; team++) {
    if (!defend(g, team)) clear = false;
    syncTeam(g, team, g.centers[team] || g.lanes[team]);
  }
  if (!g.hearts[0] || !g.hearts[1]) {
    g.phase = "result";
    g.winner = g.hearts[0] ? 0 : g.hearts[1] ? 1 : 2;
  } else if (clear) {
    for (const s of g.lanes) payout(s);
    g.centers = [null, null];
    g.phase = "build";
    g.age = 0;
    g.wave++;
  }
}
