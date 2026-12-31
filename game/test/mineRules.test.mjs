import test from 'node:test'
import assert from 'node:assert/strict'
import * as rules from '../mineRules.js'

const { createMine, joinMine, floorFor, visible, stepMine, cashXP, writeMine, readMine, WORDS } = rules
const deltas = [0, -15, 1, 15, -1]
function tick(g, a = 0, b = 0, n = 1) {
  while (n-- > 0) stepMine(g, [a, b])
}

test('seeded shafts start solo with two private cart approaches and visible ore', () => {
  for (const seed of [0, 1, 42, 0xffffffff]) {
    const g = createMine(seed)
    assert.deepEqual(g, createMine(seed))
    const [p, empty] = g.miners
    assert.equal(empty, null)
    assert.deepEqual([g.seed,g.tick,p.depth,p.phase,p.hp,p.fuel,p.stamina,p.seconds,p.met,p.event,p.eventTick],
      [seed,0,1,0,3,100,100,420,0,0,0])
    assert.equal(joinMine(g), true)
    assert.equal(joinMine(g), false)
    const q = g.miners[1], f = floorFor(g, 0)
    assert.equal(f, floorFor(g, 1))
    assert.equal(f.tiles.length, 195)
    assert.deepEqual(f.loose, Array(195).fill(0))
    assert.equal(f.warden, -1)
    assert.notDeepEqual(f.tiles, floorFor(createMine(seed + 1), 0).tiles)
    for (const tile of [2,3,4,5,6,7,8,9,10,12,15,16]) assert.ok(f.tiles.includes(tile))
    for (const seat of [0, 1]) {
      const m = g.miners[seat]
      assert.equal(f.tiles[m.pos], 4)
      assert.equal(visible(g, seat, g.miners[1-seat].pos), false)
      assert.ok(f.tiles.some((t,i) => t === 2 && visible(g,seat,i)))
      assert.equal(m.met, 0)
    }
    assert.notEqual(p.pos, q.pos)
  }
})
function walk(g, dir, count = 1, seat = 0) {
  const p = g.miners[seat]
  for (let n = 0; n < count; n++) {
    const start = p.pos
    for (let j = 0; j < 15 && p.pos === start; j++) tick(g, seat ? 0 : dir, seat ? dir : 0)
    assert.equal(p.pos, start + deltas[dir], `blocked from ${start} toward ${dir}`)
  }
}

test('walk into ore, carry home, bank once and clock out', () => {
  const g = createMine(55), p = g.miners[0], f = floorFor(g,0)
  walk(g, 2, 2)
  assert.equal(f.tiles[p.pos], 0)
  assert.equal(p.event, 1)
  assert.equal(p.eventTick, g.tick)
  const haul = p.bag
  assert.ok(haul > 0 && haul <= p.cap)
  assert.equal(cashXP(p), 0)
  tick(g,10)
  assert.equal(p.phase,0)
  walk(g, 4)
  tick(g,9)
  assert.deepEqual([p.bank,p.bag,p.event,p.fuel],[haul,0,3,100])
  tick(g,9)
  assert.equal(p.bank,haul)
  assert.ok(cashXP(p) > 0)
  tick(g,10)
  assert.equal(p.phase,3)
  const end = {...p}
  tick(g,15,0,10)
  assert.deepEqual(p,end)
  assert.equal(joinMine(g), false)
})

test('full bags leave ore intact; overflow and tough veins can be recovered', () => {
  const g = createMine(3), p = g.miners[0], f = floorFor(g,0)
  walk(g,2)
  p.bag = p.cap
  tick(g,2,0,6)
  assert.deepEqual([f.tiles[94],p.event,p.pos],[2,9,93])
  tick(g,9)
  p.bag = p.cap - 1
  f.tiles[94] = 3
  walk(g,2)
  assert.equal(p.diamonds,1)
  const overflow = f.loose[94]
  assert.ok(overflow > 0)
  walk(g,4)
  tick(g,9)
  walk(g,2)
  assert.deepEqual([p.bag,f.loose[94]],[overflow,0])
  f.tiles[95] = 15
  tick(g,0,0,5)
  tick(g,2)
  assert.equal(p.pos,94)
  assert.notEqual(f.tiles[95],15)
  walk(g,2)
  assert.ok(p.bag > overflow)
  f.tiles[96] = 1
  walk(g,2)
  assert.equal(f.tiles[96],0)
})

test('no idle or theft bonus; quit and timeout forfeit only the bag', () => {
  for (const action of [0,15]) {
    const g = createMine(3), p = g.miners[0]
    p.stolen = 200
    assert.equal(cashXP(p),0)
    p.bank = 60
    const xp = cashXP(p)
    assert.ok(xp >= 25 && xp <= 40)
    p.bag = 10
    tick(g,action,0,4200)
    assert.equal(p.phase,action ? 6 : 5)
    assert.equal(p.bag,0)
    assert.equal(p.bank,60)
    assert.equal(cashXP(p),xp)
    if (!action) assert.equal(p.seconds,0)
  }
})
function clear(g, choose = 0) {
  const p = g.miners[0], depth = p.depth
  walk(g,2,2)
  walk(g,4)
  tick(g,9)
  assert.ok(p.bank && !p.bag)
  walk(g,3)
  walk(g,2,4)
  walk(g,3,2)
  tick(g,9)
  if (depth === 10) return assert.equal(p.phase,3)
  if (depth === 5) {
    assert.equal(p.phase,2)
    assert.equal(p.event,10)
    tick(g,11)
  }
  if (p.phase === 1) {
    assert.equal(new Set(p.offers).size,3)
    assert.ok(p.offers.every(id => Number.isInteger(id) && id >= 0 && id < 8 && !(p.perks & (1 << id))))
    const id = p.offers[choose]
    const old = p.bank
    tick(g,12+choose)
    assert.ok(p.perks & (1 << id))
    assert.equal(p.bank,old)
  }
  assert.equal(p.phase,0)
  assert.equal(p.depth,depth+1)
  assert.equal(p.pos,92)
}

test('input-only solo runs can finish depth ten; distinct perks and vault fork', () => {
  for (let seed = 0; seed < 20; seed++) {
    const g = createMine(seed), p = g.miners[0]
    for (let d = 1; d <= 10; d++) clear(g,seed % 3)
    assert.equal(p.perks,255)
    assert.ok(p.cap > 20)
    assert.ok(p.bonus > 0)
    assert.ok(p.seconds > 0)
  }
})

test('descending requires fresh deposits and an empty sack; quitting menus always works', () => {
  for (const depth of [1,5]) {
    const g = createMine(42), p = g.miners[0]
    for (let d = 1; d < depth; d++) clear(g)
    p.pos = 157
    tick(g,9)
    assert.deepEqual([p.phase,p.event],[0,13])
    p.pos = 92
    p.bag = 10
    tick(g,9)
    p.bag = 1
    p.pos = 156
    tick(g,9)
    assert.equal(p.event,13)
    p.bag = 0
    tick(g,9)
    assert.equal(p.phase,depth === 1 ? 1 : 2)
    if (depth === 5) {
      const h = structuredClone(g), q = h.miners[0], xp = cashXP(q)
      tick(h,10)
      assert.equal(q.phase,3)
      assert.ok(cashXP(q) > xp)
    }
    tick(g,15)
    assert.equal(p.phase,6)
    assert.equal(p.bonus,0)
  }
})

test('a late arrival cannot reroll or duplicate the leader’s mined floors', () => {
  const g = createMine(17), p = g.miners[0]
  clear(g); clear(g); clear(g)
  assert.equal(joinMine(g),true)
  const q = g.miners[1]
  assert.equal(q.seconds,420)
  assert.equal(floorFor(g,1).tiles[94],0)
  for (let d = 1; d <= 3; d++) {
    walk(g,4,2,1); walk(g,2,1,1); tick(g,0,9)
    q.pos = 157
    tick(g,0,9); tick(g,0,12)
    assert.equal(q.depth,d+1)
    assert.equal(p.met,0)
    assert.equal(q.met,0)
    assert.equal(floorFor(g,1).tiles[94],d === 3 ? 2 : 0)
  }
  assert.equal(floorFor(g,0),floorFor(g,1))
})
function pair() {
  const g = createMine(22)
  joinMine(g)
  const [a,b] = g.miners
  a.pos = 111; b.pos = 112
  a.dir = b.dir = 2
  b.bag = 14
  return [g,a,b,floorFor(g,0)]
}

test('perk and vault screens hide encounters only from the miner making a choice', () => {
  for (const phase of [1,2]) for (const seat of [0,1]) {
    const [g] = pair()
    const observer = g.miners[seat], active = g.miners[1-seat]
    observer.phase = phase
    tick(g)
    assert.deepEqual([observer.met,active.met],[0,1])
    observer.phase = 0
    tick(g)
    assert.equal(observer.met,1)
  }
})

test('stealth means directly behind; silent transfer honors bag limit then victim gets notice', () => {
  const [g,a,b] = pair()
  b.dir = 1
  tick(g,6)
  assert.equal(a.bag,0)
  assert.equal(a.met,1)
  assert.equal(b.met,1)
  b.dir = 2
  a.bag = a.cap-2
  tick(g,6)
  assert.deepEqual([a.bag,b.bag,a.stolen,b.lost,a.event,b.event],[20,12,2,2,7,0])
  assert.ok(a.stamina < 100 && b.immune > 0)
  tick(g,5,0,10)
  assert.equal(b.bag,12)
  assert.equal(b.event,6)
  assert.equal(cashXP(a),0)
})

test('an immune miner cannot initiate contact or spend stamina until protection expires', () => {
  for (const code of [5,6,7]) {
    const [g,a,b] = pair()
    a.immune = 2
    tick(g,code)
    assert.deepEqual([a.event,a.stamina,a.stolen,b.bag,b.pos,b.stun,b.immune],[8,100,0,14,112,0,0])
    tick(g,code)
    assert.deepEqual([a.stamina,b.immune],[75,25])
  }
})

test('no combat from/to cart, on depleted stamina, at range, in menus or during immunity', () => {
  for (const code of [5,6,7]) {
    for (const [x,y] of [[92,93],[93,94],[94,93],[111,113],[111,111]]) {
      const [g,a,b] = pair()
      a.pos=x; b.pos=y
      tick(g,code)
      assert.deepEqual([b.bag,b.pos,b.hp,b.stun,a.stamina],[14,y,3,0,100])
    }
    for (const state of ['stamina','immune','menu','full']) {
      const [g,a,b] = pair()
      if (state === 'stamina') a.stamina=0
      if (state === 'immune') b.immune=10
      if (state === 'menu') b.phase=1
      if (state === 'full') { if (code !== 6) continue; a.bag=a.cap }
      tick(g,code)
      assert.deepEqual([b.bag,b.pos,b.hp,b.stun],[14,112,3,0])
    }
  }
  const [g,a,b] = pair()
  b.pos=113
  tick(g,5,4)
  assert.deepEqual([b.pos,b.bag],[112,14])
})

test('bonking spills 15 percent of carried coins rounded up, never banked coins',()=>{
  for (const amount of [0,1,7,14,20,32]) {
    const [g,a,b,f]=pair()
    b.bag=amount; b.cap=32; b.bank=50
    tick(g,5)
    const spill=Math.ceil(amount*15/100)
    assert.deepEqual([b.bag,b.bank,f.loose[b.pos]],[amount-spill,50,spill])
  }
})

test('larger loads slow walking and sprinting; banking restores speed',()=>{
  for(const direction of [2,17]) {
    const delays=[0,10,20].map(bag=>{
      const g=createMine(11), p=g.miners[0]
      p.bag=bag;tick(g,direction)
      return p.move
    })
    assert.equal(delays[1],delays[0]+1)
    assert.equal(delays[2],delays[0]+2)
  }
  const g=createMine(12),p=g.miners[0];p.bag=20;tick(g,9);tick(g,2)
  assert.equal(p.move,3)
})

test('bonk spills recoverable coins, no direct damage, no repeated spends', () => {
  const [g,a,b,f] = pair()
  a.bag = 9
  tick(g,5,5)
  const spilled = f.loose.reduce((sum,n) => sum+n,0)
  assert.ok(spilled > 0)
  assert.equal(spilled+a.bag+b.bag,23)
  assert.equal(a.hp+b.hp,6)
  const victim = a.stun ? a : b, attacker = a.stun ? b : a
  assert.ok(victim.stun && victim.immune)
  assert.equal(attacker.event,5)
  tick(g,a.stun ? 0 : 5,b.stun ? 0 : 5,8)
  assert.equal(f.loose.reduce((sum,n) => sum+n,0),spilled)
})

test('shoves cannot force a hazard, wall, warden or cart; plate vault opens exactly once', () => {
  for (const tile of [1,4,6,7,9,12,14]) {
    const [g,a,b,f] = pair()
    f.tiles[113]=tile
    tick(g,7)
    assert.equal(b.pos,112)
    assert.equal(b.hp,3)
  }
  const [g,a,b,f] = pair()
  f.warden = 113
  tick(g,7)
  assert.equal(b.pos,112)
  f.warden = -1
  tick(g,7)
  assert.deepEqual([b.pos,b.event,b.hp],[113,12,3])
  a.pos = f.tiles.indexOf(10); b.pos = f.tiles.lastIndexOf(10)
  tick(g)
  const chest = f.tiles.indexOf(11)
  assert.ok(chest >= 0)
  f.tiles[chest]=0
  tick(g)
  assert.equal(f.tiles.includes(11),false)
})
test('cracks warn then collapse into diggable rubble; escaping avoids damage', () => {
  for (const escape of [false,true]) {
    const g = createMine(8), p = g.miners[0], f = floorFor(g,0)
    f.tiles[94] = 7
    walk(g,2,2)
    assert.equal(p.hp,3)
    assert.equal(p.event,11)
    if (escape) walk(g,4)
    tick(g,0,0,18)
    assert.equal(f.tiles[94],13)
    assert.equal(p.hp,escape ? 3 : 2)
    if (escape) walk(g,2)
    else assert.equal(p.event,4)
  }
})

test('gas pulses, mimics bite once and lethal damage preserves deposits', () => {
  const g = createMine(9), p = g.miners[0], f = floorFor(g,0)
  f.tiles[94] = 9
  walk(g,2,2)
  assert.deepEqual([p.hp,p.event,f.tiles[94]],[2,4,0])
  walk(g,4)
  p.bag=12
  tick(g,9)
  p.bag=7
  f.tiles[94]=6
  walk(g,2)
  for (let j=0; j<100 && f.tiles[94]!==14; j++) tick(g)
  assert.equal(f.tiles[94],14)
  assert.equal(p.hp,1)
  tick(g,0,0,110)
  assert.deepEqual([p.hp,p.phase,p.bank,p.bag],[0,4,12,0])
})

test('late warden closes on a miner, not the protected cart or upgrade menu', () => {
  const g=createMine(37), p=g.miners[0], f=floorFor(g,0)
  tick(g,0,0,650)
  assert.ok(f.warden >= 0)
  assert.equal(p.hp,3)
  p.pos=111
  tick(g,0,0,150)
  assert.ok(p.hp < 3)
  const h=createMine(1), q=h.miners[0]
  q.pos=157; q.secured=1
  tick(h,9)
  tick(h,0,0,700)
  assert.deepEqual([q.phase,q.hp,q.seconds],[1,3,350])
})
test('shared floor still advances just one beat when first seat dies', () => {
  const [g,a,b,f]=pair()
  f.tiles[a.pos]=9; a.hp=1
  tick(g)
  assert.equal(a.phase,4)
  assert.equal(f.age,1)
  assert.equal(b.hp,3)
})
test('Dynamite is gated, stamina priced, limited and never harms or mines through a rival', () => {
  const [g,a,b,f] = pair()
  f.tiles[110]=2; f.tiles[96]=1; f.tiles[126]=9
  tick(g,8)
  assert.equal(f.tiles[110],2)
  a.perks = 4
  tick(g,8)
  assert.deepEqual([a.event,f.tiles[110],f.tiles[96],f.tiles[126]],[14,0,0,9])
  assert.ok(a.bag > 0 && a.stamina < 100)
  assert.deepEqual([b.hp,b.stun,b.bag],[3,0,14])
  f.tiles[110]=2
  tick(g,8)
  assert.equal(f.tiles[110],2)
})

test('perks change yield, walk speed, loose collection and sight, sprint trades stamina', () => {
  const get = (mask,hp=3,seed=1) => {
    const g=createMine(seed), p=g.miners[0]
    p.perks=mask; p.hp=hp
    walk(g,2,2)
    return p.bag
  }
  assert.ok(get(1) > get(0))
  assert.ok(get(128,1) > get(128))
  assert.ok(Array.from({length:30},(_,s) => get(32,3,s)-get(0,3,s)).some(x => x > 0))
  const g=createMine(5), p=g.miners[0], f=floorFor(g,0)
  assert.equal(visible(g,0,98),false)
  p.perks = 2 | 8 | 64
  assert.equal(visible(g,0,98),true)
  f.loose[94]=5
  tick(g,2)
  assert.equal(p.bag,5)
  tick(g,2,0,2)
  assert.equal(p.pos,94)
  walk(g,3)
  tick(g,0,0,4)
  tick(g,17,0,2)
  assert.equal(p.pos,111)
  assert.ok(p.stamina < 100)
})
function migrate(g, native=false) {
  const offset=13, guard=0xbaddcafe
  const words=native ? {} : new Uint32Array(WORDS+offset+1).fill(guard)
  words[offset-1]=words[offset+WORDS]=guard
  writeMine(g,words,offset)
  assert.equal(words[offset-1],guard)
  assert.equal(words[offset+WORDS],guard)
  for (let i=offset; i<offset+WORDS; i++) assert.equal(words[i]>>>0,words[i])
  const h=readMine(words,offset)
  assert.deepEqual(h,g)
  assert.notEqual(h.miners[0],g.miners[0])
  assert.notEqual(h.floors[0].tiles,g.floors[0].tiles)
  return h
}

test('bounded u32 checkpoint on native index fields, sentinels, offsets and deep archives', () => {
  assert.ok(Number.isInteger(WORDS) && WORDS > 0 && WORDS < 1024)
  for (const seed of [0,0xffffffff]) {
    const g=createMine(seed)
    migrate(g,true)
    for (let d=1; d<=10; d++) {
      clear(g,d%3)
      migrate(g,d%2===0)
    }
    const f=floorFor(g,0)
    f.loose[194]=900; f.tiles[192]=16; f.warden=0
    const p=g.miners[0]
    Object.assign(p,{lost:4096,stolen:8192,bank:7040,diamonds:41,met:1,stun:5,immune:25})
    migrate(g,true)
  }
})

test('migrated replay preserves theft warning, cracks, RNG, offers, turns and packed deadlines', () => {
  const [g,a,b,f]=pair()
  f.tiles[a.pos]=7
  tick(g,6)
  let h=migrate(g,true)
  for (let i=0; i<120; i++) {
    const inputs=[i%7,i%5]
    stepMine(g,inputs); stepMine(h,inputs)
    if (i%11 === 0) h=migrate(h)
    assert.deepEqual(g,h)
  }
  const k=createMine(0xdeadbeef)
  k.miners[0].pos=157; k.miners[0].secured=1
  tick(k,9)
  assert.equal(k.miners[0].phase,1)
  const l=migrate(k)
  tick(k,14); tick(l,14)
  clear(k); clear(l)
  assert.deepEqual(k,l)
})
test('late arrivals can work a stripped level once without farming the cart', () => {
  const g=createMine(17), f=floorFor(g,0)
  for (let i=0; i<195; i++) if ([2,3,8,11,15].includes(f.tiles[i])) f.tiles[i]=0
  joinMine(g)
  const q=g.miners[1]
  f.loose[100]=3
  tick(g,0,9)
  assert.equal(q.bank,0)
  f.loose[100]=0
  tick(g,0,9)
  assert.equal(q.bank,1)
  tick(g,0,9,8)
  assert.equal(q.bank,1)
  q.pos=157
  tick(g,0,9)
  assert.equal(q.phase,1)
})
test('XP estimates also work for a public miner snapshot without private bonus state', () => {
  assert.equal(cashXP({bank:0,stolen:500}),0)
  assert.equal(cashXP({bank:60,stolen:500}),30)
  assert.equal(cashXP({bank:195}),75)
  assert.ok(cashXP({bank:320}) >= 100)
})
