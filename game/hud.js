import { fit, box, clearWidth } from "lib/boxes/fit";
import { options } from "./orders.js";
import { modes, panel as matchPanel, status, dock, hint } from "./duelHud.js";
import { names, evolved, waves, rates, curses } from "./court.js";
let pendingMode = "",preview=-1,locked=0;
const ring="cdn/value.3d0a232127050a4c3a992dcdb5bbbe6596fe055d19af20ecfae95b789eefd575.png",atlas="cdn/value.7fe6ffbf09edb59890298d03c3b45d7fcd808b406e53e1f52f37e427369ed89a.png";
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
  function line(id, text, x, y, width, height, size, css = "", button = false) {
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
    return button && b.press.pressed;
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
    titleY = h * (low ? 0.16 : 0.195),
    ts = Math.min(80, w * 0.117, h * 0.123);
  const duel = ui.duel, controls = { line, btn, w, h };
  if (duel && duel.screen !== "play") {
    op = matchPanel(duel, controls);
  } else if(!ui.started && pendingMode){
    const wide=w>h*1.05, dim=Math.min(wide?w/2:w,wide?h*.96:h*.51,540),
      mx=wide?cx-dim*.49:cx, rx=wide?cx+dim*.49:cx,
      cy=wide?h*.54:h*.292, radius=dim*.346, side=dim*.88,
      panelW=Math.min(wide?w*.49:w*.96,dim*1.19,580),
      base=wide?h*.095:h*.51, unit=(h-base-12)/600;
    const image=(j)=>`background:url('${atlas}') ${j%6*20}% ${j>=6?100:0}% / 600% 200% no-repeat;`;
    const hot='&:active{filter:brightness(1.35);transform:scale(.96)}';
    line('night','',cx,h/2,canvas.width*2,canvas.height*2,1,'background:#100b1b;');
    line('violet','',mx,cy,dim*1.9,dim*1.9,1,'background:radial-gradient(#5c3374, #2b1a45 30%, transparent 68%);');
    line('rule','',cx,h*.074,w*.9,1,1,'background:#aa7555;');
    line('orbitTitle',(w<420?'CLASS ORBIT':pendingMode.toUpperCase()+'   ◆   CLASS ORBIT'),cx+17,Math.max(24,h*.038),w-144,32,Math.min(16,w*.037),`color:${gold};letter-spacing:1.5px;`);
    line('index','1/9',w-26,h*.038,46,32,13,`color:${gold};`);
    line('orbitBackFace','‹ Back',46,Math.max(25,h*.038),80,32,16,`z-index:13;background:#361932;border:1px solid #c38c60;border-radius:9px;color:${gold};`);
    if(line('orbitBack','',46,Math.max(25,h*.038),80,44,1,'z-index:14;',true))pendingMode='';
    line('circle','',mx,cy,side,side,1,`background:url('${ring}') center/100% 100%;`);
    for(let i=0;i<9;i++){
      const t=i*Math.PI*2/9,x=mx+radius*Math.sin(t),y=cy-radius*Math.cos(t),sz=Math.max(40,.145*dim);
      if(line('seal'+i,'',x,y,sz,sz,1,'border-radius:50%;'+(i?'':'box-shadow:0 0 16px #ffc25b80;')+hot,true)){
        preview=-1;locked=i?time.now+1.25:0;
      }
    }
    const focus=preview<0?11:preview, fh=dim*.36;
    line('focus','',mx,cy,fh*320/220,fh,1,image(focus)+'animation:floatCourt 3s ease-in-out infinite alternate;@keyframes floatCourt{from{transform:translateY(-3px)}to{transform:translateY(3px)}}');
    if(locked>time.now)line('locked','Class locked',mx,cy,dim*.5,39,15,panel+type);
    const row=(n)=>base+unit*n;
    line('className','Vampire Court',rx,row(39),panelW,unit*75,Math.min(panelW*.086,unit*55),type);
    line('bonus','',rx,row(148),panelW*.96,unit*119,1,'background:#371328;border:1px solid #ac5262;border-radius:9px;');
    line('life','♦   PASSIVE   /   LIFESTEAL',rx,row(126),panelW,unit*48,Math.min(17,panelW*.039,unit*25),'color:#ff91aa;letter-spacing:1px;');
    line('heal','Heal for 15% of damage dealt.',rx,row(171),panelW,unit*50,Math.min(panelW*.052,unit*32),type);
    for(let i=0;i<6;i++){
      const x=rx+panelW*.323*(i%3-1),y=row(278+129*Math.floor(i/3)),uh=Math.min(unit*104,panelW*.207);
      if(line('summon'+i,'',x,y,uh*320/220,uh,1,image(i)+(preview===i?'border-bottom:2px solid #ffba73;':'')+hot,true)){preview=preview===i?-1:i;locked=0}
      line('caption'+i,['Thrall','Stalker','Duelist','Acolyte','Baron','Patriarch'][i],x,y+unit*71,panelW*.32,unit*40,Math.min(19,unit*26,panelW*.047),type+(preview===i?'color:#ffc06e;':''));
    }
    if(line('orbitConfirm','Choose Vampire Court   ›',rx,row(549),panelW*.96,Math.max(44,unit*89),Math.min(panelW*.062,unit*38),type+'z-index:12;background:linear-gradient(#b82a42,#650f21);border:2px solid #edb269;border-radius:9px;box-shadow:inset 0 0 0 3px #581827,0 4px 8px #08030a;text-shadow:0 2px 3px #310710;'+hot,true)){
      op={action:pendingMode};pendingMode='';
    }
  }else if(!ui.started){

    const full=canvas.width, high=canvas.height, wide=full>high*1.36;
    const mid=wide?w*.255:cx,span=wide?w*.48:w,sz=Math.min(span*.119,h*.114,105),ty=h*(wide?.34:.167);
    const ph=Math.min(high*(wide?.96:.58),full*(wide?.56:.94)),pw=ph*1024/533,px=wide?full*.736:full*.5,py=high*(wide?.51:.516);
    line('cave','',cx,h/2,full*2,high*2,1,`background:linear-gradient(#130f15fa,#281815be,#100c14fa),url('cdn/value.b75ca0954bb5f47e2b47b6b6edbee1893ed93b7e863d9add59f47789ffa6fdef.webp') center/cover;`);
    line('miner','',px-.09*pw-area[0],py-area[1],pw,ph,1,`background:url('cdn/value.f01f51fe48dda90a5561ad1df98ada37197ee5a1aa5ee0fd5b197f2f4904948b.webp') center/100% 100%;`);
    line('spark','',px+.057*pw-area[0],py-.364*ph-area[1],ph*.45,ph*.45,1,`background:radial-gradient(#ffe79388,transparent 68%);animation:glimmer 2s ease-in-out infinite alternate;@keyframes glimmer{from{opacity:.25}to{opacity:.94}}`);
    const stamp=`color:#efd19a;letter-spacing:2px;text-shadow:0 2px 5px black;`;
    line('name','GLOOMSPIRE',mid,ty,span,sz*1.25,sz,`${type}color:#ffedc8;text-shadow:0 2px 0 #956743,0 4px 0 #462119,0 6px 11px black;`);
    line('genre','TOWER  ◆  DEFENSE',mid,ty+sz*.75,span,24,Math.max(10,sz*.21),type+stamp);
    let width=Math.min(238,(span-42)/2),y=wide?h*.72:h*.868;
    const chosen = modes(controls, mid, y, width);
    if (chosen) { pendingMode = chosen; preview = -1; locked = 0; }
    for(let i=0;i<2;i++){
      let id=i?'reflex':'solo';
      if(line('home'+id,i?'Reflex   ›':'Solo   ›',mid+(i-.5)*(width+12),y,width,Math.min(65,Math.max(45,h*.083)),Math.min(20,width*.106),`background:linear-gradient(${i?'#32374b,#131421 72%,#1c1b2a':'#bd253b,#791022 78%,#981e2d'});border:2px solid ${i?'#75665d':'#c68351'};border-radius:10px;box-shadow:inset 0 0 0 2px #1409159c,inset 0 0 0 3px #ffd79252,0 4px 0 #090610,0 7px 15px #0009;text-shadow:0 2px 3px #160915;font-weight:800;&:active{transform:translateY(2px);filter:brightness(1.25)}`,true)){pendingMode=id;preview=-1;locked=0;}
    }
    line('explain','Solo sends curses to a rival.\nReflex sends them back at you.',mid,wide?h*.89:h*.954,span-30,42,Math.min(15,Math.max(11,span*.025)),`text-align:center;text-shadow:0 2px 4px black;`);
  } else if (s.phase === 'lost') {

    const lost = s.phase === "lost";
    label(
      "kicker",
      lost
        ? "WAVE  " + s.wave + "    /    " + s.kills + "  SLAIN"
        : "◆    V A M P I R E    C O U R T    ◆",
      titleY - ts * 0.75,
      compact ? 11 : 14,
      `color:${gold};text-shadow:0 2px 4px #000;`,
    );
    label(
      "title",
      lost ? "HEART FALLEN" : "GLOOMSPIRE",
      titleY,
      ts,
      `${type}letter-spacing:1px;text-shadow:0 3px 1px #52182d,0 5px 14px #000;`,
    );
    label(
      "sub",
      lost ? "The sanctuary is silent." : "TOWER  ◆  DEFENSE",
      titleY + ts * 0.74,
      12,
      `${type}letter-spacing:3px;color:${gold};text-shadow:0 2px 4px #000;`,
    );
    const y = h - (low ? 44 : 88);
    if (btn("solo", "Solo   ›", cx - bw / 2 - 6, y, bw, true)) op = { action: "solo" };
    if (btn("reflex", "Reflex   ›", cx + bw / 2 + 6, y, bw)) op = { action: "reflex" };
    if (!low)
      label(
        "mode",
        "Solo sends curses to a rival. Reflex sends them back at you.",
        h - 35,
        compact ? 11 : 14,
        "text-shadow:0 2px 5px #000;",
      );
  } else {
    const build = s.phase === "build",
      tile = ui.tile,
      drawer = ui.drawer;
    const wave = waves[Math.min(s.wave, 21) - 1],
      short = compact ? 12 : 15;
    const max = Math.min(w - 12, 846);
    line(
      "bar",
      `♥ ${s.heart}  ·  ${s.essence} E  ·  ${Math.floor(s.gold)} G  ·  +${s.income}/wave  ·  ${s.used}/${s.cap}`,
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
        ? s.mode === "reflex"
          ? "Curses enter your lane"
          : "Send 40 G to block a rival curse"
        : tile < 0
          ? s.used
            ? "Tap a tile to summon or evolve"
            : "Tap a front tile, then summon a Duelist"
          : i < 0
            ? "Summon  ·  Row " + (1 + Math.floor(tile / 6))
            : (s.up[i] ? evolved : names)[s.tier[i]];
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
          : s.mode === "reflex"
            ? "Reflex   ·   Survive your own curses"
            : "Guard the Elder Heart";
      line("engaged", duel?.center ? "Center Sanctum" : note, cx, h - 32, Math.min(w - 10, 400), 40, 14, panel);
    }
    if (ui.guide) {
      const gh = Math.min(324, h - 10),
        gw = Math.min(450, w - 12);
      op = null;
      line(
        "manual",
        `VAMPIRE COURT\n\nStop the crusade before it reaches the Heart. Place melee at the banners and casters behind. Tap a unit to evolve or sell it. Ready starts the wave.\n\nEssence (E) buys troops and miners. Gold (G) buys supply and curses. Curses raise your income. In Reflex, you fight them too.\n\nHold through wave 20 to reach Overdrive.`,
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
  for (const b of items.values())
    if (!b.active && b.visible) {
      b.node.style = "display:none";
      b.visible = false;
    }
  return op;
}
