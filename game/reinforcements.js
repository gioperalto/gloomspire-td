// Do not insert into the unit pool mid-turn. Batch births at the tick boundary
// so a lethal swing, its splash, and the enemy loop all see stable indices.
export function brood(s, i) {
  const a = s.army;
  if (a.egg[i] && --a.egg[i] === 0) {
    summon(s, i, a.side[i], 2, a.rank[i] ? 2 : 1, a.eggX[i], a.eggZ[i]);
  }
  if (a.hp[i] > 0 && a.clock[i] % 120 === 39) {
    a.egg[i] = 40;
    a.eggX[i] = a.x[i];
    a.eggZ[i] = a.z[i];
  }
}

export function summon(s, at, side, type, count, x = s.army.x[at], z = s.army.z[at]) {
  const a = s.army;
  while (count-- > 0 && s.count + s.births.length < a.hp.length) {
    s.births.push({ x: x + (count ? -0.2 : 0.2), z, side, type });
  }
}

export function hatch(s) {
  const n = s.births.length;
  if (!n) return;
  const a = s.army, start = s.allies;
  for (const field of Object.values(a)) {
    field.copyWithin(start + n, start, s.count);
    field.fill(0, start, start + n);
  }
  for (let i = 0; i < start; i++) if (a.target[i] >= start) a.target[i] += n;
  if (s.leaks) for (const leak of s.leaks) leak.i += n;
  for (const birth of s.births) {
    const i = s.allies++, { x, z, side, type } = birth;
    const owner = s.lanes ? s.lanes[side] : s;
    if (s.owners) s.owners.push(owner);
    a.x[i] = a.px[i] = x;
    a.z[i] = a.pz[i] = z;
    a.target[i] = -1;
    a.side[i] = side;
    a.faction[i] = owner.builder;
    a.minion[i] = type;
    a.source[i] = type === 3 ? 6 : 3;
    a.hp[i] = a.max[i] = type === 2 ? 165 : type === 3 ? 84 : 36;
    a.power[i] = type === 2 ? 34 : type === 3 ? 16 : 9;
    a.period[i] = 14;
    a.range[i] = 0.92;
    a.pace[i] = 0.13;
    a.life[i] = type === 2 ? 240 : 120;
  }
  s.count += n;
  s.births.length = 0;
}

// A roll per death per participating Lich lane, not per shield recipient.
// Mix the wave and the death ordinal rather than consulting a global RNG.
export function harvest(s, j) {
  const a = s.army;
  let rolled = 0;
  for (let i = 0; i < s.allies; i++) {
    if (a.faction[i] !== 6 || a.hp[i] <= 0 || Math.hypot(a.x[i] - a.x[j], a.z[i] - a.z[j]) > 3) continue;
    a.shield[i] += 8 + 2 * a.kind[i];
    const side = a.side[i];
    if (rolled & (1 << side)) continue;
    rolled |= 1 << side;
    const seed = Math.imul(++s.souls, 0x9e3779b1) ^ Math.imul(s.wave, 0x85ebca6b);
    if ((seed >>> 30) === 0) summon(s, j, side, 3, 1);
  }
}
