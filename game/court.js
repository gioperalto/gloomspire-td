// All durations in 20 Hz ticks. A quarter gold per second is an exact 1/80 gold per tick.
export const hires = [60, 80, 105, 135, 170, 210, 260, 320, 400];
export const speeds = [140, 300, 550, 900],
  rates = [10, 14, 19, 26, 36];
export function create(mode = "solo") {
  return {
    mode,
    army: pool(mode === "sanctum" ? limit * 2 : limit),
    count: 0,
    allies: 0,
    age: 0,
    bounty: 0,
    kills: 0,
    shake: 0,
    haste: 0,
    rival: 1000,
    phase: "build",
    wave: 1,
    left: 400,
    heart: 1000,
    ward: 0,
    essence: 175,
    gold: 0,
    minted: 0,
    income: 15,
    miners: 1,
    speed: 1,
    cap: 15,
    used: 0,
    expansions: 0,
    queued: new Uint16Array(6),
    grid: new Int16Array(60),
    tier: new Uint8Array(60),
    up: new Uint8Array(60),
  };
}
export function act(s, key, arg, cell) {
  if (s.phase !== "build") return false;
  if (key === "ready") {
    deploy(s);
    return true;
  }
  if (key === "expand" && s.expansions < 8 && s.gold >= expansion(s)) {
    spend(s, expansion(s));
    s.expansions++;
    s.cap = s.expansions === 8 ? 100 : s.cap + 10;
    return true;
  }
  if (key === "curse" && valid(arg, 6) && s.gold >= prices[arg] && s.queued[arg] < 65535) {
    spend(s, prices[arg]);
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
  if (key === "summon" && valid(arg, 6) && valid(cell, 60)) {
    if (arg === 5 && (cell % 6 === 5 || cell >= 54)) return false;
    if (s.used + supply[arg] > s.cap || s.essence < costs[arg]) return false;
    const cells = footprint(cell, arg);
    if (cells.some((i) => s.grid[i])) return false;
    for (const i of cells) s.grid[i] = cell + 1;
    s.tier[cell] = arg;
    s.up[cell] = 0;
    s.used += supply[arg];
    s.essence -= costs[arg];
    return true;
  }
  if (valid(arg, 60) && s.grid[arg]) {
    const i = s.grid[arg] - 1,
      t = s.tier[i];
    if (key === "sell") {
      s.essence += refund(s, i);
      s.used -= supply[t];
      for (const j of footprint(i, t)) s.grid[j] = 0;
      return true;
    }
    if (key === "evolve" && !s.up[i] && s.essence >= costs[t]) {
      s.up[i] = 1;
      s.essence -= costs[t];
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
export const names = [
  "Thrall Servant",
  "Fledgling Stalker",
  "Sanguine Duelist",
  "Blood Acolyte",
  "Dusk Baron",
  "Nosferatu Patriarch",
];
export const evolved = [
  "Blood-Sworn Zealot",
  "Nightblade Assassin",
  "Crimson Fencing Master",
  "Hemomancer",
  "Vampire Lord",
  "Ancient Progenitor",
];
export const costs = [45, 90, 150, 230, 350, 540],
  supply = [1, 2, 3, 4, 6, 10];
export function refund(s, i) {
  return Math.floor(costs[s.tier[i]] * (1 + s.up[i]) * 0.75);
}
function footprint(i, t) {
  return t === 5 ? [i, i + 1, i + 6, i + 7] : [i];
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
  "Pitchfork Villagers",
  "Torchbearers",
  "Town Watchmen",
  "Crossbow Militia",
  "Witch-Hunter Inquisitor",
  "Footmen",
  "Pikemen",
  "Field Clerics",
  "Mounted Scouts",
  "Templar Paladin Commander",
  "Siege Battering Rams",
  "Mortar Teams",
  "Arcane Battle-Mages",
  "Monster Slayers",
  "Grand Archbishop",
  "Dragon-Slayers",
  "Runic Golems",
  "Royal Champions",
  "Royal Vanguard",
  "Sainted Sovereign",
  "Radiant Legion",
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
  const x = boss ? 0 : [0, -1, 1, -2, 2, 0.5][i % 6];
  const j = place(
    s,
    k,
    x,
    -5.95 - Math.floor(i / 6) * 0.72,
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
function deploy(s) {
  s.phase = "battle";
  s.count = s.age = s.bounty = s.haste = s.shake = 0;
  const a = s.army;
  for (const col of Object.values(a)) col.fill(0);
  for (let i = 0; i < 60; i++)
    if (s.grid[i] === i + 1) {
      const t = s.tier[i],
        r = s.up[i],
        o = t === 5 ? 0.5 : 0;
      place(
        s,
        t,
        (i % 6) - 2.5 + o,
        Math.floor(i / 6) - 4.5 + o,
        [112, 146, 218, 186, 460, 820][t] * (1 + r * 0.85),
        [16, 28, 39, 52, 69, 105][t] * (1 + r * 0.9),
        [20, 14, 17, 20, 17, 18][t],
        t === 3 ? 3.8 : t === 5 ? 1.32 : 0.94,
        (t === 1 ? 2.6 : 1.65) / 20,
        r,
      );
    }
  s.allies = s.count;
  const w = s.wave,
    boss = w <= 20 && w % 5 === 0,
    scale = Math.min(1e32, 1.2 ** Math.max(0, w - 20));
  if (boss) human(s, w + 5, 1, 1);
  const n = boss ? 2 + w / 5 : Math.min(24, w + 2);
  for (let j = 0; j < n; j++) {
    let k = Math.min(w, 21) + 5;
    if (boss) k = w === 5 ? 27 : w === 10 ? 11 : w === 15 ? 28 : 23;
    else if (w >= 6 && w <= 20 && j % 3 === 1) k = w < 10 ? 11 : w < 15 ? 12 : 21;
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

function distance(a, i, j) {
  return Math.hypot(a.x[i] - a.x[j], a.z[i] - a.z[j]);
}
function heal(a, i, n) {
  a.hp[i] = Math.min(a.max[i], a.hp[i] + n);
}
function nearby(s, i, k, range) {
  const a = s.army,
    friend = i < s.allies;
  for (let j = friend ? 0 : s.allies; j < (friend ? s.allies : s.count); j++)
    if (j !== i && a.hp[j] > 0 && a.kind[j] === k && distance(a, i, j) < range) return j;
  return -1;
}
function hurt(s, i, j, power, counter = false) {
  const a = s.army,
    k = a.kind[i],
    v = a.kind[j];
  if (a.hp[j] <= 0 || a.mist[j]) return;
  if (v === 2 && !counter && ++a.hits[j] % (a.rank[j] ? 2 : 3) === 0) {
    hurt(s, j, i, a.power[j] * 0.85, true);
    return;
  }
  if (k === 33) a.armor[j] = Math.max(-0.5, a.armor[j] - 0.15);
  if (k === 30) a.slow[j] = 50;
  const resist =
    a.armor[j] +
    (j >= s.allies && nearby(s, j, 15, 2.8) >= 0 ? 0.2 : 0) +
    (k === 3 && [20, 28].includes(v) ? 0.4 : 0);
  const hit = Math.min(a.hp[j], power * (1 - resist));
  a.hp[j] -= hit;
  a.hit[j] = 4;
  if (i < s.allies) {
    const baron = nearby(s, i, 4, 1.85);
    heal(a, i, hit * (0.15 + (baron < 0 ? 0 : a.rank[baron] ? 0.2 : 0.12)));
    if (k === 3) {
      let low = i;
      for (let b = 0; b < s.allies; b++)
        if (a.hp[b] > 0 && a.hp[b] / a.max[b] < a.hp[low] / a.max[low]) low = b;
      heal(a, low, hit * (a.rank[i] ? 0.55 : 0.38));
    }
    if (a.hp[j] <= 0) {
      const credit = s.owners ? s.owners[i] : s;
      credit.kills++;
      if (!a.summoned[j]) credit.bounty += a.boss[j] ? 35 : 6;
      if (a.boss[j] || v === 23) s.haste = 100;
    }
  }
  if (v === 5 && !a.spent[j] && a.hp[j] <= a.max[j] * 0.3) {
    a.spent[j] = 1;
    a.hp[j] = Math.max(1, a.hp[j]);
    a.mist[j] = 45;
  }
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
    if (a.hp[i] <= 0) continue;
    const friend = i < s.allies,
      k = a.kind[i],
      lo = friend ? s.allies : 0,
      end = friend ? s.count : s.allies;
    if (a.hit[i]) a.hit[i]--;
    if (a.swing[i]) a.swing[i]--;
    if (a.slow[i]) a.slow[i]--;
    if (a.mist[i]) {
      a.mist[i]--;
      heal(a, i, a.max[i] * (a.rank[i] ? 0.017 : 0.012));
      continue;
    }
    a.cd[i] -= (friend && s.haste ? 1.25 : 1) * (a.slow[i] ? 0.7 : 1);
    let j = -1,
      best = Infinity;
    for (let b = lo; b < end; b++)
      if (a.hp[b] > 0 && !a.mist[b]) {
        const score =
          distance(a, i, b) -
          (k === 1 && !a.dash[i] && a.range[b] > 2 ? 40 : 0) -
          (k === 34 ? a.z[b] * 2 : 0);
        if (score < best) {
          best = score;
          j = b;
        }
      }
    a.target[i] = j;
    if (j < 0) {
      if (!friend) {
        a.z[i] += a.pace[i];
        a.facing[i] = Math.PI;
        if (a.z[i] >= 5.65) {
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
    if (k === 1 && !a.dash[i] && a.range[j] > 2) {
      a.x[i] = a.x[j];
      a.z[i] = a.z[j] + 0.7;
      a.dash[i] = 1;
    }
    const dx = a.x[j] - a.x[i],
      dz = a.z[j] - a.z[i],
      d = Math.hypot(dx, dz);
    a.facing[i] = Math.atan2(-dx, -dz);
    if (d > a.range[i]) {
      const f = Math.min(a.pace[i], d - a.range[i] + 0.015) / d;
      a.x[i] += dx * f;
      a.z[i] += dz * f;
    } else if (a.cd[i] <= 0) {
      a.swing[i] = 6;
      a.strikeX[i] = a.x[j];
      a.strikeZ[i] = a.z[j];
      a.cd[i] = a.period[i];
      if (a.boss[i]) s.shake = 6;
      if (k === 13) {
        const ally = nearby(s, i, 11, 4);
        if (ally >= 0) heal(a, ally, 24);
      }
      if (k === 20) s.haste = 0;
      hurt(s, i, j, a.power[i] * (k === 10 && ++a.strikes[i] % 3 === 0 ? 1.6 : 1));
      if ([5, 15, 17, 25, 34].includes(k))
        for (let b = lo; b < end && a.hp[i] > 0; b++)
          if (b !== j && distance(a, j, b) < 1.45) hurt(s, i, b, a.power[i] * 0.48);
    }
    // A small lateral separation preserves readability without creating walls.
    for (let b = friend ? 0 : s.allies; b < i; b++)
      if (a.hp[b] > 0 && distance(a, i, b) < 0.49)
        a.x[i] = Math.max(-2.85, Math.min(2.85, a.x[i] + (a.x[i] < a.x[b] ? -0.045 : 0.045)));
  }
  for (let i = s.allies; i < s.count; i++) if (a.hp[i] > 0) return;
  if (grouped) return true;
  payout(s);
}
export function payout(s) {
  s.paid = s.bounty + 44 + 10 * s.wave + s.income;
  s.essence += s.paid;
  s.phase = "build";
  s.left = 400;
  s.wave++;
}
