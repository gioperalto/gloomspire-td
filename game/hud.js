import { mineHud } from "./mineHud.js";
import { columns } from "./board.js";
import { sound } from "lib/sound";
import { fit, box, clearWidth } from "lib/boxes/fit";
import { options } from "./orders.js";
import { panel as matchPanel, status, dock, hint } from "./duelHud.js";
import { waves, rates, curses } from "./court.js";
import * as profiles from "./progression.js";
import { builders } from "./roster.js";
import { packChoice } from "./duelist.js";
let pendingMode = "", preview = -1, orbitId = 0, draft = [], confirming = false, owner;
const seals = ["Court", "Lycan", "Stone", "Brood", "Mire", "Golem", "Lich", "Deep", "Mix"];
function openOrbit(mode, p) {
  pendingMode = mode;
  preview = -1;
  orbitId = profiles.selected(p)?.id ?? 0;
  draft = profiles.customPicks(p) || [0, 0, 0, 0, 0, 0];
}
function progress(p) {
  const xp = Math.floor(profiles.experience(p) * 100) / 100;
  return "Lv " + profiles.level(p) + "   ·   " + xp + " XP";
}
const starSheet = "cdn/value.1b017c2af9acce2bc2ed69a8021ad366b8cfc218ae77fd9e618efd2797d0032f.png";
function starStyle(rank){
  return `background:url('${starSheet}') ${rank*100/3}% 50% / 400% 100% no-repeat;filter:drop-shadow(0 2px 2px #07050e);`;
}
const ring="cdn/value.3d0a232127050a4c3a992dcdb5bbbe6596fe055d19af20ecfae95b789eefd575.png",atlas="cdn/value.7fe6ffbf09edb59890298d03c3b45d7fcd808b406e53e1f52f37e427369ed89a.png";
const hues=['#f06689','#79bcff','#fbba61','#d988ff','#b2e764','#64e5e9','#92a4ff','#4be1bb','#efbe79'];
const courtPairs='cdn/value.3373e67b4049633970fd1313f3311000c9672daca2cf2a7d6d864dc3eb11e562.webp';
const bestiary = [
  'cdn/value.1c03d7537be1cf4c31e64a69c5e94a23acf73e8836f2c4296f3cb67330581bf1.webp',
  'cdn/value.155e81cca8568b854d137174cdb2d2b4a1d28c8b4a6b8fa177b5340a610c57a0.webp',
  'cdn/value.b75e83a97bf47731445f432a2e1f79bcff7ec807d67886914e91ee0e882196e2.webp',
  'cdn/value.1173517b9966dbcf199e1e5f378f19e598287a31ff4a03e03cd921caa3b1a83c.webp',
  'cdn/value.0fefbfff65d3367b0a055c6fdc81c768beb184ea041f71da6ea9585c036c4a9c.webp',
];
const items = new Map();
const gold = "#f0ca83",
  ivory = "#fff1d7",
  ink = "#101321f2";
const panel = "background:" + ink + ";border:1px solid #655139;border-radius:6px;";
const ruby = "background:#96233d;border-color:#fa966c;color:#fff4d8;";
const type = "font-family:Georgia,serif;font-weight:700;";
const sans = "font-family:system-ui,sans-serif;font-weight:600;";
export function hud(s, ui) {
  const area = canvas.safeArea,
    w = clearWidth(area),
    h = area[3],
    { put } = fit(Math.min(w, h));
  const compact = w < 560,
    low = h < 500,
    cx = w / 2;
  let op = null;
  for (const b of items.values()) b.active = false;
  function line(id, text, x, y, width, height, size, css = "", button = false, hold = false) {
    if (!items.has(id)) items.set(id, { node: box("", button) });
    const entry = items.get(id),
      b = entry.node;
    entry.active = true;
    if (b.text !== text) b.text = text;
    if (
      entry.x !== x ||
      entry.y !== y ||
      entry.width !== width ||
      entry.height !== height ||
      entry.size !== size ||
      entry.css !== css ||
      entry.left !== area[0] ||
      entry.top !== area[1] ||
      !entry.visible
    ) {
      Object.assign(entry, {
        x,
        y,
        width,
        height,
        size,
        css,
        left: area[0],
        top: area[1],
        visible: true,
      });
      put(
        b,
        x,
        y,
        width,
        height,
        `color:${ivory};${sans}white-space:pre-line;line-height:1.16;${button ? "cursor:pointer;" : "pointer-events:none;"}${css}`,
        size,
      );
    }
    return button && (b.press.pressed || (hold && b.press.held));
  }
  function star(id,rank,x,y,d,z='') {
    line(id,'',x,y,d,d,1,z+starStyle(rank));
    if (!rank) return;
    // Seat a high-contrast numeral on the slightly low-set jewel, even on the small cabinet badge.
    const stroke=Math.max(1,d*.045);
    line(id+'Digit',String(rank),x,y+d*(rank===3?.077:.049),d*.47,d*.47,Math.max(11,d*.47),
      z+`font:900 ${Math.max(11,d*.47)}px/1 Georgia,serif;color:#fff9df;paint-order:stroke fill;-webkit-text-stroke:${stroke}px #1a0b1d;text-shadow:0 1px 2px #080210;background:radial-gradient(closest-side,#120724da 28%,#12072480 66%,transparent);`);
  }
  function btn(id, text, x, y, width, main = false, enabled = true) {
    return line(
      id,
      text,
      x,
      y,
      width,
      low ? 48 : 52,
      compact ? 12 : 14,
      panel +
        (main ? ruby : "") +
        (enabled ? "" : "color:#aca9af;border-color:#343849;") +
        "&:hover{border-color:#ffdfad}&:active{background:#70364b}",
      true,
    );
  }
  function label(id, text, y, size, css = "") {
    line(id, text, cx, y, w - 8, size * 1.6, size, css);
  }
  const bw = Math.min(187, (w - 42) * 0.5),
    titleY = Math.max(73, h * 0.21),
    ts = Math.min(68, w * 0.091, h * 0.104);
  const duel = ui.duel, controls = { line, btn, w, h };
  const p = ui.profile || {};
  if (owner !== ui.owner) {
    owner = ui.owner;
    pendingMode = "";
    confirming = false;
  }
  if (ui.mine) {
    pendingMode = "";
    confirming = false;
    const m = ui.mine;
    if (m.loading) {
      line("shaftBack", "", cx, h / 2, w, h, 1, "background:#100f15;");
      label("shaftLift", m.interrupted ? "Shift interrupted · Deposits kept" : "Lowering the lift…", h / 2 - 36, 16, type);
      if (btn("shaftHome", "Home", cx, h / 2 + 38, bw)) op = {action:"mine",arg:20};
    } else {
      const arg = mineHud({ ...m, width:w, height:h, now:time.now, reduceMotion:!!me?.reduceMotion },
        (id,...args) => line("pit:"+id,...args),
        () => { op = {action:"mine",arg:0,blocked:true}; });
      if (arg) op = {action:"mine",arg};
    }
    return finish();
  }
  if (ui.connecting) {
    op = matchPanel({ screen: "connecting", size: ui.connecting, courtName: builders[ui.connectingClass ?? p.chosenClass]?.name }, controls);
  } else if (duel && duel.screen !== "play") {
    op = matchPanel({ ...duel, courtName: builders[p.chosenClass]?.name,
      account: duel.screen === "result" ? progress(p) : "" }, controls);
  } else if (!ui.started && confirming) {
    const next = profiles.prestige(p) + 1;
    line("ascend", "Prestige " + next + "  ·  " + ["", "Lich Necropolis", "Custom + Crest", "Eldritch Deep-Ones"][next] +
      "\n\nReset to Level 1 and earn the Level 10, 20 and 30 classes again. Prestige rewards stay unlocked.",
      cx, h / 2, Math.min(w - 14, 440), 264, compact ? 14 : 16, panel + "padding:12px 16px 78px;");
    star("nextStar",next,cx,h/2+25,56);
    if (btn("cancelRank", "Cancel", cx - bw / 2 - 4, h / 2 + 86, bw)) confirming = false;
    if (btn("confirmRank", "Confirm", cx + bw / 2 + 4, h / 2 + 86, bw, true)) {
      confirming = false;
      op = { action:"promote" };
    }
  } else if(!ui.started && pendingMode){
    const wide=w>h*1.05, dim=Math.min(wide?w/2:w,wide?h*.96:h*.51,540),
      mx=wide?cx-dim*.49:cx, rx=wide?cx+dim*.49:cx,
      cy=wide?h*.54:h*.292, radius=dim*.346, side=dim*.88,
      panelW=Math.min(wide?w*.49:w*.96,dim*1.19,580),
      base=wide?h*.095:h*.51, unit=(h-base-12)/600;
    const image=(j)=>`background:url('${atlas}') ${j%6*20}% ${j>=6?100:0}% / 600% 200% no-repeat;`;
    const hot='&:active{filter:brightness(1.35);transform:scale(.96)}';
    line('night','',cx,h/2,canvas.width*2,canvas.height*2,1,'background:#100b1b;');
    const glow=hues[orbitId];
    line('violet','',mx,cy,dim*1.9,dim*1.9,1,`background:radial-gradient(${glow}60, #281939 30%, transparent 66%);`);
    if(!wide)line('rule','',cx,h*.074,w*.9,1,1,'background:#aa7555;');
    line('orbitTitle',(w<420?'CLASS ORBIT':pendingMode.toUpperCase()+'   ◆   CLASS ORBIT'),cx+17,Math.max(24,h*.038),w-144,32,Math.min(16,w*.037),`color:${gold};letter-spacing:1.5px;`);
    line('index',(orbitId+1)+'/9',w-26,h*.038,46,32,13,`color:${gold};`);
    line('orbitBackFace','‹ Back',46,Math.max(25,h*.038),80,32,16,`z-index:13;background:#361932;border:1px solid #c38c60;border-radius:9px;color:${gold};`);
    if(line('orbitBack','',46,Math.max(25,h*.038),80,44,1,'z-index:14;',true))pendingMode='';
    const sealsAtlas='cdn/value.6e6ee8fd5db7665023430fd3f8047d77d0e15a7ba3917715b07dd442c3449e6e.png';
    const models='cdn/value.e4f75f9b2bea73455fa84f7760d312a83cb287b9808383a56b0d26e48bdcd63b.webp';
    const crest=i=>`background:url('${sealsAtlas}') ${i%3*50}% ${Math.floor(i/3)*50}% / 300% 300% no-repeat;`;
    line('circle','',mx,cy,radius*2,radius*2,1,'border:2px solid #ae856a;border-radius:50%;box-shadow:0 0 0 5px #210d2e,0 0 0 6px #886275,0 0 32px #ac539238,inset 0 0 0 4px #210d2e,inset 0 0 0 5px #805372,inset 0 0 48px #090216;');
    for(let i=0;i<9;i++){
      const t=i*Math.PI*2/9,x=mx+radius*Math.sin(t),y=cy-radius*Math.cos(t),sz=Math.max(40,.145*dim);
      const available = profiles.unlocked(p, i);
      const edge = i === orbitId ? "border:2px solid #ffcf82;box-shadow:0 0 16px #ffc25b80;" : "";
      if (line("seal"+i, seals[i], x, y, sz, sz, Math.min(14, sz*.22),
        "z-index:3;border-radius:50%;background:#24152d;border:1px solid #735568;padding-top:"+sz*.49+"px;text-shadow:0 1px 3px #000;color:" +
        (available ? gold : "#b8a9b7") + ";" + edge + hot, true)) {
        preview = -1;
        orbitId = i;
      }
      line("emblem"+i,"",x,y-sz*.135,sz*.65,sz*.65,1,"z-index:4;"+crest(i)+(available?"":"filter:grayscale(1);opacity:.5;"));
    }
    const court = builders[orbitId], custom = orbitId === 8;
    const canStart = profiles.validBuild(p, orbitId, draft);
    const fh = dim * .36, row = n => base + unit * n;
    if (!canStart) preview = -1;
    const tier = preview < 0 ? 5 : preview;
    const house = custom ? draft[tier] : orbitId, source = builders[house];
    const portrait = (id,t,r) => {
      if (!id) return image(t+r*6);
      const sheet = id<3 ? models : bestiary[id-3];
      const rows = id<3 ? 4 : 2, frame = id<3 ? (id-1)*2+r : r;
      return `background:url('${sheet}') ${t*20}% ${frame*100/(rows-1)}% / 600% ${rows*100}% no-repeat;`;
    };
    const drop = 'filter:drop-shadow(0 4px 3px #0a0615ad);';
    const notes = type+`color:${gold};text-align:center;text-shadow:0 2px 3px #100611;`;
    const compare = preview >= 0;
    if (!canStart) {
      const k=dim*.42;
      line('sealedHouse','',mx,cy-dim*.021,k,k,1,crest(orbitId)+`filter:drop-shadow(0 0 14px ${glow}66);`);
    } else if (!house) {
      // The Court's wide wings need their own crop. Both painted forms share one transparent frame.
      const art=compare?image(tier).replace(atlas,courtPairs):image(11);
      line('focus','',mx,cy-(compare?dim*.073:dim*.033),fh*320/220,fh,1,art+drop+'animation:floatCourt 3s ease-in-out infinite alternate;@keyframes floatCourt{from{transform:translateY(-3px)}to{transform:translateY(3px)}}');
    } else {
      for(let j=compare?0:1;j<2;j++){
        const d=dim*(compare ? .237:.39);
        line('model'+j,'',mx+(compare?(j-.5)*dim*.26:0),cy-dim*(compare ? .065:.034),d*(house?1:320/220),d,1,portrait(house,tier,j)+drop);
      }
    }
    if(compare){
      const longest=Math.max(source.names[tier].length,source.evolved[tier].length);
      const meta='T'+(tier+1)+' · '+(custom?seals[house]+' · ':'')+source.costs[tier]+' E';
      line('detail',source.names[tier]+'\n'+source.evolved[tier]+'\n'+meta,mx,cy+dim*(house ? .137 : .165),dim*.46,dim*.11,Math.min(16,dim*.035,dim*.80/longest),notes+`white-space:pre;transform:scaleX(${Math.min(1,18/longest)});`);
    } else {
      line('detail',canStart?progress(p):'L O C K E D',mx,cy+dim*.192,dim*.415,dim*.065,Math.min(15,dim*.034),notes);
    }
    line("className", court.name, rx, row(39), panelW, unit*75, Math.min(panelW*.078,unit*55), type);
    line("bonus", "", rx, row(148), panelW*.96, unit*119, 1, `background:${glow}14;border:1px solid ${glow}82;border-radius:9px;`);
    line("life", custom ? (canStart ? "Tap a tier to cycle factions" : "Mixed roster") : court.passive, rx, row(114), panelW*.91, unit*44, Math.min(17,panelW*.046,unit*26), type+`color:${glow};`);
    line("heal", custom && !canStart ? "Combine units from different classes. Unit skills stay, but faction bonuses don’t." : court.description, rx, row(165), panelW*.89, unit*76, Math.min(15,panelW*.035,unit*23), sans);
    if (!canStart) {
      // A sealed house has no portrait, unit name or hidden tap target.
      const gate = profiles.requirement(orbitId), rank = gate.startsWith('Prestige ') ? Number(gate.slice(9)) : 0;
      const d=Math.min(unit*136,panelW*.29);
      for(const dir of [-1,1]) line('sealRay'+dir,'',rx+dir*panelW*.28,row(316),panelW*.30,1,1,`background:linear-gradient(${dir===1?'to right':'to left'},${gold},transparent);`);
      if(rank) star('gateStar',rank,rx,row(316),d);
      else {
        line('gateDisc','',rx,row(316),d*.87,d*.87,1,`border:1px solid ${glow};background:radial-gradient(${glow}33,#110d1e);border-radius:50%;box-shadow:0 0 0 4px #170f21,0 0 0 5px ${glow}44;`);
        line('gateLevel',gate.slice(6),rx,row(316),d,d,d*.44,notes);
      }
      line('gateText',rank?gate:'Unlock at '+gate,rx,row(427),panelW,unit*64,Math.min(21,unit*32,panelW*.055),notes);
      line('gateProgress',rank?'Prestige at Level 40 to upgrade your star':'Your level  ·  '+profiles.level(p),rx,row(484),panelW,unit*46,Math.min(15,unit*23,panelW*.039),'color:#cfbed5;');
      return finish();
    }
    // Shared caption grid: the source changes the artwork and price, never the typography.
    const cellW=panelW*.306, artH=Math.min(unit*104,cellW*220/320);
    const nameSize=Math.min(18,unit*23,panelW*.041);
    for (let i = 0; i < 6; i++) {
      const x=rx+panelW*.323*(i%3-1), y=row(278+129*Math.floor(i/3));
      const id=custom?draft[i]:orbitId;
      const selected=preview===i;
      line('thumb'+i,'',x,y,artH*(id?1:320/220),artH,1,portrait(id,i,0));
      const style=(selected?'border-bottom:2px solid #ffba73;':'')+hot;
      if(line('summon'+i,'',x,y,cellW,Math.max(36,artH),1,style,true)) {
        if (custom && canStart) {
          do { draft[i] = (draft[i]+1)%8; } while (!profiles.unlocked(p,draft[i]));
        }
        preview = preview === i && !custom ? -1 : i;
      }
      line('caption'+i,builders[id].names[i],x,y+unit*70,panelW*.32,unit*30,nameSize,notes+'white-space:nowrap;');
    }
    const label = "Choose " + court.name + "   ›";
    if (line("orbitConfirm", label, rx, row(549), panelW*.96, Math.max(44,unit*89),Math.min(panelW*.059,unit*38),
      type+"z-index:12;border:2px solid #edb269;border-radius:9px;background:linear-gradient(#b82a42,#650f21);" + hot,true)) {
      op = {action:pendingMode, arg:packChoice(orbitId,draft)};
      pendingMode = "";
    }
  }else if(!ui.started){

    // Cabinet artwork in source pixels. Portrait keeps the original composition;
    // turn the machine sideways and the marquee and keys sit beside the cart.
    const art = 'cdn/value.e17e0d3a41f69c923b2d163e5423e3638a3935d3b44320da022914501f6d0faa.webp';
    const full=canvas.width, high=canvas.height, wide=w>h*.91;
    const still=typeof me!=='undefined' && me?.reduceMotion;
    const mid=wide? w*.72 : full/2-area[0];
    const sw=wide?Math.min(w*.555,h*.97,820):Math.min(full,(h+18)*.62);
    const sx=sw/1024, sy=wide?sx:Math.min(sx*1.07,(high-area[1]-4)/2176);
    const top=wide?(h-1090*sy)/2:Math.max(4,(high-area[1]-2176*sy)*.45);
    const deck=wide?top+360*sy:top+1446*sy;
    const img=(x,y,u,v)=>`background:url('${art}') ${-x*u}px ${-y*v}px / ${1024*u}px ${2176*v}px no-repeat;`;
    line('cabinetRoom','',full*.5-area[0],high*.5-area[1],full+2,high+2,1,`background:#08080a url('cdn/value.b8b07212a0f052b509d9a8150de90052539fe660c15356a718d8cf7c85a289d9.webp') center/cover;`);
    const edge=`box-shadow:0 0 32px #000c,0 0 0 2px #72502a;`;
    const gx=wide?w*.218:mid, gu=wide?Math.min(w*.414/1024,h/1070):sx, gv=wide?gu:sy;
    const gy=wide?h/2-905*gv:top;
    if(wide){
      line('cartScene','',gx,h/2,1024*gu,1070*gv,1,img(0,370,gu,gv)+edge+'border-radius:9px;');
      line('marquee','',mid,top+180*sy,sw,360*sy,1,img(0,0,sx,sy)+edge+'border-radius:9px 9px 0 0;');
      line('controls','',mid,deck+365*sy,sw,730*sy,1,img(0,1446,sx,sy)+edge+'border-radius:0 0 9px 9px;');
    }else{
      line('arcade','',mid,top+1088*sy,sw,2176*sy,1,img(0,0,sx,sy)+edge);
      if(top+area[1]>0)line('lintel','',mid,(top-area[1])/2,sw,top+area[1]+1,1,`background:url('${art}') center top / 100% 22000%;`);
    }
    const glow=(id,x,y,r,color,speed)=>line(id,'',x,y,r,r,1,`background:radial-gradient(${color},transparent 69%);`+(still?'opacity:.4;':`animation:lamp${id} ${speed}s ease-in-out infinite alternate;@keyframes lamp${id}{from{opacity:.13}to{opacity:1}}`));
    glow('cap',gx+135*gu,gy+540*gv,365*gu,'#fff8adac',1.4);
    glow('wheel',gx-194*gu,gy+1320*gv,210*gu,'#ffd561d9',.39);
    for(const n of [-1,1]) glow(n<0?'leftLed':'rightLed',mid+308*n*sx,deck+643*sy,133*sx,'#ff2300d0',n<0?1.3:1.65);
    const rankUp=profiles.level(p)===40 && profiles.prestige(p)<3;
    const xpLabel=(rankUp?'Prestige  ›   ':'')+progress(p);
    const barW=Math.max(sw*.58,Math.min(sw*.81,xpLabel.length*7.1+57));
    const rank=profiles.prestige(p), badgeSize=Math.min(barW*.166,sy*[59,75,80,83][rank]);
    line('coinBar','',mid,top+46*sy,barW,73*sy,1,"z-index:5;background:url('cdn/value.e6db8606c8399122a349a0737b9244897a4d175030288b01b9570765953a83fa.png') center / 100% 100% no-repeat;");
    star('rankBadge',rank,mid-barW*.376,top+46*sy,badgeSize,'z-index:6;');
    if(line('account',xpLabel,mid,top+46*sy,barW,Math.max(44,73*sy),Math.min(17,sy*39,barW*1.22/xpLabel.length),type+`z-index:7;padding-left:${barW*.12}px;white-space:nowrap;color:${rankUp?'#ffe35c':'#ffe3a9'};text-shadow:0 2px 2px #000;`,true)&&rankUp)confirming=true;
    // Each raised cap redraws its own slice on hover/press; keep semantic labels
    // for the native controls. No second label over the hand-lettered keys.
    const keys=[['solo','Solo',114,46,391,193],['goblin','Goblin Mode',519,46,391,193],['1v1','1v1',59,240,446,239],['2v2','2v2',519,240,446,239]];
    for(const [id,label,x,y,kw,kh] of keys){
      const px=mid+(x+kw/2-512)*sx, py=deck+(y+kh/2)*sy;
      // Cover the old painted key, not just its hit target.
      const mining=id==='goblin';
      const keyStyle=mining ? type+`text-transform:uppercase;letter-spacing:.5px;white-space:nowrap;color:#ffefad;
        background:linear-gradient(#a6ad54 0%,#667b33 10%,#375230 47%,#203d27 86%,#13271b 87%);
        border:3px solid #d69c49;box-shadow:inset 0 0 0 3px #442b1e,inset 0 -7px 0 #142518,0 0 0 2px #211716;
        border-radius:12px;text-shadow:0 2px 0 #28170e,1px 0 0 #28170e;&:hover{filter:brightness(1.12)}&:active{filter:brightness(1.35)}` : img(x,1446+y,sx,sy)+`color:transparent;border-radius:10%;user-select:none;&:hover{filter:brightness(1.14)}&:active{filter:brightness(1.38);${still?'':'transform:translateY(2px) scale(.97);'}}`;
      if(line('home'+id,label,px,py,kw*sx,kh*sy,mining?Math.min(25,kw*sx*.102,kh*sy*.31):14,keyStyle,true)){
        if(typeof sound==='function')sound('cdn/sfx-click.mp3',null,{gain:.66,rate:id==='solo'?1.05:id==='goblin'?1.27:id==='1v1'?.88:.76});
        if(mining) op={action:'goblin'};
        else openOrbit(id,p);
      }
    }
  } else if (s.phase === 'lost') {

    const gap = ts * 0.8 + 18;
    label(
      "kicker",
      "WAVE  " + s.wave + "    /    " + s.kills + "  SLAIN",
      titleY - gap,
      compact ? 11 : 14,
      `color:${gold};text-shadow:0 2px 4px #000;`,
    );
    label(
      "title",
      "HEART FALLEN",
      titleY,
      ts,
      `${type}white-space:nowrap;letter-spacing:1px;text-shadow:0 3px 1px #52182d,0 5px 14px #000;`,
    );
    label(
      "sub",
      progress(p),
      titleY + gap,
      14,
      `${type}color:${gold};text-shadow:0 2px 4px #000;`,
    );
    const y = h - (low ? 44 : 88);
    if (btn("home", "Change class / Home", cx, y - 60, Math.min(240, w - 16))) op = { action:"quit" };
    if (btn("solo", "Solo   ›", cx - bw / 2 - 6, y, bw, true)) op = { action: "solo" };
    if (btn("goblin", "Goblin Mode   ›", cx + bw / 2 + 6, y, bw)) op = { action: "goblin" };
    if (!low)
      label(
        "mode",
        "Defend the Heart or mine for XP.",
        h - 35,
        compact ? 11 : 14,
        "text-shadow:0 2px 5px #000;",
      );
  } else {
    const build = s.phase === "build",
      tile = s.wave > 20 && !s.grid[ui.tile] ? -1 : ui.tile,
      drawer = ui.drawer;
    const wave = waves[Math.min(s.wave, 21) - 1],
      short = compact ? 12 : 15;
    const max = Math.min(w - 12, 846);
    line(
      "bar",
      `♥ ${s.heart}  ·  ${s.essence} E  ·  ${Math.floor(s.gold)} G  ·  +${s.income}/wave  ·  ${s.used}/${s.cap} S`,
      cx,
      19,
      max,
      34,
      short,
      panel + "color:" + gold + ";",
    );
    line(
      "wave",
      `${s.wave > 20 ? "Overdrive" : "Wave"} ${s.wave}   ·   ${wave}   ·   ${build ? Math.ceil(s.left / 20) + "s" : "Battle"}`,
      cx,
      51,
      max,
      26,
      compact ? 12 : 15,
      "background:#0f1222dc;border-radius:4px;",
    );
    if (duel && tile < 0 && !drawer) op = status(duel, controls);
    if (duel && duel.mine !== duel.watch) {
      // A scouted court is read-only. The lane return button owns the dock.
    } else if (build) {
      const i = tile < 0 ? -1 : s.grid[tile] - 1;
      const title = drawer
        ? "Send 40 G to block a rival curse"
        : tile < 0
          ? s.wave > 20
            ? "No new towers · Waves start automatically"
            : s.used
              ? "Tap a tile to summon or evolve"
              : "Tap a front tile · " + builders[s.builder].name
          : i < 0
            ? "Row " + (1 + Math.floor(tile / columns)) + "  ·  " + (s.cap - s.used) + " supply free  ·  T6 needs 2×2"
            : (s.up[i] ? s.evolved : s.names)[s.tier[i]];
      const rows = duel ? dock(s, tile, drawer) : options(s, tile, drawer),
        two = compact && rows.length === 6;
      const unit = Math.min(142, (w - 10) / (two ? 3 : rows.length)),
        bottom = h - (low ? 28 : 34),
        level = bottom - (two ? 55 : 0);
      const help = ui.notice || (duel ? hint(duel, drawer, title) : title);
      line(
        "hint",
        help,
        cx,
        level - 44,
        Math.min(w - 12, 478),
        28,
        compact ? 12 : 14,
        `background:#161525ed;border-radius:4px;color:${gold};`,
      );
      for (let j = 0; j < rows.length; j++) {
        const r = rows[j],
          n = two ? 3 : rows.length;
        if (
          btn(
            "order" + j,
            r.label + "\n" + r.hint,
            cx + ((j % n) - (n - 1) / 2) * unit,
            level + Math.floor(j / n) * 55,
            unit - 4,
            r.action === "ready",
            r.enabled,
          )
        )
          op = r;
      }
      if (tile >= 0 || drawer) {
        if (btn("close", "Back", w - 37, 93, 66)) op = { action: "close" };
      } else if (!duel) {
        if (btn("guide", "Guide", 38, 93, 68)) op = { action: "guide" };
        if (
          s.ward < 3 &&
          s.gold >= 120 &&
          btn("ward", "Ward +\n120 G", w - 38, s.heart < 1000 ? 150 : 93, 68)
        )
          op = { action: "ward" };
        if (s.heart < 1000 && btn("heal", "Heal\n60 G", w - 38, 93, 68, false, s.gold >= 60))
          op = { action: "heal" };
        if (!low)
          line(
            "mine",
            `${s.miners}/10 miners   ·   Tier ${s.speed}   ·   ${(s.miners * rates[s.speed - 1]) / 4} G/s`,
            cx,
            h - 103,
            330,
            22,
            12,
            "color:#f7cc81;background:#111522d9;",
          );
      }
    } else {
      const note = s.haste
        ? "Crimson Tithe   ·   +25% attack speed"
        : s.incoming >= 0
          ? "Rival sent " + curses[s.incoming]
          : "Guard the Elder Heart";
      line("engaged", duel?.center ? "Center Sanctum" : note, cx, h - 32, Math.min(w - 10, 400), 40, 14, panel);
    }
    if (ui.guide) {
      const gh = Math.min(324, h - 10),
        gw = Math.min(450, w - 12);
      op = null;
      line(
        "manual",
        `${builders[s.builder].name}\n\nStop the crusade before it reaches the Heart. Place melee at the banners and casters behind. Tap a unit to evolve or sell it. Ready starts waves 1–20 early.\n\nEssence (E) buys troops and miners. Gold (G) buys supply (S) and curses. Evolving costs no supply. Curses raise your income.\n\nOverdrive (21+): No new towers. Waves start automatically after 5s.`,
        cx,
        h / 2,
        gw,
        gh,
        compact ? 13 : 15,
        panel + "padding:10px 18px 60px;z-index:11;",
      );
      if (
        line(
          "return",
          "Resume",
          cx - 69,
          h / 2 + gh / 2 - 34,
          126,
          48,
          15,
          panel + ruby + "z-index:12;",
          true,
        )
      )
        op = { action: "guide" };
      if (
        line(
          "quit",
          "End run",
          cx + 69,
          h / 2 + gh / 2 - 34,
          126,
          48,
          15,
          panel + "z-index:12;",
          true,
        )
      )
        op = { action: "quit" };
    }
    if (ui.pop > 0)
      line(
        "paid",
        ui.gain,
        cx,
        h * 0.36 + 28 * ui.pop,
        230,
        32,
        18,
        `color:${gold};text-shadow:0 2px 2px black;${type}`,
      );
  }
  return finish();
  function finish(){
    for (const b of items.values()) if (!b.active && b.visible) {
      b.node.style = "display:none";
      b.visible = false;
    }
    return op;
  }
}
