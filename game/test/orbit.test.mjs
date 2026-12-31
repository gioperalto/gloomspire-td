import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import * as profiles from "../progression.js";
import { packChoice, readChoice } from "../duelist.js";
import { builders } from "../roster.js";
import { create, act, waves, rates } from "../court.js";
import { options } from "../orders.js";
import { modes, panel as matchPanel } from "../duelHud.js";
import { mineHud } from "../mineHud.js";
import { createMine, floorFor, visible } from "../mineRules.js";

function orbit(profile, width=390, height=844) {
  const boxes = [], s = create();
  const source = readFileSync(new URL("../hud.js", import.meta.url), "utf8");
  const draw = runInNewContext(source.replace(/^import .*$/gm, "").replace("export function hud", "function hud") + "\nhud", {
    canvas: { width, height, safeArea:[0,0,width,height] }, clearWidth:a=>a[2], time:{now:1},
    fit:()=>({put(b,x,y,w,h,css,size){ Object.assign(b,{x,y,w,h,css,size,style:"visible"}); }}),
    box(_,button){const b={button,press:{}}; boxes.push(b);return b;},
    profiles, packChoice, builders, modes, matchPanel, options, waves, rates, mineHud, me:{},
  });
  const frame=()=>draw(s,{profile,started:false});
  const list=()=>boxes.filter(b=>b.style==="visible");
  function press(target){
    frame();
    const b=typeof target==="number" ? list().find(b=>Math.abs(b.x-(195+390*.346*Math.sin(target*Math.PI*2/9)))<1 && Math.abs(b.y-(844*.292-390*.346*Math.cos(target*Math.PI*2/9)))<1)
      : list().find(b=>typeof target==="function" ? target(b) : target.test(b.text));
    assert.ok(b, `missing ${target}: ${list().map(b=>b.text).join(" / ")}`);
    b.press.pressed=true;const op=frame();b.press.pressed=false;frame();return op;
  }
  function tier(i) {
    const portraits=list().filter(b=>b.css.includes('600%')&&b.css.includes('no-repeat')&&b.size===1&&b.h<Math.min(width,height)*.25 && !b.button).sort((a,b)=>a.y-b.y||a.x-b.x).slice(-6);
    return list().find(b=>b.button && b.x===portraits[i].x && b.y===portraits[i].y);
  }
  function lose() {
    s.phase="lost"; s.wave=5;
    draw(s,{profile,started:true});
    return list();
  }
  return {press, lose, list, tier, frame, mine:mine=>draw(s,{profile,mine}), connecting(id) {draw(s,{connecting:4,connectingClass:id});}, text:()=>list().map(b=>b.text).join(" / ")};
}

test("Vampire Court keeps each enlarged tier illustration unobstructed",()=>{
  for(const [w,h,minW,minH] of [[844,390,126.54,59.09],[390,844,114.56,69.60]]) {
    const {press,list,text,tier}=orbit({prestige:2},w,h);
    press(/^Solo/);
    function hit(x,y) {
      const hits=list().filter(b=>b.button && Math.abs(b.x-x)<=b.w/2 && Math.abs(b.y-y)<=b.h/2);
      assert.equal(hits.length,1,`expected one button at ${x},${y}`);
      assert.match(hits[0].css,/cursor:pointer/);
      return hits[0];
    }
    for(let i=0;i<6;i++) {
      const sprite=`) ${i*20}% 0% / 600% 200%`;
      const art=list().find(b=>b.css.includes(sprite) && !b.css.includes("floatCourt"));
      const target=hit(art.x,art.y);
      assert.ok(target.w>=minW && target.h>=minH);
      assert.equal(art.x,target.x);
      assert.equal(art.y,target.y);
      assert.ok(Math.abs(art.w/art.h-320/220)<1e-6,`${w}×${h} tier ${i+1}: ${art.w}×${art.h}`);
      assert.ok(Math.abs(art.h-Math.min(target.h,target.w*220/320))<1e-6);
      assert.ok(!art.button && art.css.includes("pointer-events:none"));
      const caption=list().find(b=>b.text===["Thrall","Stalker","Duelist","Acolyte","Baron","Nosferatu"][i]);
      assert.ok(caption.x===art.x && caption.y>art.y+art.h/2);
      press(b=>b===target);
      const rows=list(), focus=rows.find(b=>b.css.includes("floatCourt"));
      assert.ok(focus?.css.includes(sprite) && focus.w>190 && focus.h>130,builders[0].names[i]);
      for(const b of rows.slice(rows.indexOf(focus)+1)) {
        assert.ok(Math.abs(b.x-focus.x)*2>=b.w+focus.w || Math.abs(b.y-focus.y)*2>=b.h+focus.h,
          `Artwork covered by ${b.text}`);
      }
      // Taps outside the illustration must still deselect and reselect this tier.
      for(const [side,selected] of [[-1,false],[1,true]]) {
        const edge=hit(target.x+side*(target.w/2-1),target.y+side*(target.h/2-1));
        assert.equal(edge,target);
        press(b=>b===edge);
        assert.equal(list().find(b=>b.css.includes("floatCourt")).css.includes(sprite),selected);
        assert.equal(target.css.includes("border-bottom:"),selected);
      }
    }
    press(/^Lycan$/);press(b=>b===tier(0));
    assert.match(text(),/Trapper/);
    press(/^Mix$/);press(b=>b===tier(0));
    assert.match(text(),/Trapper/);
    press(/^Court$/);
    assert.equal(press(/Choose Vampire Court/).arg,0);
  }
});

test("loss heading leaves the completed run's progress readable on phones",()=>{
  for(const [w,h] of [[320,568],[390,844],[844,390]]) {
    const rows=orbit({xp:20},w,h).lose();
    const title=rows.find(b=>b.text==="HEART FALLEN"), xp=rows.find(b=>b.text.includes("20 XP"));
    const wave=rows.find(b=>b.text.includes("WAVE"));
    assert.ok(title.y-title.h/2 > wave.y+wave.h/2);
    assert.ok(title.y+title.h/2 < xp.y-xp.h/2);
    assert.match(title.css,/white-space:nowrap/);
  }
});

for (const mode of ["Solo","1v1","2v2"]) test(mode+" previews every seal but only launches unlocked choices",()=>{
  const p={xp:0,prestige:0};
  const {press,text,tier,list}=orbit(p);
  press(new RegExp("^"+mode));
  for(let i=3;i<9;i++){
    press(i);
    assert.ok(text().includes(builders[i].name));
    assert.match(text(),/L O C K E D/);
    assert.doesNotMatch(text(),/Choose |Tap a tier|Sapphire|Amethyst|Ruby Star/);
    assert.equal(list().filter(b=>b.button).length,10); // back + nine seals
    assert.ok(!list().some(b=>b.css.includes("600%")));
    assert.ok(text().includes(profiles.requirement(i)));
    if(i>=6)assert.ok(list().some(b=>b.text===profiles.requirement(i).slice(9)));
  }
  press(1);
  assert.match(text(),/Lunar Cycle/i);
  assert.match(text(),/Ravager/);press(b=>b===tier(2));assert.match(text(),/T3 · 155 E/);
  const op=press(/Choose Lycan/);
  assert.equal(op.action,mode.toLowerCase());assert.equal(op.arg,1);
});

test("Custom edits one tier at a time without changing saved choices before confirmation",()=>{
  const p={prestige:2,xp:0};const {press,text,tier,list}=orbit(p);
  press(/^Solo/);press(8);
  press(b=>b===tier(0));press(b=>b===tier(1));press(b=>b===tier(1));
  assert.equal(p.custom,undefined);
  assert.match(text(),/Woodsman/);
  const op=press(/Choose Custom/);
  assert.deepEqual(readChoice(op.arg),{builder:8,picks:[1,2,0,0,0,0]});
});

test("Prestige needs explicit confirmation and allows cancel",()=>{
  const p={xp:812,xpFraction:500000,prestige:0};const {press}=orbit(p);
  assert.equal(press(/^Prestige/),null);assert.equal(press(/Cancel/),null);
  assert.equal(p.prestige,0);press(/^Prestige/);assert.equal(press(/Confirm/).action,"promote");
});

test("summon and evolution dock quote the selected source, including mixed picks",()=>{
  for(let i=0;i<9;i++)for(let t=0;t<6;t++){
    const s=create("solo",i,[1,2,3,4,5,6]);s.essence=9999;
    const item=options(s,0,false)[t];
    assert.ok(s.names[t].includes(item.label),item.label);
    assert.equal(item.hint,s.costs[t]+" E · "+[1,2,3,4,6,10][t]+" S");assert.ok(act(s,"summon",t,0));
    assert.equal(options(s,0,false)[0].hint,s.costs[t]+" E");
  }
});

test('all unlocked houses show six thumbnail illustrations and a comparison for each tier',()=>{
  const {press,list,text,tier}=orbit({xp:812,prestige:3});
  press(/^Solo/);
  for(let id=0;id<8;id++){
    press(id);
    for(let i=0;i<6;i++){
      const target=tier(i);
      const caption=list().find(b=>b.x===target.x&&b.y>target.y&&b.text);
      assert.equal(caption.text, builders[id].names[i]);
      assert.ok(caption.css.includes('Georgia,serif') && caption.css.includes('color:#f0ca83'));
      assert.ok(target,`${id} tier ${i}`);
      assert.ok(list().some(b=>!b.button&&Math.abs(b.x-target.x)<1 && Math.abs(b.y-target.y)<target.h/2 && b.css.includes('600%')));
      press(b=>b===target);
      assert.ok(text().includes(`T${i+1} · ${builders[id].costs[i]} E`));
      assert.ok(text().includes(builders[id].names[i]+'\n'+builders[id].evolved[i]));
      const art=list().filter(b=>b.y<365 && b.css.includes('600%'));
      assert.equal(art.length,id?2:1);
      if(id) assert.notEqual(art[0].css,art[1].css);
    }
  }
});

test('the actual 2v2 Connecting banner keeps the packed choice even without a profile',()=>{
  const menu=orbit(undefined);
  for(const id of [1,8,0,2]){
    menu.connecting(id);
    assert.ok(menu.text().includes('2v2   ◆   '+builders[id].name));
    assert.ok(menu.text().includes('Cancel'));
  }
});


test('cabinet numbers ranks 1–3 on the star alone and retains level and XP',()=>{
  const p={xp:55,prestige:0}, m=orbit(p), styles=new Set();
  for(;p.prestige<=3;p.prestige++){
    m.frame();
    assert.match(m.text(),/Lv 5.*55 XP/);
    assert.doesNotMatch(m.text(),/P[0-3]|Prestige [0-3]/);
    const badge=m.list().find(b=>b.css.includes('400% 100%'));
    assert.ok(badge && badge.x<124);
    const digit=m.list().find(b=>b.x===badge.x && /^[0-3]$/.test(b.text));
    if(p.prestige){
      assert.equal(digit.text,String(p.prestige));
      assert.ok(Math.abs(digit.y-badge.y)<badge.h*.1);
    }else assert.equal(digit,undefined);
    styles.add(badge.css);
  }
  assert.equal(styles.size,4);
});

test('one clear name per unit across Orbit, Custom drafts and the dock', () => {
  const names = builders.slice(0, 8).flatMap(b => [...b.names, ...b.evolved]);
  assert.equal(names.length, 96);
  assert.equal(builders[7].names[5], 'Leviathan');
  for (const name of names) assert.match(name, /^[A-Z][a-z]{2,10}$/);
  assert.equal(new Set(names).size, names.length);
  for (let id = 0; id < 8; id++) {
    const s = create('solo', 8, Array(6).fill(id));
    assert.deepEqual(options(s, 0, false).map(item => item.label), builders[id].names);
    assert.deepEqual(s.evolved, builders[id].evolved);
  }
});

test('Goblin Mode replaces Reflex on the cabinet and loss screen without class selection', () => {
  for (const [w,h] of [[390,844],[844,390],[720,720]]) {
    const menu=orbit({xp:0},w,h);menu.frame();
    const key=menu.list().find(b=>b.button && b.text==='Goblin Mode');
    assert.ok(key,'missing mine key');
    assert.ok(key.css.includes('background:') && !key.css.includes('color:transparent'));
    assert.doesNotMatch(menu.text(),/reflex/i);
    assert.equal(menu.press(/^Goblin Mode/).action,'goblin');
    assert.ok(!menu.text().includes('Choose Vampire'));
    const loss=menu.lose();
    assert.ok(loss.some(b=>b.button && b.text.includes('Goblin')));
    assert.ok(loss.every(b=>!/reflex/i.test(b.text)));
  }
});

let shiftId = 0;
function shift() {
  const g = createMine(42);
  return { g, seat:0, run:++shiftId, earned:0, floor:floorFor(g,0),
    visible:Array.from({length:195},(_,i)=>visible(g,0,i)) };
}

test('short mine areas keep real HUD targets clear of the shaft and each other',()=>{
  for (const [w,h] of [[480,320],[320,320],[360,360],[500,320],[568,320]]) {
    const menu = orbit({},w,h), ui = shift();
    ui.g.miners[0].perks = 4;
    menu.mine(ui);
    const rows = menu.list(), shaft = rows.find(b=>b.css.includes('z-index:1;'));
    const keys = rows.filter(b=>b.button);
    assert.equal(keys.length,13);
    assert.ok(shaft.w >= 162 && shaft.h >= 142,`${w}x${h} shaft ${shaft.w}x${shaft.h}`);
    for (const key of keys) {
      assert.ok(key.w >= 44 && key.h >= 44 && key.size >= 11, key.text);
      assert.ok(key.x >= key.w/2 && key.x+key.w/2 <= w && key.y >= key.h/2 && key.y+key.h/2 <= h, key.text);
      for (const other of [shaft,...keys]) if (key !== other) {
        assert.ok(Math.abs(key.x-other.x)*2 >= key.w+other.w || Math.abs(key.y-other.y)*2 >= key.h+other.h,
          `${w}x${h} ${key.text} overlaps ${other.text || 'shaft'}`);
      }
    }
    const right = keys.find(b=>b.text==='▶');
    right.press.held = true;
    assert.equal(menu.mine(ui).arg,2);
  }
});

test('Help and Quit capture mine input from the opening through the closing frame',()=>{
  const menu = orbit({}), ui = shift(), before = structuredClone(ui);
  const blocked = {action:'mine',arg:0,blocked:true};
  function tap(text) {
    const key = menu.list().find(b=>b.button && b.text===text);
    assert.ok(key,text);
    key.press.pressed = true;
    const op = menu.mine(ui);
    key.press.pressed = false;
    return {...op};
  }
  for (const [open,close] of [['Help','Back'],['Quit','Stay']]) {
    assert.equal(menu.mine(ui),null);
    assert.deepEqual(tap(open),blocked);
    assert.deepEqual({...menu.mine(ui)},blocked);
    assert.deepEqual(tap(close),blocked);
    assert.equal(menu.mine(ui),null);
    assert.deepEqual(tap('▲'),{action:'mine',arg:1});
  }
  assert.deepEqual(tap('Help'),blocked);
  menu.mine(ui);
  assert.deepEqual(tap('Quit'),blocked);
  menu.mine(ui);
  assert.deepEqual(tap('Quit run'),{action:'mine',arg:15});
  assert.deepEqual(ui,before);
});

test('a mine reconnect hides the cabinet and offers a way back',()=>{
  const menu=orbit({});menu.frame();menu.mine({loading:true});
  assert.doesNotMatch(menu.text(),/Solo|1v1|2v2/);
  const back=menu.list().find(b=>b.button && /Home/.test(b.text));
  assert.ok(back);
  back.press.pressed=true;
  assert.equal(menu.mine({loading:true,interrupted:true}).arg,20);
  assert.match(menu.text(),/deposit/i);
});
