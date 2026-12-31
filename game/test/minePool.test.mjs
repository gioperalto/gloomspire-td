import assert from 'node:assert/strict';
import test from 'node:test';
import * as mine from '../minePool.js';
import {schema as mail} from '../duelist.js';
import {schema as keys} from '../pickaxe.js';
import {schema as fields} from '../shaft.js';

export function record(schema) {
  const obj={};
  for(const [key,type] of Object.entries(schema)) {
    const width=type.split('[')[1];
    obj[key]=width ? new Uint32Array(parseInt(width)) : type==='player'?null:type==='text'?'':0;
  }
  return obj;
}
export const worker=name=>({player:{name},duelist:record(mail),pickaxe:record(keys)});
function hire(person,nonce=71) {
  assert.ok(mine.enlist(person,person.player,nonce,13,1));
}
function add(shaft,person,i) {
  mine.bind(shaft,person,i);
  return shaft;
}

test('first miner plays immediately; one hidden roll per pair, never a third seat',()=>{
  const a=worker('A'),b=worker('B'),c=worker('C');
  hire(a); hire(b); hire(c);
  const shafts=[];
  const one=mine.assign(shafts,a,0.01);
  assert.equal(one,null);
  const first=add(record(fields),a,0);
  shafts.push(first);
  assert.equal(mine.assign(shafts,b,0.34999),first);
  add(first,b,1);
  assert.equal(mine.assign(shafts,c,0),null);
  assert.equal(mine.seat(first,a),0);assert.equal(mine.seat(first,b),1);
  assert.equal(mine.seat(first,c),-1);
  const next=add(record(fields),a,0);
  assert.equal(mine.assign([next],b,.35),null);
  assert.equal(mine.assign([next],c,0),null);
});
test('a room, nonce, player and run must match before an order or bank can be accepted',()=>{
  const a=worker('A'),b=worker('B'); hire(a);hire(b);
  const first=add(record(fields),a,0);
  assert.equal(mine.available(a,13,1),true);
  assert.equal(mine.available(a,14,1),false);
  assert.equal(mine.available(a,13,60),false);
  assert.equal(mine.seat(first,b),-1);
  for(const k of ['mineNonce','runId']) {
    a.duelist[k]++;
    assert.equal(mine.seat(first,a),-1);
    a.duelist[k]--;
  }
  assert.equal(mine.receive(first,a,0,1),0);
  mine.send(a.pickaxe,first,0,7,1);
  assert.equal(mine.receive(first,a,0,1),7);
  assert.equal(mine.receive(first,a,0,2),0);
  mine.send(a.pickaxe,first,0,2,3);
  assert.equal(mine.receive(first,a,0,3),2);
  assert.equal(mine.receive(first,a,0,7),0,'released keys cannot keep moving');
  mine.send(a.pickaxe,first,0,15,9);
  assert.equal(mine.receive(first,a,0,9),15);
});

test('short taps land once; a held pick keeps swinging through latency, not after release or an outage',()=>{
  const a=worker('Miner');hire(a);
  const s=add(record(fields),a,0), k=a.pickaxe;
  assert.equal(typeof mine.controls,'function');
  assert.equal(mine.controls({north:{held:true},rush:{held:true}}),16);
  assert.equal(mine.controls({north:{held:true},bonk:{pressed:true}}),5);
  assert.equal(mine.controls({west:{pressed:true}}),4);
  assert.equal(mine.controls({}),0);
  const client={};
  mine.transmit(client,k,s,0,4,1);
  mine.transmit(client,k,s,0,0,1);
  assert.equal(mine.receive(s,a,0,2),4);
  assert.equal(mine.receive(s,a,0,3),0);
  mine.transmit(client,k,s,0,17,4);
  assert.equal(mine.receive(s,a,0,5),17);
  assert.equal(mine.receive(s,a,0,6),17);
  assert.equal(mine.receive(s,a,0,10),0);
  mine.transmit(client,k,s,0,7,11);
  mine.transmit(client,k,s,0,9,12);
  assert.equal(mine.receive(s,a,0,12),7);
  mine.transmit(client,k,s,0,0,13);
  assert.equal(mine.receive(s,a,0,13),9);
  assert.equal(mine.receive(s,a,0,14),0);
});
test('only a bound miner receives deposited XP; observing met without a displayed encounter stays anonymous',()=>{
  const a=worker('Miner'),b=worker('Rival');hire(a);hire(b);
  const s=add(add(record(fields),a,0),b,1); s.id=27;
  const client={}, results={met:1,phase:0};
  assert.equal(typeof mine.observe,'function');
  assert.equal(mine.observe(client,a,b.player,s,0,results,10),null);
  assert.equal(mine.observe(client,a,a.player,s,1,results,10),null);
  const v=mine.observe(client,a,a.player,s,0,results,10);
  assert.equal(v.earned,10);assert.equal(v.peerName,'');
  assert.equal(a.duelist.xp,10);assert.equal(b.duelist.xp,0);
  assert.equal(a.pickaxe.assigned,27);
  const replacement={...a,duelist:{...a.duelist}};
  assert.equal(mine.observe(client,replacement,a.player,s,0,results,20),null);
  assert.equal(mine.observe(client,a,a.player,{...s,id:28},0,results,20),null);
  assert.equal(mine.observe(client,a,a.player,s,0,{...results,phase:3},12).peerName,'');
  assert.equal(a.duelist.xp,12);assert.equal(a.duelist.runMode,0);
  assert.equal(mine.observe(client,a,a.player,s,0,results,99),null);
  assert.equal(a.duelist.xp,12);
  assert.equal(mine.observe({},b,b.player,s,1,{phase:6,met:0},0).peerName,'');
});

test('a seen peer name is read only on successful extraction with a confirmed meet',()=>{
  for(const [phase,met] of [[3,0],[4,1],[5,1],[6,1],[3,1]]) {
    const a=worker('A'),b=worker('B');hire(a);hire(b);
    const s=add(add(record(fields),a,0),b,1);s.id=1;
    let reads=0;
    Object.defineProperty(b.player,'name',{get(){reads++;return '<Rival>';}});
    const client={seen:b.player};
    assert.equal(mine.observe(client,a,a.player,s,0,{met:1,phase:0},0).peerName,'');
    assert.equal(reads,0);
    const result=mine.observe(client,a,a.player,s,0,{met,phase},2);
    const revealed=phase===3 && !!met;
    assert.equal(result.peerName,revealed?'Rival':'');
    assert.equal(reads,revealed?1:0);
    assert.deepEqual([a.duelist.xp,a.duelist.runMode],[2,0]);
  }
});

test('foreman admits simultaneous arrivals once, allows late arrival, and cannot respawn a missing bound shaft',()=>{
  const peers=['A','B','C','D','E','F'].map(worker);
  peers.forEach(t=>hire(t));
  const shafts=[];
  const fresh=()=>{ const s=record(fields);s.id=shafts.length+1;return s; };
  assert.equal(typeof mine.allocate,'function');
  const admit=(n,r)=>mine.allocate(shafts,peers.slice(0,n),13,2,()=>r,fresh,()=>true);
  admit(1,0);assert.equal(shafts.length,1);
  admit(2,0);assert.equal(shafts.length,1);
  assert.equal(shafts[0].second,peers[1].player);
  admit(4,1);assert.equal(shafts.length,3);
  admit(5,0);assert.equal(shafts.length,4); // both miners of a missed pair keep a private mine
  admit(6,0);assert.equal(shafts.length,4);
  admit(6,0);assert.equal(shafts.length,4);
  peers[0].pickaxe.assigned=1;
  shafts.shift();admit(1,0);assert.equal(shafts.length,3);
});
test('late joins never target an absent or already extracted miner',()=>{
  const a=worker('A'), b=worker('B');hire(a);hire(b);
  const alone=add(record(fields),a,0);
  const list=[alone];
  mine.allocate(list,[b],13,3,()=>0,()=>record(fields),()=>assert.fail('absent'));
  assert.equal(list.length,2);
  assert.equal(mine.seat(alone,b),-1);
  assert.equal(mine.assign([{...alone,done:1}],b,0),null);
  assert.equal(mine.assign([{...alone,age:451}],b,0),null);
});

test('a stale movement does not repeat after disconnect, and quit is forced at 15s',()=>{
  const a=worker('A'), b=worker('B');hire(a);hire(b);
  const s=add(add(record(fields),a,0),b,1);
  assert.equal(typeof mine.orders,'function');
  mine.transmit({},a.pickaxe,s,0,3,1);
  mine.transmit({},b.pickaxe,s,1,6,1);
  assert.deepEqual(mine.orders(s,[b,a],13,2),[3,6]);
  assert.deepEqual(mine.orders(s,[b],13,3),[0,0]);
  for(let i=1;i<149;i++) assert.equal(mine.orders(s,[],13,i+3)[0],0);
  assert.equal(mine.orders(s,[],13,152)[0],15);
  a.pickaxe.pulse=153;
  assert.equal(mine.orders(s,[a],13,153)[0],0);
  assert.equal(s.away[0],0);
});

test('35 percent is an admission roll, not a promise of seeing another player', () => {
  const a=worker('A'),b=worker('B');hire(a);hire(b);
  let shared=0;
  for(let j=0;j<1000;j++) {
    const candidate=add(record(fields),a,0);
    if(mine.assign([candidate],b,j/1000)) shared++;
    assert.equal(mine.assign([candidate],b,0),null);
  }
  assert.equal(shared,350);
});
