import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as foreman from '../foreman.js';
import * as shifts from '../mineClient.js';
import * as rules from '../mineRules.js';
import {schema as mail} from '../duelist.js';
import {schema as keys} from '../pickaxe.js';
import {schema as fields} from '../shaft.js';

function record(schema) {
  const out={};
  for(const [key,type] of Object.entries(schema)) {
    const [kind,n]=type.split('[');
    const T={u8:Uint8Array,u16:Uint16Array,u32:Uint32Array}[kind];
    out[key]=n ? new T(parseInt(n)) : type==='player'?null:0;
  }
  return out;
}
function world(roll=0) {
  const hall={...record(foreman.schema),code:31,beat:1};
  const shafts=[], peers=[], clients=[];
  function add(name) {
    const t={player:{name},duelist:record(mail),pickaxe:record(keys)};
    peers.push(t);clients.push(shifts.enter(t,t.player,hall));
    return t;
  }
  function frame(codes=[],dt=.1) {
    for (const [i,t] of peers.entries()) {
      clients[i]=shifts.sync(clients[i],t,t.player,hall,shafts,rules);
      if (clients[i]) clients[i]=shifts.input(clients[i],t,t.player,hall,codes[i]||0);
    }
    foreman.advance(hall,shafts,peers,dt,()=>roll,()=>record(fields));
  }
  return {hall,shafts,peers,clients,add,frame};
}

test('native world registrations: one referee and separate per-player inputs',()=>{
  const yml=readFileSync(new URL('../duels.yml',import.meta.url),'utf8');
  assert.match(yml,/per: player[^]*?pickaxe: \{\}[^]*?mineKeys: \{\}/);
  assert.equal(yml.match(/foreman:/g).length,1);
  assert.ok(rules.WORDS<=record(fields).words.length);
});

test('a deeper shaft cannot consume the only roll for two new arrivals',()=>{
  const {add,frame,shafts}=world();
  add('A');frame();
  const s=shafts[0], g=rules.readMine(s.words);
  g.miners[0].phase=1;g.miners[0].offers=[0,1,2];
  rules.stepMine(g,[12]);assert.equal(g.miners[0].depth,2);
  rules.writeMine(g,s.words);s.revision++;
  const b=add('B'), c=add('C');frame();
  assert.equal(shafts.length,2);
  assert.equal(s.tried,0);
  assert.equal(shafts[1].first,b.player);assert.equal(shafts[1].second,c.player);
});

test('a partial checkpoint is skipped by observer, admission and referee until readable',()=>{
  const {add,frame,shafts,clients}=world();
  add('A');frame();
  const s=shafts[0], header=s.words[0], rev=s.revision;
  s.words[0]=0;add('B');frame();
  assert.ok(clients[0].view.loading);
  assert.deepEqual([s.tried,s.revision,shafts.length],[0,rev,2]);
  s.words[0]=header;frame();
  assert.equal(clients[0].view.run,1);
  assert.equal(s.revision,rev+1);
});

test('no lobby, distinct seats, late anonymous arrival, independent third, and full world handoff',()=>{
  const {hall,clients,shafts,add,frame}=world();
  const a=add('A');frame();frame();
  assert.equal(shafts.length,1);
  assert.equal(clients[0].view.g.miners[1],null);
  const b=add('B');add('C');frame();frame();
  assert.equal(shafts.length,2);
  assert.equal(clients[1].view.seat,1);
  assert.notEqual(clients[0].view.g.miners[0].pos,clients[1].view.g.miners[1].pos);
  assert.equal(clients[0].view.peerName,'');
  assert.equal(clients[1].view.peerName,'');
  assert.equal(clients[2].view.g.miners[1],null);
  const tick=clients[1].view.g.tick;
  Object.assign(shafts[0],structuredClone({...shafts[0],first:null,second:null}),{first:a.player,second:b.player});
  clients[0]=clients[1]=null;
  for(let n=0;n<10;n++)frame([1,4]);
  assert.equal(clients[1].view.g.tick,tick+10);
  assert.deepEqual(clients[0].view.g,clients[1].view.g);
  assert.equal(a.duelist.runId,1);assert.equal(b.duelist.runId,1);
  assert.equal(hall.code,31);
});

for(const hidden of ['overlay','perk','peer perk','out of sight','no frame'])
test(`an unobserved encounter (${hidden}) stays anonymous at extraction`,()=>{
  const {add,frame,clients,shafts,hall}=world();
  const a=add('A');add('B');frame();
  const s=shafts[0], g=rules.readMine(s.words), [p,q]=g.miners;
  p.met=1;
  if(hidden!=='out of sight') q.pos=p.pos+1;
  if(hidden==='perk') p.phase=1;
  if(hidden==='peer perk') q.phase=1;
  rules.writeMine(g,s.words);s.revision++;
  let c=shifts.sync(clients[0],a,a.player,hall,shafts,rules);
  if(hidden!=='no frame') c=shifts.input(c,a,a.player,hall,0,hidden==='overlay');
  p.phase=3;rules.writeMine(g,s.words);s.revision++;
  c=shifts.sync(c,a,a.player,hall,shafts,rules);
  assert.ok(c.done);assert.equal(c.view.peerName,'');
});

test('two input-only clients meet, steal, bank, reload, and learn names only at extraction',()=>{
  const {clients,shafts,add,frame}=world();
  const a=add('Fern'), b=add('Ember');frame();frame();
  function go(i,code,count=1) {
    for(let j=0;j<count;j++) {
      frame(i?[0,code]:[code,0]);
      for(let t=0;t<5;t++)frame();
    }
  }
  go(1,4,2);go(1,3);go(1,4,4);
  go(0,2,2);go(0,3);go(0,2,3);
  const [x,y]=clients[0].view.g.miners;
  assert.deepEqual([x.pos,y.pos,x.met,y.met],[112,111,1,1]);
  assert.ok(x.bag&&y.bag);
  go(0,6);go(0,6);
  const [thief,target]=clients[1].view.g.miners;
  assert.equal(thief.stolen,Math.min(5,y.bag));
  assert.equal(thief.stolen,target.lost);
  assert.equal(thief.bag+target.bag,x.bag+y.bag);
  assert.deepEqual([a.duelist.xp,b.duelist.xp,clients[0].view.peerName,clients[1].view.peerName],[0,0,'','']);
  go(0,4,5);go(0,9);
  const earned=Math.ceil(thief.bag/2);
  assert.deepEqual([a.duelist.xp,b.duelist.xp],[earned,0]);
  clients[0]=null;frame();frame();
  assert.equal(shafts.length,1);
  assert.equal(a.duelist.xp,earned);
  go(0,10);
  assert.equal(clients[0].view.peerName,'Ember');
  assert.equal(clients[1].view.peerName,'');
  go(1,2,6);go(1,10);
  assert.equal(clients[1].view.peerName,'Fern');
  assert.deepEqual([a.duelist.xp,b.duelist.xp],[earned,Math.ceil(target.bag/2)]);
});

test('a suspended client rejoins the same profile’s newer shift without replaying a pending quit',()=>{
  const {clients,add,frame,shafts,hall}=world();
  const a=add('A');frame();frame();
  const suspended=clients[0];
  shifts.input(suspended,a,a.player,hall,2);
  shifts.input(suspended,a,a.player,hall,15);
  assert.equal(suspended.pending,15);
  clients[0]=null;frame();frame([15]);frame();frame([21]);frame();
  assert.equal(clients[0].ticket.id,2);
  assert.equal(shafts.length,2);
  clients[0]=suspended;frame();frame();
  assert.equal(clients[0].view.run,2);
  assert.equal(clients[0].shaft,shafts[1]);
  assert.deepEqual([a.duelist.runMode,a.duelist.xp,clients[0].view.g.miners[0].phase],[5,0,0]);
});

test('missed pairing, quit, Home, fresh run and stale result cannot pay or move the new shift',()=>{
  const {clients,shafts,add,frame}=world(.9);
  const a=add('A'),b=add('B');frame();frame();
  assert.equal(shafts.length,2);
  frame([15]);frame();
  assert.equal(clients[0].view.g.miners[0].phase,6);
  assert.equal(clients[0].view.earned,0);assert.equal(a.duelist.runMode,0);
  assert.equal(b.duelist.runMode,5);
  frame([21]);frame();
  assert.equal(a.duelist.runId,2);
  assert.equal(clients[0].view.g.miners[0].phase,0);
  frame([15]);frame();frame([20]);
  assert.equal(clients[0],null);assert.equal(a.duelist.xp,0);
  for(let i=0;i<400;i++)frame();
  assert.equal(shafts.length,1);
  assert.equal(shafts[0].first,b.player);
});
