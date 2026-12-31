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

function orbit(profile, width=390, height=844) {
  const boxes = [], s = create();
  const source = readFileSync(new URL("../hud.js", import.meta.url), "utf8");
  const draw = runInNewContext(source.replace(/^import .*$/gm, "").replace("export function hud", "function hud") + "\nhud", {
    canvas: { width, height, safeArea:[0,0,width,height] }, clearWidth:a=>a[2], time:{now:1},
    fit:()=>({put(b,x,y,w,h,css,size){ Object.assign(b,{x,y,w,h,css,size,style:"visible"}); }}),
    box(_,button){const b={button,press:{}}; boxes.push(b);return b;},
    profiles, packChoice, builders, modes, matchPanel, options, waves, rates,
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
  function lose() {
    s.phase="lost"; s.wave=5;
    draw(s,{profile,started:true});
    return list();
  }
  return {press, lose, list, text:()=>list().map(b=>b.text).join(" / ")};
}

test("Vampire Court keeps each enlarged tier illustration unobstructed",()=>{
  for(const [w,h,minW,minH] of [[844,390,126.54,59.09],[390,844,114.56,69.60]]) {
    const {press,list,text}=orbit({prestige:2},w,h);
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
      const caption=list().find(b=>b.text===["Thrall","Stalker","Duelist","Acolyte","Baron","Patriarch"][i]);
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
    press(/^Lycan$/);press(/^T1 .*Woodsman/);
    assert.match(text(),/Feral Trapper/);
    press(/^Mix$/);press(/^T1 .*Thrall/);
    assert.match(text(),/Feral Trapper/);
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

for (const mode of ["Solo","Reflex","1v1","2v2"]) test(mode+" previews every seal but only launches unlocked choices",()=>{
  const p={xp:0,prestige:0};
  const {press,text}=orbit(p);
  press(new RegExp("^"+mode));
  for(let i=3;i<9;i++){
    press(i);
    assert.ok(text().includes(builders[i].name));
    assert.equal(press(new RegExp(profiles.requirement(i))),null);
  }
  press(1);
  assert.match(text(),/Lunar Cycle/i);
  assert.match(text(),/Ravager\n155 E/);
  const op=press(/Choose Lycan/);
  assert.equal(op.action,mode.toLowerCase());assert.equal(op.arg,1);
});

test("Custom edits one tier at a time without changing saved choices before confirmation",()=>{
  const p={prestige:2,xp:0};const {press,text}=orbit(p);
  press(/^Solo/);press(8);
  press(/T1 .*Thrall/);press(/T2 .*Stalker/);press(/T2 .*Wolf/);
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
    assert.equal(item.hint,s.costs[t]+" E");assert.ok(act(s,"summon",t,0));
    assert.equal(options(s,0,false)[0].hint,s.costs[t]+" E");
  }
});
