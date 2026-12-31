'use strict'

// Goblin Mode • one tick = 100 ms. Only the supplied shaft owns state.
const N = 195, CART_A = 92, CART_B = 102, STAIRS = 157
const STEP = [0, -15, 1, 15, -1]
const dist = (a, b) => Math.abs(a % 15 - b % 15) + Math.abs((a / 15 | 0) - (b / 15 | 0))
const safe = i => dist(i, CART_A) <= 1 || dist(i, CART_B) <= 1
const perk = (p, id) => (p.perks & (1 << id)) !== 0

function roll(state, count) {
  state.rng = (Math.imul(state.rng, 1664525) + 1013904223) >>> 0
  return Math.floor(state.rng * count / 4294967296)
}

function makeFloor(seed, depth) {
  // Independent streams: arrival order cannot change undiscovered geology.
  const stream = {rng: (seed ^ Math.imul(depth, 0x9e3779b9)) >>> 0}
  const tiles = Array(N).fill(12), pockets = []
  for (let y = 1; y <= 11; y++) {
    for (let x = 1; x <= 13; x++) {
      const i = y * 15 + x
      tiles[i] = 1
      if (safe(i) || y === 7 || x === 7 || (y === 4 && x >= 4 && x <= 10)) tiles[i] = 0
      else if (y === 6 && (x === 4 || x === 10)) tiles[i] = 2
      else if (y === 4 && (x === 3 || x === 11)) tiles[i] = 10
      else pockets.push(i)
    }
  }
  // Short winding galleries off the safe central route.
  for (let j = 0; j < 8; j++) {
    let i = 106 + roll(stream, 13)
    for (let n = 0; n < 6; n++) {
      const next = i + (n % 3 === 2 ? (roll(stream, 2) ? 1 : -1) : (j % 3 ? -15 : 15))
      if (tiles[next] === 12) break
      i = next
      if (tiles[i] === 1) tiles[i] = 0
    }
  }
  for (const tile of [2,2,2,2,2,2,2,2,2,2,2,2,3,3,3,8,8,9,15,16,16,6,6,6,7,7,7]) {
    const j = roll(stream, pockets.length)
    tiles[pockets[j]] = tile
    pockets[j] = pockets[pockets.length - 1]
    pockets.pop()
  }
  tiles[CART_A] = tiles[CART_B] = 4
  tiles[STAIRS] = 5
  if (depth % 5 === 0) tiles[22] = 11
  return { tiles, loose: Array(N).fill(0), age: 0, warden: -1, opened: 0, cracks: [0,0,0] }
}

function miner(seat) {
  return {
    pos: seat ? CART_B : CART_A, dir: seat ? 4 : 2, depth: 1, phase: 0,
    bag: 0, cap: 20, bank: 0, hp: 3, stamina: 100, fuel: 100, seconds: 420,
    stolen: 0, lost: 0, diamonds: 0, met: 0, immune: 0, stun: 0,
    offers: [], perks: 0, event: 0, eventTick: 0,
    elapsed: 0, move: 0, secured: 0, bonus: 0, blast: 0, notice: 0
  }
}

export function createMine(seed) {
  seed = seed >>> 0
  return { seed, rng: seed, tick: 0, miners: [miner(0), null], floors: [makeFloor(seed, 1)] }
}

export function joinMine(g) {
  if (g.miners[1] || g.miners[0].phase >= 3) return false
  g.miners[1] = miner(1)
  return true
}

export function floorFor(g, seat) {
  const p = g.miners[seat]
  return p ? g.floors[p.depth - 1] : null
}

export function visible(g, seat, cell) {
  const p = g.miners[seat]
  if (!p || cell < 0 || cell >= N) return false
  const radius = (p.fuel > 20 ? 5 : p.fuel ? 4 : 2) + (perk(p, 6) ? 1 : 0)
  return dist(p.pos, cell) <= radius
}

export function cashXP(p) {
  // 3 full sacks = 30 XP; diminishing returns on further strip-mining.
  if (!p.bank) return 0
  return Math.ceil(Math.min(120,p.bank) / 2) + Math.floor(Math.max(0,p.bank-120) / 5) + (p.bonus || 0)
}

function tell(g, p, event) {
  p.event = event
  p.eventTick = g.tick
}

function finish(p, phase) {
  p.lost += p.bag
  p.bag = 0
  p.phase = phase
  p.offers = []
}

const treasure = t => t === 2 || t === 3 || t === 8 || t === 11 || t === 15

function stripped(f) {
  for (let i = 0; i < N; i++) if (treasure(f.tiles[i]) || f.loose[i]) return false
  return true
}

function deposit(g, p) {
  p.fuel = 100
  if (!p.bag) return
  p.bank += p.bag
  p.bag = 0
  p.secured = 1
  tell(g,p,3)
}

function collect(p, f, i) {
  const take = Math.min(f.loose[i], p.cap - p.bag)
  p.bag += take
  f.loose[i] -= take
  return take
}

function mine(g, p, f, i) {
  const t = f.tiles[i]
  if (t === 12) return false
  if (t === 1 || t === 13) f.tiles[i] = 0
  if (treasure(t)) {
    if (p.bag >= p.cap) {
      tell(g,p,9)
      return false
    }
    if (t === 15) {
      f.tiles[i] = 3
      return false
    }
    let gold = t === 2 ? 4 : t === 3 ? 10 : t === 8 ? 8 : 18
    gold += Math.floor(p.depth / 3) + roll(g,3)
    if (perk(p,0)) gold += 2
    if (perk(p,7)) gold += (3-p.hp)*2
    if (perk(p,5) && !roll(g,4)) gold *= 2
    f.tiles[i] = 0
    f.loose[i] += gold
    collect(p,f,i)
    if (t === 3) p.diamonds++
    tell(g,p,t === 3 ? 2 : 1)
  }
  if (t === 16) {
    p.fuel = 100
    f.tiles[i] = 0
  }
  return true
}

function walk(g,p,f,code) {
  if (p.move) return
  const sprint = code >= 16 && p.stamina >= 10
  p.dir = code >= 16 ? code - 15 : code
  const i = p.pos + STEP[p.dir], t = f.tiles[i]
  if (t === 12) return
  const digging = t === 1 || t === 13 || t === 15
  p.move = digging ? 5 : sprint ? 1 : 3
  if (perk(p,1) && p.move > 1) p.move--
  // Extra weight slows an escape even while sprinting. Deposits clear it.
  p.move += Math.floor(2 * p.bag / p.cap)
  if (sprint && !digging) p.stamina -= 10
  if (!mine(g,p,f,i)) return
  p.pos = i
  if (collect(p,f,i)) tell(g,p,1)
  if (perk(p,3)) {
    for (let d = 1; d <= 4; d++) {
      if (collect(p,f,i+STEP[d]) && p.eventTick !== g.tick) tell(g,p,1)
    }
  }
}

function dynamite(g,seat) {
  const p = g.miners[seat], q = g.miners[1-seat], f = floorFor(g,seat)
  if (!perk(p,2) || p.blast || p.stamina < 40) return
  p.blast = 60
  p.stamina -= 40
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const i = p.pos + dx + dy*15, t = f.tiles[i]
      if (q && q.depth === p.depth && q.pos === i) continue
      if (t === 1 || t === 2 || t === 3 || t === 13 || t === 15) mine(g,p,f,i)
    }
  }
  tell(g,p,14)
}

function descend(g,seat,id) {
  const p = g.miners[seat]
  if (id >= 0) {
    p.perks |= 1 << id
    if (id === 4) p.cap += 12
  }
  p.depth++
  if (!g.floors[p.depth-1]) g.floors.push(makeFloor(g.seed,p.depth))
  p.pos = seat ? CART_B : CART_A
  p.dir = seat ? 4 : 2
  p.offers = []
  p.secured = p.phase = p.move = p.blast = p.notice = 0
  p.stamina = p.fuel = 100
  p.hp = Math.min(3,p.hp+1)
}

function offer(g,seat) {
  const p = g.miners[seat], pool = []
  for (let i = 0; i < 8; i++) if (!perk(p,i)) pool.push(i)
  // Fewer than three distinct options: award the remaining perks one per floor.
  if (pool.length < 3) return descend(g,seat,pool.length ? pool[0] : -1)
  p.phase = 1
  for (let i = 0; i < 3; i++) {
    const j = roll(g,pool.length)
    p.offers.push(pool[j])
    pool[j] = pool[pool.length-1]
    pool.pop()
  }
}

function act(g,seat,code) {
  const p = g.miners[seat], f = floorFor(g,seat)
  if (p.phase === 1 && code >= 12 && code <= 14) return descend(g,seat,p.offers[code-12])
  if (p.phase === 2) {
    if (code === 11) return offer(g,seat)
    if (code === 10) {
      p.bonus = 12
      finish(p,3)
    }
    return
  }
  if (p.phase || p.stun) return
  if (code === 8) return dynamite(g,seat)
  if (code === 9 && dist(p.pos,STAIRS) <= 1) {
    if (!p.secured || p.bag) return tell(g,p,13)
    if (p.depth % 5 !== 0) return offer(g,seat)
    tell(g,p,10)
    if (p.depth === 10) {
      p.bonus = 35
      finish(p,3)
    } else p.phase = 2
    return
  }
  if ((code >= 1 && code <= 4) || (code >= 16 && code <= 19)) walk(g,p,f,code)
  if (safe(p.pos) && (code === 9 || code === 10)) {
    // A completely worked-out shaft still has one pan of tailings per
    // unserved miner. Explicit cart use only; never repeat or reroll ore.
    if (code === 9 && !p.secured && !p.bag && stripped(f)) p.bag = 1
    deposit(g,p)
    if (code === 10) finish(p,3)
  }
}

function hurt(g,p) {
  if (p.immune || safe(p.pos) || p.phase) return
  p.hp--
  p.immune = 24
  tell(g,p,4)
  if (!p.hp) finish(p,4)
}

function rumble(g,f,seat) {
  const p = g.miners[seat]
  let free = -1
  for (let j = 0; j < f.cracks.length; j++) {
    if ((f.cracks[j] & 255) === p.pos) return
    if (!f.cracks[j]) free = j
  }
  // Low byte cell, next bit triggering seat, high bits ticks left.
  if (free >= 0) {
    f.cracks[free] = p.pos | (seat << 8) | (14 << 9)
    tell(g,p,11)
  }
}

function hazards(g,depth) {
  const f = g.floors[depth-1]
  f.age++
  const pulse = f.age % 80
  if (pulse === 60 || pulse === 0) {
    for (let i = 0; i < N; i++) {
      if (f.tiles[i] === 6 || f.tiles[i] === 14) f.tiles[i] = pulse ? 14 : 6
    }
  }
  for (let j = 0; j < f.cracks.length; j++) {
    const crack = f.cracks[j]
    if (!crack) continue
    if (crack >> 9 > 1) f.cracks[j] -= 512
    else {
      f.cracks[j] = 0
      const i = crack & 255, owner = g.miners[(crack >> 8) & 1]
      f.tiles[i] = 13
      if (owner.depth === depth && owner.pos === i) hurt(g,owner)
    }
  }
  // Spectral Warden can cross rock. Move only on its beat, towards the
  // nearest exposed miner. Time here stops while this level is empty.
  if (f.age === 480 - depth * 15) f.warden = 22
  let target = -1
  for (let seat = 0; seat < 2; seat++) {
    const p = g.miners[seat]
    if (!p || p.phase || p.depth !== depth || safe(p.pos)) continue
    const tile = f.tiles[p.pos]
    if (tile === 7) rumble(g,f,seat)
    if (tile === 9) f.tiles[p.pos] = 0
    if (tile === 9 || tile === 14) hurt(g,p)
    if (!p.phase && (target < 0 || dist(p.pos,f.warden) < dist(target,f.warden))) target = p.pos
  }
  if (f.warden < 0 || target < 0) return
  if (f.age % 8 === 0 && target !== f.warden) {
    const dx = target % 15 - f.warden % 15
    f.warden += dx ? (dx > 0 ? 1 : -1) : (target > f.warden ? 15 : -15)
  }
  for (const p of g.miners) {
    if (p && p.depth === depth && p.pos === f.warden) hurt(g,p)
  }
}

function encounter(g) {
  const a = g.miners[0], b = g.miners[1]
  if (!b || a.depth !== b.depth || a.phase >= 3 || b.phase >= 3) return
  if (!a.phase && visible(g,0,b.pos)) a.met = 1
  if (!b.phase && visible(g,1,a.pos)) b.met = 1
  const f = floorFor(g,0)
  if (!f.opened && !a.phase && !b.phase && a.pos !== b.pos &&
      f.tiles[a.pos] === 10 && f.tiles[b.pos] === 10) {
    f.opened = 1
    f.tiles[67] = 11
    tell(g,a,10)
    tell(g,b,10)
  }
}

export function contactProtected(p,q) {
  return !!(p.immune || q.immune || safe(p.pos) || safe(q.pos))
}

function contact(g,seat,code) {
  const p = g.miners[seat], q = g.miners[1-seat]
  if (!p || !q || p.phase || q.phase || p.stun || p.depth !== q.depth ||
      dist(p.pos,q.pos) !== 1 || p.stamina < 25) return
  if (contactProtected(p,q)) return tell(g,p,8)
  const f = floorFor(g,seat), delta = q.pos-p.pos
  if (code === 6) {
    if (delta !== STEP[q.dir] || !q.bag) return
    const gold = Math.min(5,q.bag,p.cap-p.bag)
    if (!gold) return tell(g,p,9)
    q.bag -= gold
    q.lost += gold
    p.bag += gold
    p.stolen += gold
    q.notice = 10
    tell(g,p,7)
  } else if (code === 5) {
    const gold = Math.ceil(q.bag * 15 / 100)
    f.loose[q.pos] += gold
    q.bag -= gold
    q.lost += gold
    q.stun = 5
    tell(g,q,6)
    tell(g,p,5)
  } else {
    const to = q.pos + delta
    if (f.tiles[to] !== 0 || safe(to) || (f.warden >= 0 && dist(to,f.warden) <= 1)) return
    q.pos = to
    q.stun = 2
    tell(g,q,12)
  }
  p.stamina -= 25
  q.immune = 25
}

export function stepMine(g,inputs) {
  g.tick++
  for (let seat = 0; seat < 2; seat++) {
    const p = g.miners[seat]
    if (!p || p.phase >= 3) continue
    p.elapsed++
    p.seconds = 420 - Math.floor(p.elapsed / 10)
    if (inputs[seat] === 15 || !p.seconds) {
      finish(p,inputs[seat] === 15 ? 6 : 5)
      continue
    }
    if (p.notice && --p.notice === 0) tell(g,p,6)
    if (p.move) p.move--
    if (p.immune) p.immune--
    if (p.stun) p.stun--
    if (p.blast) p.blast--
    if (p.fuel && p.elapsed % 12 === 0) p.fuel--
    p.stamina = Math.min(100,p.stamina + 1)
  }
  // Alternate first pick of shared loot; every input spends at most once.
  const first = g.tick & 1
  // Resolve contact at the positions seen before movement, not where a
  // target might walk this tick. A stunned miner cannot counter-bonk.
  encounter(g)
  for (let n = 0; n < 2; n++) {
    const seat = first ^ n, code = inputs[seat]
    if (code === 5 || code === 6 || code === 7) contact(g,seat,code)
  }
  for (let n = 0; n < 2; n++) {
    const seat = first ^ n, code = inputs[seat]
    if (g.miners[seat] && Number.isInteger(code)) act(g,seat,code)
  }
  encounter(g)
  const a = g.miners[0], b = g.miners[1]
  const activeDepth = a.phase ? 0 : a.depth
  if (activeDepth) hazards(g,activeDepth)
  if (b && !b.phase && b.depth !== activeDepth) hazards(g,b.depth)
}

// Checkpoint v1: header, two seats, ten depth slots. Only visited depths
// are decoded. A lagging miner inherits the exact abandoned layout, not a
// fresh roll. No methods (or even .length) needed on native word fields.
const FORMAT = 0x474d0100
const FLOOR_WORDS = 100
export const WORDS = 4 + 2 * 8 + 10 * FLOOR_WORDS

function packMiner(w,i,p) {
  if (!p) {
    for (let n = 0; n < 8; n++) w[i+n] = 0
    return
  }
  // A zero depth denotes an unused seat. Top bit marks three live offers.
  w[i] = (p.pos | p.dir << 8 | p.depth << 11 | p.phase << 15 | p.met << 18 |
    p.secured << 19 | p.perks << 20 | p.hp << 28 | (p.offers.length ? 1 << 31 : 0)) >>> 0
  w[i+1] = (p.bag | p.cap << 6 | p.stamina << 12 | p.fuel << 19 | p.bonus << 26) >>> 0
  w[i+2] = (p.bank | p.lost << 16) >>> 0
  w[i+3] = (p.stolen | p.diamonds << 16) >>> 0
  w[i+4] = (p.immune | p.stun << 8 | p.blast << 16 | p.notice << 24) >>> 0
  w[i+5] = (p.elapsed | p.seconds << 14 | p.move << 23 | p.event << 27) >>> 0
  w[i+6] = p.eventTick >>> 0
  w[i+7] = p.offers.length ? p.offers[0] | p.offers[1] << 4 | p.offers[2] << 8 : 0
}

function unpackMiner(w,i) {
  const a = w[i], b = w[i+1], c = w[i+2], d = w[i+3]
  if (!a) return null
  const e = w[i+4], h = w[i+5], offers = w[i+7]
  return {
    pos: a & 255, dir: a >>> 8 & 7, depth: a >>> 11 & 15, phase: a >>> 15 & 7,
    met: a >>> 18 & 1, secured: a >>> 19 & 1, perks: a >>> 20 & 255, hp: a >>> 28 & 3,
    bag: b & 63, cap: b >>> 6 & 63, stamina: b >>> 12 & 127, fuel: b >>> 19 & 127,
    bonus: b >>> 26, bank: c & 65535, lost: c >>> 16, stolen: d & 65535, diamonds: d >>> 16,
    immune: e & 255, stun: e >>> 8 & 255, blast: e >>> 16 & 255, notice: e >>> 24,
    elapsed: h & 16383, seconds: h >>> 14 & 511, move: h >>> 23 & 15, event: h >>> 27,
    eventTick: w[i+6] >>> 0, offers: a >>> 31 ? [offers & 15, offers >>> 4 & 15, offers >>> 8] : []
  }
}

function packFloor(w,i,f) {
  // Warden -1 -> zero; age <= 8400. Each halfword carries a 5-bit tile
  // and 11-bit loose stack (even all possible loot on one floor < 1024).
  w[i++] = f.age | (f.warden+1) << 14 | f.opened << 22
  w[i++] = (f.cracks[0] | f.cracks[1] << 16) >>> 0
  for (let k = 0; k < N-1; k += 2) {
    w[i++] = (f.tiles[k] | f.loose[k] << 5 | f.tiles[k+1] << 16 | f.loose[k+1] << 21) >>> 0
  }
  // Odd cell count leaves room for the last warning timer.
  w[i] = (f.tiles[N-1] | f.loose[N-1] << 5 | f.cracks[2] << 16) >>> 0
}

function unpackFloor(w,i) {
  const head = w[i++], timers = w[i++]
  const tiles = Array(N), loose = Array(N)
  for (let k = 0; k < N-1; k += 2) {
    const pair = w[i++]
    tiles[k] = pair & 31
    loose[k] = pair >>> 5 & 2047
    tiles[k+1] = pair >>> 16 & 31
    loose[k+1] = pair >>> 21
  }
  const tail = w[i]
  tiles[N-1] = tail & 31
  loose[N-1] = tail >>> 5 & 2047
  return {
    tiles, loose, age: head & 16383, warden: (head >>> 14 & 255)-1, opened: head >>> 22 & 1,
    cracks: [timers & 65535, timers >>> 16, tail >>> 16]
  }
}

export function writeMine(g,words,offset = 0) {
  words[offset] = FORMAT | g.floors.length
  words[offset+1] = g.seed
  words[offset+2] = g.rng
  words[offset+3] = g.tick >>> 0
  packMiner(words,offset+4,g.miners[0])
  packMiner(words,offset+12,g.miners[1])
  let at = offset+20
  for (const f of g.floors) {
    packFloor(words,at,f)
    at += FLOOR_WORDS
  }
  while (at < offset+WORDS) words[at++] = 0
}

export function readMine(words,offset = 0) {
  const count = words[offset] - FORMAT
  if (!(count >= 1 && count <= 10)) return null
  const miners = [unpackMiner(words,offset+4), unpackMiner(words,offset+12)]
  const floors = []
  for (let i = 0; i < count; i++) floors.push(unpackFloor(words,offset+20+i*FLOOR_WORDS))
  return {seed: words[offset+1] >>> 0, rng: words[offset+2] >>> 0, tick: words[offset+3] >>> 0, miners, floors}
}
