import { cells, columns, fits, footprint, pitch } from "./board.js";
import { hatch, summon, brood, harvest } from "./reinforcements.js";
import { builders } from "./roster.js";
import { deployUnit, distance, strike, rally, dive, graft, feast } from "./regiments.js";

// All durations in 20 Hz ticks. A quarter gold per second is an exact 1/80 gold per tick.
export const hires = [60, 80, 105, 135, 170, 210, 260, 320, 400];
export const speeds = [140, 300, 550, 900],
  rates = [10, 14, 19, 26, 36];

export const initialSupply = 10, maxSupply = 60;
// Tighten the opening only: the first purchase still reaches 18.
export function supplyStep(s) {
  return s.expansions === 0 ? 8 : 6;
}

export function summonBlock(s, tier, cell) {
  if (s.phase !== "build" || s.wave > 20 || !valid(tier, 6)) return "Placement closed";
  if (!fits(cell, tier) || footprint(cell, tier).some(i => s.grid[i]))
    return tier === 5 ? "T6 needs 2×2 empty tiles" : "Choose an empty tile";
  if (s.used + supply[tier] > s.cap) return "Not enough supply";
  if (s.essence < s.costs[tier]) return "Not enough Essence";
  return "";
}

export function buildTicks(wave) {
  return (wave > 20 ? 5 : 20) * 20;
}

export function create(mode = "solo", builder = 0, picks = []) {
  if (!valid(builder, 9)) builder = 0;
  const sources = Array.from({ length: 6 }, (_, t) =>
    builder !== 8 ? builder : valid(picks?.[t], 8) ? picks[t] : 0,
  );
  const resolve = key => sources.map((id, t) => builders[id][key][t]);
  return {
    builder,
    picks: sources,
    names: resolve("names"),
    evolved: resolve("evolved"),
    costs: resolve("costs"),
    mode,
    army: pool(mode === "sanctum" ? limit * 2 : limit),
    count: 0,
    births: [],
    souls: 0,
    allies: 0,
    age: 0,
    bounty: 0,
    kills: 0,
    shake: 0,
    haste: 0,
    rival: 1000,
    phase: "build",
    wave: 1,
    left: buildTicks(1),
    heart: 1000,
    ward: 0,
    essence: 175,
    gold: 0,
    minted: 0,
    curseSpent: 0,
    graftHp: new Uint32Array(cells),
    graftPower: new Uint32Array(cells),
    feasts: new Uint32Array(cells),
    swamp: new Uint32Array(cells),
    income: 15,
    miners: 1,
    speed: 1,
    cap: initialSupply,
    used: 0,
    expansions: 0,
    queued: new Uint16Array(6),
    grid: new Int16Array(cells),
    tier: new Uint8Array(cells),
    up: new Uint8Array(cells),
  };
}
export function act(s, key, arg, cell) {
  if (s.phase !== "build") return false;
  if (s.wave > 20 && (key === "summon" || key === "ready")) return false;
  if (key === "ready") {
    deploy(s);
    return true;
  }
  if (key === "expand" && s.cap < maxSupply && s.gold >= expansion(s)) {
    spend(s, expansion(s));
    s.cap += supplyStep(s);
    s.expansions++;
    return true;
  }
  if (key === "curse" && valid(arg, 6) && s.gold >= prices[arg] && s.queued[arg] < 65535) {
    spend(s, prices[arg]);
    if (s.builder === 7) s.curseSpent += prices[arg];
    s.income += gains[arg];
    s.queued[arg]++;
    return true;
  }
  if (key === "ward" && s.gold >= 120 && s.ward < 3) {
    spend(s, 120);
    s.ward++;
    return true;
  }
  if (key === "heal" && s.gold >= 60 && s.heart < 1000) {
    spend(s, 60);
    s.heart = Math.min(1000, s.heart + 125);
    return true;
  }
  if (key === "speed" && s.essence >= speeds[s.speed - 1]) {
    s.essence -= speeds[s.speed - 1];
    s.speed++;
    return true;
  }
  if (key === "hire" && s.essence >= hires[s.miners - 1]) {
    s.essence -= hires[s.miners - 1];
    s.miners++;
    return true;
  }
  if (key === "summon" && !summonBlock(s, arg, cell)) {
    for (const i of footprint(cell, arg)) s.grid[i] = cell + 1;
    s.tier[cell] = arg;
    s.up[cell] = 0;
    s.used += supply[arg];
    s.essence -= s.costs[arg];
    return true;
  }
  if (valid(arg, cells) && s.grid[arg]) {
    const i = s.grid[arg] - 1,
      t = s.tier[i];
    if (key === "sell") {
      s.essence += refund(s, i);
      s.used -= supply[t];
      s.graftHp[i] = s.graftPower[i] = s.feasts[i] = 0;
      for (const j of footprint(i, t)) s.grid[j] = 0;
      return true;
    }
    if (key === "evolve" && !s.up[i] && s.essence >= s.costs[t]) {
      s.up[i] = 1;
      s.essence -= s.costs[t];
      return true;
    }
  }
  return false;
}
export function tick(s) {
  if (s.phase === "lost") return;
  mine(s);
  if (s.phase === "battle") combat(s);
  else if (--s.left === 0) deploy(s);
}
export function mine(s) {
  s.minted += s.miners * rates[s.speed - 1];
  s.gold = s.minted / 80;
}
export const { names, evolved, costs } = builders[0];
export const supply = [1, 2, 3, 4, 6, 10];
export function refund(s, i) {
  return Math.floor(s.costs[s.tier[i]] * (1 + s.up[i]) * 0.75);
}
function valid(i, len) {
  return Number.isInteger(i) && i >= 0 && i < len;
}

export const curses = [
  "Plague Rats",
  "Banshee Wail",
  "Gargoyle Scout",
  "Blood Moon Totem",
  "Abyssal Brute",
  "Dread Knight",
];
export const prices = [20, 40, 80, 120, 240, 480],
  gains = [2, 4, 8, 6, 12, 24];
export function expansion(s) {
  return 40 + 20 * s.expansions;
}
function spend(s, n) {
  s.minted -= 80 * n;
  s.gold = s.minted / 80;
}

export const waves = [
  "Villagers",
  "Torchbearers",
  "Watchmen",
  "Crossbowmen",
  "Inquisitor",
  "Footmen",
  "Pikemen",
  "Clerics",
  "Scouts",
  "Paladin",
  "Rams",
  "Mortars",
  "Battlemages",
  "Slayers",
  "Archbishop",
  "Dragonslayers",
  "Golems",
  "Champions",
  "Vanguard",
  "Sovereign",
  "Legion",
];
export const limit = 256;
function pool(capacity) {
  const a = {};
  for (const field of [
    "x",
    "z",
    "px",
    "pz",
    "hp",
    "max",
    "power",
    "period",
    "cd",
    "range",
    "pace",
    "kind",
    "source",
    "faction",
    "clock",
    "boss",
    "rank",
    "hit",
    "target",
    "swing",
    "strikeX",
    "strikeZ",
    "strikes",
    "mist",
    "spent",
    "hits",
    "slow",
    "facing",
    "armor",
    "dash",
    "feral",
    "stun",
    "howl",
    "root",
    "side",
    "woundSide",
    "wound",
    "woundCap",
    "bleed",
    "hex",
    "hexSide",
    "frog",
    "savedHp",
    "web",
    "webSide",
    "life",
    "minion",
    "egg",
    "eggX",
    "eggZ",
    "shield",
    "poison",
    "venom",
    "venomSide",
    "summoned",
  ])
    a[field] = new Float32Array(capacity);
  return a;
}
function place(s, k, x, z, hp, power, period, range, pace, rank = 0, boss = 0) {
  const i = s.count++,
    a = s.army;
  a.x[i] = a.px[i] = x;
  a.z[i] = a.pz[i] = z;
  a.kind[i] = k;
  a.source[i] = k < 6 ? s.picks[k] : -1;
  a.faction[i] = k < 6 ? s.builder : -1;
  a.rank[i] = rank;
  a.boss[i] = boss;
  a.hp[i] = a.max[i] = hp;
  a.power[i] = power;
  a.period[i] = period;
  a.range[i] = range;
  a.pace[i] = pace;
  a.facing[i] = k < 6 ? 0 : Math.PI;
  a.target[i] = -1;
  return i;
}
function human(s, k, scale, boss = 0) {
  const i = s.count - s.allies,
    w = Math.min(20, s.wave),
    ranged = [9, 13, 17, 18, 20, 30].includes(k);
  const bulk = boss
    ? 4
    : k === 16 || k === 22 || k === 33
      ? 2
      : k === 27 || k === 29
        ? 0.65
        : ranged
          ? 0.78
          : 1;
  const x = boss ? 0 : [0, -1, 1, -2, 2][i % columns] * pitch;
  const j = place(
    s,
    k,
    x,
    -5.95 - Math.floor(i / columns) * 0.72,
    (40 + w * 8 + w * w * 0.68) * bulk * scale,
    (7 + w * 1.38) * (boss ? 2.5 : k === 29 ? 0.6 : 1) * scale,
    k === 27 ? 12 : k === 17 ? 36 : 21,
    ranged ? 3.25 : k === 12 ? 1.55 : 0.88,
    (k === 27 || k === 14 ? 2.45 : k === 16 ? 0.78 : 1.36) / 20,
    0,
    boss,
  );
  if ([8, 11, 15, 22, 23, 28].includes(k)) s.army.armor[j] = 0.2;
}
export function deploy(s) {
  s.phase = "battle";
  s.swamp.fill(0);
  s.souls = 0;
  s.count = s.age = s.bounty = s.haste = s.shake = 0;
  const a = s.army;
  for (const col of Object.values(a)) col.fill(0);
  if (s.builder === 5) graft(s);
  if (s.picks[5] === 5) feast(s);
  for (let i = 0; i < cells; i++)
    if (s.grid[i] === i + 1) deployUnit(s, i, place);
  s.allies = s.count;
  rally(s);
  const w = s.wave,
    boss = w <= 20 && w % 5 === 0,
    scale = Math.min(1e32, 1.2 ** Math.max(0, w - 20));
  if (boss) human(s, w + 5, 1, 1);
  // Keep the opening and boss escorts intact. After wave 5, skip one
  // regular reinforcement every three waves; Overdrive scales stats instead.
  const n = boss ? 2 + w / 5 : Math.min(19, w + 2 - Math.floor(Math.max(0, w - 5) / 3));
  for (let j = 0; j < n; j++) {
    let k = Math.min(w, 21) + 5;
    if (boss) k = w === 5 ? 27 : w === 10 ? 11 : w === 15 ? 28 : 23;
    else if (w >= 6 && w <= 20 && j % 3 === 1) k = w < 10 ? 11 : w < 15 ? 12 : 21;
    // One double-health golem per trio, so 17 is not harder than 19.
    if (w === 17) k = j % 3 === 0 ? 22 : 21;
    if (w === 19) k = 21 + (j % 3);
    human(s, k, scale);
  }
  s.incoming = -1;
  if (s.mode === "solo") {
    let pressure = 0;
    for (let j = 0; j < 6; j++) pressure += prices[j] * s.queued[j];
    s.rival = Math.max(0, s.rival - pressure);
    s.queued.fill(0);
    if (s.rival > 0 && w > 1 && pressure < 40) {
      s.incoming = Math.min(5, Math.floor((w + s.miners * 2) / 6));
      s.queued[s.incoming] = 1;
    }
  }
  for (let j = 0; j < 6; j++) {
    const q = s.queued[j];
    if (!q || j === 3) continue;
    // Large simultaneous rat sends form stronger packs instead of overflowing the pool.
    const packs = Math.min(q, 26);
    for (let p = 0; p < packs; p++) {
      human(s, 29 + j, Math.ceil((q - p) / packs) * [0.52, 0.82, 1.2, 1, 2, 3][j]);
      a.summoned[s.count - 1] = 1;
    }
  }
  if (s.queued[3]) {
    const boost = 1.2 ** Math.min(5, s.queued[3]);
    for (let i = s.allies; i < s.count; i++) a.pace[i] *= boost;
  }
  s.queued.fill(0);
}

function heal(a, i, n) {
  if (a.faction[i] === 7 || a.hp[i] <= 0) return;
  a.hp[i] = Math.min(a.max[i], a.hp[i] + n);
}
function nearby(s, i, k, range) {
  const a = s.army,
    friend = i < s.allies;
  for (let j = friend ? 0 : s.allies; j < (friend ? s.allies : s.count); j++)
    if (j !== i && a.hp[j] > 0 && a.kind[j] === k && !a.savedHp[j] && (!friend || a.source[j] === 0) && distance(a, i, j) < range) return j;
  return -1;
}
// Marks cover the whole turn, including parries and reflected damage.
function ageMarks(a, i) {
  if (a.web[i]) a.web[i]--;
  if (a.hex[i]) a.hex[i]--;
}
// A delayed wound has a lane owner but no living attacker (i = -1).
// Counters and shared hits cannot trigger another redirect or reflection.
function hurt(s, i, j, power, counter = false, dotSide = 0) {
  const a = s.army,
    k = a.kind[i],
    v = a.kind[j];
  if (a.hp[j] <= 0 || a.mist[j]) return;
  if (a.source[j] === 0 && v === 2 && !counter && ++a.hits[j] % (a.rank[j] ? 2 : 3) === 0) {
    hurt(s, j, i, a.power[j] * 0.85, true);
    return;
  }
  const guarded = a.faction[j] === 1 && !a.feral[j];
  if (guarded && ++a.hits[j] % 5 < 2) return;
  if (k === 33) a.armor[j] = Math.max(-0.5, a.armor[j] - 0.15);
  if (k === 30 && !(a.feral[j] && a.source[j] === 1 && v === 4)) a.slow[j] = 50;
  const resist = counter && a.source[i] === 2 ? 0 :
    a.armor[j] + (guarded ? 0.4 : 0) +
    (j >= s.allies && nearby(s, j, 15, 2.8) >= 0 ? 0.2 : 0) +
    (k === 3 && [20, 28].includes(v) ? 0.4 : 0);
  if (j < s.allies && !counter && a.range[j] < 2 && (s.owners || s.picks[4] === 2)) {
    for (let b = 0; b < s.allies; b++) {
      if (b === j || a.source[b] !== 2 || a.kind[b] !== 4 || a.hp[b] <= 0 || distance(a, j, b) > 2.6) continue;
      const share = power * (a.rank[b] ? 0.5 : 0.35);
      hurt(s, i, b, share, true);
      power -= share;
      break;
    }
  }
  const stone = a.faction[j] === 2;
  const damage = power * (1 - resist) * (stone && a.clock[j] <= 80 ? 0.5 : 1);
  const block = Math.min(damage, a.shield[j]);
  a.shield[j] -= block;
  const hit = Math.min(a.hp[j], damage - block);
  a.hp[j] -= hit;
  a.hit[j] = 4;
  if (stone && a.range[i] < 2 && !counter) hurt(s, j, i, power * 0.2, true);
  if (i >= 0 && i < s.allies) {
    const baron = s.owners || s.picks[4] === 0 ? nearby(s, i, 4, 1.85) : -1;
    const drain = a.howl[i] * 0.2 + (a.faction[i] === 0 ? 0.15 : 0);
    heal(a, i, hit * (drain + (baron < 0 ? 0 : a.rank[baron] ? 0.2 : 0.12)));
    if (a.source[i] === 0 && k === 3) {
      let low = i;
      for (let b = 0; b < s.allies; b++)
        if (a.faction[b] !== 7 && a.hp[b] > 0 && a.hp[b] / a.max[b] < a.hp[low] / a.max[low]) low = b;
      heal(a, low, hit * (a.rank[i] ? 0.55 : 0.38));
    }
  }
  if (i < s.allies && a.hp[j] <= 0) {
    const credit = !s.owners ? s : i < 0 ? s.lanes[dotSide] : s.owners[i];
    credit.kills++;
    if (a.web[j]) summon(s, j, a.webSide[j], 1, 2);
    if (!a.summoned[j]) {
      credit.bounty += a.boss[j] ? 35 : 6;
      if (a.hex[j] && v !== 16 && v !== 22 && v !== 27) {
        const hag = s.lanes ? s.lanes[a.hexSide[j]] : s;
        if (hag.builder === 4) hag.bounty += 2;
      }
    }
    ageMarks(a, j);
    if (a.faction[i] === 0 && (a.boss[j] || v === 23)) s.haste = 100;
  }
  if (a.source[j] === 0 && v === 5 && !a.spent[j] && a.hp[j] <= a.max[j] * 0.3) {
    a.spent[j] = 1;
    a.hp[j] = Math.max(1, a.hp[j]);
    a.mist[j] = 45;
  }
  if (a.hp[j] <= 0 && (s.builder === 6 || s.owners)) harvest(s, j);
  if (v === 25 && !a.spent[j] && a.hp[j] <= a.max[j] * 0.5) {
    a.spent[j] = 1;
    a.power[j] *= 1.55;
    a.period[j] = 13;
    s.shake = 8;
  }
}
export function combat(s, grouped = false) {
  const a = s.army;
  s.age++;
  if (s.shake) s.shake--;
  if (s.haste) s.haste--;
  for (let i = 0; i < s.count; i++) {
    a.px[i] = a.x[i];
    a.pz[i] = a.z[i];
    if (a.source[i] === 3 && a.kind[i] === 5) brood(s, i);
    if (a.hp[i] <= 0) continue;
    const friend = i < s.allies,
      k = a.kind[i],
      lo = friend ? s.allies : 0,
      end = friend ? s.count : s.allies;
    if (a.life[i] && --a.life[i] === 0) {
      a.hp[i] = 0;
      if (s.builder === 6 || s.owners) harvest(s, i);
      continue;
    }
    a.clock[i]++;
    if (a.bleed[i]) {
      // Cap once after all allied swings, not at each attacker's rank.
      if (a.woundCap[i]) a.wound[i] = Math.min(a.wound[i], a.woundCap[i]);
      if (a.clock[i] % 10 === 0) hurt(s, -1, i, a.wound[i], false, a.woundSide[i]);
      if (--a.bleed[i] === 0) a.wound[i] = a.woundCap[i] = 0;
      if (a.hp[i] <= 0) continue;
    }
    if (a.poison[i]) {
      if (a.clock[i] % 10 === 0) hurt(s, -1, i, a.venom[i], false, a.venomSide[i]);
      if (--a.poison[i] === 0) a.venom[i] = 0;
      if (a.hp[i] <= 0) continue;
    }
    const silk = a.web[i] ? 0.8 : 1;
    if (a.source[i] === 7 && k === 5 && a.clock[i] % 120 === 0) {
      s.shake = 7;
      for (let b = lo; b < end; b++) hurt(s, i, b, a.power[i] * (a.rank[i] ? 1.4 : 1.1));
    }
    if (a.hit[i]) a.hit[i]--;
    if (a.frog[i]) {
      if (--a.frog[i] === 0) {
        a.hp[i] = a.savedHp[i];
        a.savedHp[i] = 0;
      }
      continue;
    }
    if (a.source[i] === 4 && k === 5 && !a.spent[i]) {
      let left = a.rank[i] ? 2 : 1;
      for (let b = lo; b < end && left; b++) {
        if (a.hp[b] <= 0 || a.savedHp[b] || (a.kind[b] !== 15 && a.kind[b] !== 23)) continue;
        a.savedHp[b] = a.hp[b];
        a.hp[b] = 1;
        a.frog[b] = 100;
        a.spent[i] = 1;
        left--;
      }
    }
    if (a.swing[i]) a.swing[i]--;
    if (!a.howl[i] && a.faction[i] === 1) a.feral[i] = Math.floor((a.clock[i] - 1) / 160) % 2;
    if (a.feral[i] && a.source[i] === 1 && k === 4) a.slow[i] = a.stun[i] = 0;
    const slowed = a.slow[i] > 0;
    if (slowed) a.slow[i]--;
    const rooted = a.root[i] > 0;
    if (rooted) a.root[i]--;
    if (a.stun[i]) {
      a.stun[i]--;
      continue;
    }
    if (a.mist[i]) {
      a.mist[i]--;
      heal(a, i, a.max[i] * (a.rank[i] ? 0.017 : 0.012));
      continue;
    }
    const rate = silk * (a.feral[i] ? 1.5 : 1) * (friend && s.haste ? 1.25 : 1) * (slowed ? 0.7 : 1);
    const recovering = a.cd[i] > 0;
    a.cd[i] -= rate;
    let j = -1,
      best = Infinity;
    for (let b = lo; b < end; b++)
      if (a.hp[b] > 0 && !a.mist[b]) {
        const score =
          distance(a, i, b) -
          (a.source[i] === 0 && k === 1 && !a.dash[i] && a.range[b] > 2 ? 40 : 0) -
          (k === 34 ? a.z[b] * 2 : 0);
        if (score < best) {
          best = score;
          j = b;
        }
      }
    if (j >= 0 && a.source[i] === 2 && k === 2 && !a.spent[i] && a.cd[i] <= 0) j = dive(s, i, j);
    a.target[i] = j;
    if (j < 0) {
      if (!friend) {
        if (!rooted) a.z[i] += a.pace[i] * silk;
        a.facing[i] = Math.PI;
        if (a.z[i] >= 5.65) {
          ageMarks(a, i);
          if (s.leaks) {
            s.leaks.push({ i, hp: a.hp[i] });
            a.hp[i] = 0;
            continue;
          }
          s.heart = Math.max(
            0,
            s.heart - Math.ceil(a.power[i] * (a.boss[i] ? 7 : 3) * (1 - 0.1 * s.ward)),
          );
          s.shake = 7;
          a.hp[i] = 0;
          if (!s.heart) {
            s.phase = "lost";
            return;
          }
        }
      }
      continue;
    }
    if (a.source[i] === 0 && k === 1 && !a.dash[i] && a.range[j] > 2) {
      a.x[i] = a.x[j];
      a.z[i] = a.z[j] + 0.7;
      a.dash[i] = 1;
    }
    const dx = a.x[j] - a.x[i],
      dz = a.z[j] - a.z[i],
      d = Math.hypot(dx, dz);
    a.facing[i] = Math.atan2(-dx, -dz);
    if (a.source[i] === 1 && k === 0 && !a.spent[i] && d <= 4) {
      a.spent[i] = 1;
      a.root[j] = Math.max(a.root[j], a.rank[i] ? 45 : 30);
      a.swing[i] = 6;
      a.strikeX[i] = a.x[j];
      a.strikeZ[i] = a.z[j];
    }
    if (d > a.range[i]) {
      if (rooted) continue;
      const f = Math.min(a.pace[i] * silk, d - a.range[i] + 0.015) / d;
      a.x[i] += dx * f;
      a.z[i] += dz * f;
    } else if (a.cd[i] <= 0) {
      a.swing[i] = 6;
      a.strikeX[i] = a.x[j];
      a.strikeZ[i] = a.z[j];
      // Don't bank movement time or change the Court's original whole swings.
      const carry = recovering && (a.feral[i] || silk < 1 || a.period[i] % 1);
      a.cd[i] = a.period[i] + (carry ? a.cd[i] : 0);
      if (a.boss[i]) s.shake = 6;
      if (k === 13) {
        const ally = nearby(s, i, 11, 4);
        if (ally >= 0) heal(a, ally, 24);
      }
      if (k === 20) s.haste = 0;
      if (a.source[i] > 0) strike(s, i, j, hurt);
      else hurt(s, i, j, a.power[i] * (k === 10 && ++a.strikes[i] % 3 === 0 ? 1.6 : 1));
      if ((a.source[i] === 0 && (k === 5 || a.feral[i])) || [15, 17, 25, 34].includes(k))
        for (let b = lo; b < end && a.hp[i] > 0; b++)
          if (b !== j && distance(a, j, b) < 1.45) hurt(s, i, b, a.power[i] * (a.feral[i] ? 0.5 : 0.48));
    }
    // A small lateral separation preserves readability without creating walls.
    for (let b = friend ? 0 : s.allies; b < i; b++)
      if (a.pace[i] && a.hp[b] > 0 && distance(a, i, b) < 0.49)
        a.x[i] = Math.max(-2.85, Math.min(2.85, a.x[i] + (a.x[i] < a.x[b] ? -0.045 : 0.045)));
  }
  // Deaths and leaks already consumed their turn. Pending leaks must stay frozen.
  for (let i = s.allies; i < s.count; i++) if (a.hp[i] > 0) ageMarks(a, i);
  hatch(s);
  for (let i = s.allies; i < s.count; i++) if (a.hp[i] > 0) return;
  if (grouped) return true;
  payout(s);
}
export function payout(s) {
  s.paid = s.bounty + 44 + 10 * s.wave + s.income;
  s.essence += s.paid;
  s.phase = "build";
  s.wave++;
  s.left = buildTicks(s.wave);
}
