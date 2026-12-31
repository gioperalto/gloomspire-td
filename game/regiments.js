import { cellAt, cells, columns, tileX, tileZ } from "./board.js";
// Original Court chassis for tiers without an override. Rows: HP, power,
// recovery ticks, reach, world units per second; evolution scales HP and power.
const court = [
  [112, 16, 20, 0.94, 1.65], [146, 28, 14, 0.94, 2.6], [218, 39, 17, 0.94, 1.65],
  [186, 52, 20, 3.8, 1.65], [460, 69, 17, 0.94, 1.65], [820, 105, 18, 1.32, 1.65],
];
const stats = {
  1: [
    [108, 16, 19, 0.94, 1.8], [130, 23, 13, 1, 3.15], [205, 34, 17, 1, 1.9],
    [265, 48, 18, 1.3, 1.95], [460, 70, 17, 1.1, 2.2], [775, 94, 18, 1.4, 2],
  ],
  2: [
    [210, 11, 24, 0.95, 1], [135, 24, 17, 3.6, 1.9], [235, 36, 19, 1.05, 2.2],
    [245, 61, 26, 7.8, 0], [570, 54, 19, 1.1, 1.4], [950, 100, 22, 1.6, 1.3],
  ],
  3: [
    [89, 13, 14, 0.94, 2.45], [130, 24, 16, 3.6, 1.8], [166, 34, 17, 3.5, 1.75],
    [240, 55, 18, 1.1, 2.4], [500, 68, 19, 1.2, 1.75], [720, 85, 18, 2.7, 1.6],
  ],
  4: [
    [90, 15, 17, 3.2, 1.7], [175, 24, 17, 1.35, 1.65], [222, 38, 18, 2.8, 1.85],
    [195, 52, 20, 4, 1.55], [605, 64, 20, 1.25, 1.35], [620, 95, 18, 4, 1.45],
  ],
  5: [
    [115, 17, 18, 0.94, 1.9], [169, 29, 15, 1, 2.6], [240, 37, 17, 1.05, 1.8],
    [315, 55, 18, 1.2, 1.45], [345, 72, 21, 3.7, 1.55], [895, 105, 20, 1.45, 1.6],
  ],
  6: [
    [105, 15, 18, 0.95, 1.9], [109, 27, 16, 4.1, 1.7], [188, 37, 16, 1.15, 2.25],
    [330, 56, 19, 1.3, 2.7], [315, 70, 20, 4.2, 1.5], [765, 96, 22, 3.6, 1.65],
  ],
  7: [
    [130, 16, 20, 0.94, 1.65], [142, 29, 14, 0.94, 2.8], [175, 35, 18, 3.4, 1.5],
    [310, 48, 20, 2.1, 1.7], [325, 68, 21, 4, 1.35], [870, 108, 18, 1.5, 1.4],
  ],
};

export function deployUnit(s, cell, place) {
  const t = s.tier[cell], r = s.up[cell], offset = t === 5 ? 0.5 : 0;
  const [hp, power, period, range, speed] = (stats[s.picks[t]] || court)[t];
  const tide = s.builder === 7 ? Math.floor(s.curseSpent / 100) : 0;
  const i = place(s, t, tileX(cell, offset), tileZ(cell, offset),
    hp * (1 + r * 0.85) + s.graftHp[cell] + 90 * s.feasts[cell],
    power * (1 + r * 0.9) * (1 + tide * 0.02) + s.graftPower[cell] + 12 * s.feasts[cell],
    period / (1 + tide * 0.01), range, speed / 20, r);
  if (s.picks[t] === 6 && t === 0 && r) s.army.armor[i] = 0.16;
  if (s.picks[t] === 7 && t === 0) s.army.armor[i] = r ? 0.24 : 0.15;
}

export function distance(a, i, j) {
  // Bounded board coordinates; avoid scaled hypot in the inner pairing loop.
  const dx = a.x[i] - a.x[j], dz = a.z[i] - a.z[j];
  return Math.sqrt(dx * dx + dz * dz);
}

// One committed swing. Secondary damage never re-enters the attack routine.
export function strike(s, i, j, hurt) {
  const a = s.army, src = a.source[i], t = a.kind[i], r = a.rank[i];
  if (a.faction[i] === 3) {
    a.web[j] = 40;
    a.webSide[j] = a.side[i];
  }
  if (a.minion[i]) return hurt(s, i, j, a.power[i]);
  let power = a.power[i], splash = 0, radius = 1.5, stun = 0;
  if (src === 1) {
    if (t === 1) {
      for (let b = 0; b < s.allies; b++) {
        if (b !== i && a.source[b] === 1 && a.hp[b] > 0 && distance(a, i, b) <= 1.5) {
          power *= r ? 1.6 : 1.35;
          break;
        }
      }
    }
    if (t === 2) {
      a.woundSide[j] = a.side[i];
      // Ravager doses are exact to thousandths; avoid order-dependent Float32 drift.
      a.wound[j] = Math.round((a.wound[j] + power * 0.12) * 1000) / 1000;
      a.woundCap[j] = Math.max(a.woundCap[j], power * (r ? 0.84 : 0.6));
      a.bleed[j] = 50;
    }
    if (t === 3) a.armor[j] = Math.max(-0.5, a.armor[j] - (r ? 0.24 : 0.15));
  }
  if (src === 2) {
    if (t === 5 && ++a.strikes[i] % 4 === 0) {
      stun = r ? 21 : 16;
      splash = 1;
      radius = 0; // row, not a disc
      s.shake = 7;
    }
    if (t === 1) a.slow[j] = Math.max(a.slow[j], r ? 50 : 30);
    if (t === 2 && !a.spent[i]) {
      a.spent[i] = 1;
      stun = r ? 30 : 20;
      splash = 0.8;
    }
    if (t === 3) {
      radius = r ? 2.2 : 1.8;
      splash = 0.6;
    }
  }
  if (src === 3) {
    if (t === 0) {
      const dose = power * (r ? 0.25 : 0.18);
      if (dose >= a.venom[j]) {
        a.venomSide[j] = a.side[i];
        a.venom[j] = dose;
      }
      a.poison[j] = 30;
    }
    if (t === 1 && ++a.strikes[i] % 3 === 0) a.root[j] = Math.max(a.root[j], r ? 30 : 20);
    if (t === 2) a.armor[j] = Math.max(-0.5, a.armor[j] - (r ? 0.18 : 0.1));
    if (t === 3 && !a.spent[i]) {
      a.spent[i] = 1;
      power *= r ? 2.5 : 2;
    }
    if (t === 4 && a.strikes[i]++ % 3 === 0) stun = r ? 20 : 12;
  }
  if (src === 4) {
    const cell = tile(a, i);
    if (a.faction[i] === 4 && s.swamp[cell] > s.age && a.range[i] > 2) power *= 1.25;
    if (t === 1 || t === 4) a.root[j] = Math.max(a.root[j], r ? 15 : 10);
    if (t === 2 || t === 3) {
      const target = tile(a, j), expiry = s.age + (r ? 120 : 80);
      if (cell >= 0) s.swamp[cell] = Math.max(s.swamp[cell], expiry);
      if (target >= 0) s.swamp[target] = Math.max(s.swamp[target], expiry);
    }
    if (t === 2) splash = r ? 0.6 : 0.4;
    if (t === 0 || t === 3) {
      // Keep the bounty owner and its duration together. Custom hexes
      // cannot displace a Hag's mark or lend it their remaining time.
      const duration = t === 0 ? 24 : r ? 100 : 60;
      const owner = s.lanes ? s.lanes[a.hexSide[j]] : s;
      if (!a.hex[j] || (owner.builder === a.faction[i] ? duration > a.hex[j] : a.faction[i] === 4)) {
        a.hex[j] = duration;
        a.hexSide[j] = a.side[i];
      }
    }
  }
  if (src === 5) {
    if (t === 0) a.slow[j] = Math.max(a.slow[j], r ? 25 : 14);
    if (t === 1 && a.hp[j] < a.max[j] * 0.5) power *= r ? 1.5 : 1.25;
    if (t === 2) a.armor[j] = Math.max(-0.5, a.armor[j] - (r ? 0.2 : 0.12));
    if (t === 3) splash = r ? 0.65 : 0.45;
    if (t === 4) {
      let arcs = r ? 4 : 2;
      for (let b = s.allies; b < s.count && arcs; b++) {
        if (b === j || a.hp[b] <= 0 || distance(a, j, b) > 2.6) continue;
        hurt(s, i, b, power * 0.5);
        arcs--;
      }
    }
    if (t === 5) {
      radius = 2.1 + Math.min(1, (power - 105) / 120);
      splash = r ? 1 : 0.8;
    }
  }
  if (src === 6) {
    if (t === 1) power *= 1 + Math.max(0, a.armor[j]) * (r ? 1 : 0.6);
    if (t === 2) a.slow[j] = Math.max(a.slow[j], r ? 35 : 18);
    if (t === 3 && !a.spent[i]) {
      a.spent[i] = 1;
      power *= r ? 2 : 1.65;
    }
    if (t === 4) splash = r ? 0.7 : 0.5;
    if (t === 5) {
      stun = r ? 16 : 10;
      splash = r ? 0.85 : 0.65;
      radius = r ? 2.35 : 1.85;
      a.armor[j] = Math.min(0, a.armor[j]);
    }
  }
  if (src === 7) {
    if (t === 1 && a.hp[j] < a.max[j] * 0.4) power *= r ? 1.8 : 1.5;
    if (t === 2) a.slow[j] = Math.max(a.slow[j], r ? 45 : 30);
    if (t === 3 || t === 4) splash = r ? 0.65 : 0.45;
  }
  if (a.feral[i]) splash = Math.max(splash, 0.5);
  if (stun) a.stun[j] = Math.max(stun, a.stun[j]);
  hurt(s, i, j, power);
  if (splash) for (let b = s.allies; b < s.count; b++) {
    if (b !== j && a.hp[b] > 0 && (radius ? distance(a, j, b) < radius : Math.abs(a.z[j] - a.z[b]) < 0.65)) {
      if (src === 6 && t === 5) a.armor[b] = Math.min(0, a.armor[b]);
      if (stun) a.stun[b] = Math.max(stun, a.stun[b]);
      hurt(s, i, b, power * splash);
    }
  }
}

// Resolve entry effects once, in formation space, before any unit takes a turn.
export function rally(s) {
  const a = s.army;
  for (let i = 0; i < s.allies; i++) {
    if (a.source[i] === 1 && a.kind[i] === 5) {
      for (let b = 0; b < s.allies; b++) {
        if (distance(a, i, b) <= (a.rank[i] ? 3.6 : 2.6)) a.howl[b] = a.feral[b] = 1;
      }
    }
  }
}

// Only on takeoff. Break equal density by the stable enemy order.
export function dive(s, i, nearest) {
  const a = s.army;
  let best = 1, j = nearest;
  for (let b = s.allies; b < s.count; b++) {
    if (a.hp[b] <= 0) continue;
    let size = 1;
    for (let n = s.allies; n < s.count; n++) {
      if (n === b || a.hp[n] <= 0) continue;
      const dx = a.x[b] - a.x[n], dz = a.z[b] - a.z[n];
      if (dx * dx + dz * dz < 2.25) size++;
    }
    if (size > best) {
      best = size;
      j = b;
    }
  }
  a.x[i] = a.x[j];
  a.z[i] = a.z[j] + 0.7;
  return j;
}

// Back is +Z. Front-to-back reads the donor before it receives its own graft.
// Ranged coils inherit attack; the melee line inherits health.
export function graft(s) {
  for (let cell = 0; cell < cells; cell++) {
    if (s.grid[cell] !== cell + 1) continue;
    const apex = s.tier[cell] === 5;
    const behind = cell + columns * (apex ? 2 : 1);
    const anchor = s.grid[behind] || (apex && s.grid[behind + 1]);
    if (!anchor) continue;
    const donor = anchor - 1;
    const [hp, power] = stats[5][s.tier[donor]], rank = s.up[donor];
    const ranged = s.tier[cell] === 4;
    const carry = ranged ? s.graftPower : s.graftHp;
    const value = ranged ? power * (1 + rank * 0.9) + 12 * s.feasts[donor]
      : hp * (1 + rank * 0.85) + 90 * s.feasts[donor];
    carry[cell] = Math.min(0xffffffff, carry[cell] + Math.floor((value + carry[donor]) / 10));
  }
}

// Consume one adjacent T1 per apex, in board order. Check both axes to
// prevent a feast wrapping around the edge of the grid.
export function feast(s) {
  for (let cell = 0; cell < cells - columns; cell++) {
    if (s.grid[cell] !== cell + 1 || s.tier[cell] !== 5) continue;
    for (let j = Math.max(0, cell - columns - 1); j <= Math.min(cells - 1, cell + 2 * columns + 2); j++) {
      if (!s.grid[j] || s.tier[j] !== 0 || s.grid[j] !== j + 1) continue;
      if (Math.abs(j % columns - cell % columns - 0.5) > 1.5) continue;
      s.grid[j] = s.up[j] = s.graftHp[j] = s.graftPower[j] = 0;
      s.used--;
      s.feasts[cell] = Math.min(0xffffffff, s.feasts[cell] + 1);
      break;
    }
  }
}

function tile(a, i) {
  return cellAt(a.x[i], a.z[i]);
}
