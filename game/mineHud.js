import { contactProtected } from "./mineRules.js";

const gold = "#ffda77", mint = "#97fbd5", coral = "#ff9481", cream = "#fff0ce";
const night = "background:radial-gradient(ellipse at 50% 32%,#453146,transparent 66%)," +
  "repeating-linear-gradient(152deg,#171324 0 18px,#151222 18px 42px,#120f1c 42px 46px),#110d19;";
const panel = "background:linear-gradient(#30273d,#1c192b);border:1px solid #65516a;border-radius:9px;box-shadow:0 3px 0 #0e0b17;";
const type = "font-weight:800;text-align:center;line-height:1.12;";
const marquee = type + "color:" + gold + ";font-family:Georgia,serif;text-shadow:0 2px #8b3f21,0 0 14px #ffb83855;";
const glow = (color) => `filter:drop-shadow(0 1px 1px #080712) drop-shadow(0 0 4px ${color}77);`;

// Compile the pixel stamps once. Each horizontal ink run is a background layer;
// small tiles need one box. Split larger figures to keep every row visible.
const inks = {
  k: "#15101e", g: "#ffc043", w: "#fffbcd", o: "#b55a23", b: "#71404a",
  t: "#80e8eb", c: "#4387b7", s: "#d1def1", r: "#ff684c", v: "#a98cd6",
  l: "#bcff65", f: "#53b16d", a: "#8c6141", m: "#f3a456", p: "#ff91bb",
};
function stamp(rows, palette = inks, split = false) {
  const layers = [], width = rows[0].length;
  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < width;) {
      const key = rows[y][x], ink = palette[key];
      let end = x + 1;
      while (end < width && rows[y][end] === key) end++;
      const span = end - x;
      if (ink) {
        const left = 100 * x / Math.max(1, width - span), top = 100 * y / (rows.length - 1);
        layers.push(`linear-gradient(${ink},${ink}) ${left.toFixed(2)}% ${top.toFixed(2)}%/${(100 * span / width).toFixed(2)}% ${(100 / rows.length).toFixed(2)}% no-repeat`);
      }
      x = end;
    }
  }
  if (!split) return layers.join(",");
  const parts = [];
  for (let i = 0; i < layers.length; i += 12) parts.push("background:" + layers.slice(i, i + 12).join(",") + ";");
  return parts;
}
function figure(line, id, parts, x, y, d, css = "") {
  for (let i = 0; i < parts.length; i++) {
    line(i ? id + i : id, "", x, y, d, d, 1, css + parts[i]);
  }
}
const goblin = [
  "....kkkk....", "...kgwwgk...", "...koggok...", "klkllllllklk",
  "kflkkllkklfk", ".kflwklkwfk.", "..kfflllfkg.", ".kgkwwwwkgok",
  ".kokrrrkgmmk", "..kfbbbkomok", "..kkk.kkkok.", "............",
];
const hero = stamp(goblin, inks, true);
const stranger = stamp(goblin, { ...inks, l: inks.p, f: inks.v, r: inks.c }, true);
const warden = stamp([
  ".v....v.", ".kvvvvk.", ".kkkkkk.", ".krkkrk.", "..kvvk..", ".vvkkvv.", "vkvvvvkv", "..v..v..",
], inks, true);
const nugget = stamp(["........", ".....w..", "..wg..g.", ".wggo...", ".goo.wg.", "....ggo.", "..g.....", "........"]);
const jewel = stamp(["........", "...ww...", "..wttt..", ".wtttcc.", "..ttcc..", "...tc...", "...c....", "........"]);
const cart = stamp(["........", "...wg.g.", "..wgggo.", "ssssssss", ".cccccc.", ".cttttc.", "..k..k..", "..s..s.."]);
const stairs = stamp(["........", ".....ttt", ".....c..", "...ttc..", "...c....", ".ttc....", ".c......", "........"]);
const chest = stamp(["........", "..gggg..", ".goooog.", ".ggwwgg.", ".obggbo.", ".obbbbo.", ".gggggg.", "........"]);
const torch = stamp(["....r...", "..r.gr..", "..gggg..", "..gwwr..", "...oo...", "...aa...", "...aa...", "........"]);
const stone = "linear-gradient(135deg,#685874 0 16%,#4d445e 17% 54%,#443751 55% 81%,#332c43 82%)";
const floorInk = "radial-gradient(ellipse at 35% 32%,#49384a,#30263a 78%)";
const bed = "linear-gradient(145deg,#352c45 20%,#201a30 21% 72%,#121222 73%)";
const gas = "radial-gradient(circle at 32% 42%,#caff88 7%,transparent 10%),radial-gradient(circle at 60% 62%,#80e55c 9%,transparent 13%),radial-gradient(#518e50,#22332d)";
function tile(bg, symbol = "", color = cream, rock = false) {
  const edge = rock ? "inset 0 2px #ffffff24,inset 0 -3px #170f2399,inset 0 0 0 1px #20182a" : "inset 0 0 0 1px #180f2226";
  return { symbol, css: `z-index:2;background:${bg};color:${color};box-shadow:${edge};border-radius:${rock ? 4 : 2}px;font-weight:900;text-shadow:0 1px #100b16;` };
}
const box = tile(chest + "," + floorInk);
const tiles = [
  tile(floorInk), tile(stone, "", cream, true), tile(nugget + "," + stone, "", gold, true),
  tile(jewel + "," + stone, "", mint, true), tile(cart + ",radial-gradient(#33756d,#214448)"),
  tile(stairs + ",linear-gradient(135deg,#171525,#30425a)"), tile(gas),
  tile("linear-gradient(116deg,transparent 43%,#ff8459 44% 48%,transparent 49%),#7e383f", "!"),
  box, box, tile("radial-gradient(#4d3959 38%,#b998fc 40% 49%,#30243c 51%)", "II"),
  tile(chest + ",radial-gradient(#ffb642,#67254f)"), tile(bed, "", cream, true),
  tile("linear-gradient(35deg,#504055 24%,#75677d 25% 48%,#4a3b51 49%)", "×", cream, true),
  tile(gas, "!", "#ffcfaa"), tile(nugget + "," + bed, "II", gold, true), tile(torch + "," + floorInk),
];
const shaft = "z-index:1;border-radius:8px;border:3px solid #825036;" +
  "background:repeating-linear-gradient(135deg,#171326 0 10px,#191528 10px 23px);" +
  "box-shadow:0 -2px #ffd87d,0 4px #471f26,0 8px 22px #070512, inset 0 0 48px #060410;";

function layout(w, h) {
  const wide = w >= 480 && (w > h * 1.16 || h < 500);
  const pitch = Math.max(48, Math.min(76, Math.floor(wide ? Math.min(w * .083, h * .155) : Math.min((w - 24) / 6, h * .083))));
  const side = Math.max(3 * pitch, wide ? Math.min(272, w * .245) : 0);
  const span = Math.min(w - 16, 540);
  const cell = Math.min(57, (wide ? w - 2 * side - 38 : w - 30) / 15, (h - (wide ? 78 : 194 + 3 * pitch)) / 13);
  // Below ten pixels per tile, move the gauges beside the shaft. Reserve
  // three full touch rows and a single line for the hint below both.
  if (!wide && cell < 10) {
    const top = h - 3 * pitch - 26;
    const tileSize = Math.min((w - 170) / 15, (top - 20) / 13);
    const rail = Math.min(220, w - 15 * tileSize - 28);
    const left = w / 2 - span / 4;
    return { wide, pitch, span, cell: tileSize, rail, x: (w - rail - 4) / 2, y: top / 2,
      left, right: w - left, dockY: h - 1.5 * pitch - 4 };
  }
  const y = wide ? (h - 52) / 2 : (h + 58 - 3 * pitch) / 2;
  const left = wide ? Math.max(side / 2 + 7, w / 2 - cell * 7.5 - side / 2 - 21) : w / 2 - span / 4;
  const dockY = h - 1.5 * pitch - (wide ? Math.max(10, (h - 3 * pitch - 176) / 2) : 12);
  return { wide, pitch, span, cell, x: w / 2, y, left, right: w - left, dockY };
}

// On tall phones the space above and below the shaft fits a timber lintel
// and a visual route. Never shrink the playfield to make room for them.
const timber = "background:linear-gradient(#925636,#542d30 48%,#40232c 51%,#6f3d32);" +
  "border:2px solid #331d26;border-radius:4px;box-shadow:0 -2px #bc8754,0 4px #140e1a;";
const lamp = "background:" + stamp([
  "...kk...", "..k..k..", ".aaaaaa.", "..oggo..", "..gwwg..", "..oggo..", ".aaaaaa.", "...bb...",
]) + ";" + glow(gold) + "box-shadow:0 0 24px #ffa72438;";
const route = [["Ore", "Mine ore", 2], ["Cart", "Bank at cart", 4], ["Stairs", "Use stairs", 5]];
function trim(line, l, cx) {
  const edge = l.cell * 6.5 + 6, top = l.y - edge, bottom = l.y + edge;
  const space = l.dockY - l.pitch * 1.5 - 43 - bottom;
  if (l.wide || top < 166 || space < 54) return;
  const beam = top - 35, slot = l.span / 3;
  line("mineBeam", "G L O O M S P I R E", cx, beam, l.cell * 15, 24, 13, timber + marquee);
  for (let i = 0; i < 2; i++) {
    line("mineLamp" + i, "", cx + (i ? 1 : -1) * l.cell * 6, beam + 5, 35, 35, 1, lamp);
  }
  for (let i = 0; i < route.length; i++) {
    const [id, caption, code] = route[i], x = cx + (i - 1) * slot, y = bottom + space / 2;
    line("mineRoute" + id, "", x, y - 9, 26, 26, 1, tiles[code].css);
    line("mineGoal" + id, caption, x, y + 15, slot, 18, 13, type + "color:" + cream + ";");
  }
}

function gauges(ui, line, l, p) {
  const { width: w } = ui, { wide, pitch, span, left, right, dockY, rail } = l;
  const time = Math.floor(p.seconds / 60) + ":" + (p.seconds % 60 < 10 ? "0" : "") + p.seconds % 60;
  const depth = `DEPTH ${p.depth}    ◆    ${time}`, clock = type + "color:" + (p.seconds <= 30 ? coral : cream) + ";";
  const stats = [
    ["♥ " + p.hp + "/3", coral], ["STA " + p.stamina, mint, p.stamina], ["FUEL " + p.fuel, p.fuel < 20 ? coral : gold, p.fuel],
    ["BAG " + p.bag + "/" + p.cap, p.bag >= p.cap ? coral : cream], ["BANK " + p.bank, gold], ["~" + ui.earned + " XP", mint],
  ];
  function stat(i, x, y, width, step, font) {
    const [label, color, bar] = stats[i];
    const fill = bar == null ? "" : `background:linear-gradient(90deg,${color}36 ${bar}%,transparent ${bar}%),#211c2d;`;
    line("mineStat" + i, label, x, y, width - 4, step - 4, font, panel + type + `color:${color};` + fill);
  }
  if (rail) {
    // Center a 40px heading, three paired gauges and a 50px menu row.
    const cx = w - rail / 2 - 4, step = Math.min(32, (2 * l.y - 90) / 3);
    const start = l.y - (90 + 3 * step) / 2, font = Math.min(13, Math.round(rail / 13));
    line("mineTitle", "GOBLIN MODE", cx, start + 11, rail, 20, 15, marquee);
    line("mineDepth", depth, cx, start + 30, rail, 16, 12, clock);
    for (let i = 0; i < stats.length; i++) {
      const x = cx + (i < 3 ? -1 : 1) * rail / 4;
      stat(i, x, start + 40 + (i % 3 + .5) * step, rail / 2, step, font);
    }
    menuKeys(line, cx, start + 66 + 3 * step, rail);
    return;
  }
  const end = wide ? left : w / 2 - 55, size = wide ? pitch * 3 : span - 110;
  line("mineTitle", "GOBLIN MODE", end, 18, size, 24, Math.min(21, size / 8.5), marquee);
  line("mineDepth", depth, end, 42, size, 19, 12, clock);
  const step = wide ? Math.min(38, (dockY - pitch * 1.5 - 60) / 3) : 28;
  for (let i = 0; i < stats.length; i++) {
    const x = wide ? (i < 3 ? left : right) : w / 2 + (i % 3 - 1) * span / 3;
    const y = wide ? 56 + (i % 3 + .5) * step : 71 + Math.floor(i / 3) * step;
    stat(i, x, y, wide ? 3 * pitch : span / 3, step, wide ? 14 : Math.min(13, span / 26));
  }
  menuKeys(line, wide ? right : w / 2 + span / 2 - 53, 28, wide ? 3 * pitch : 106);
}

const dx = [0, 0, 1, 0, -1], dy = [0, -1, 0, 1, 0];
function board(ui, line, l, p, peer) {
  const { floor, visible, now, reduceMotion } = ui;
  const { cell: d, x: cx, y: cy } = l;
  const x = i => cx + (i % 15 - 7) * d, y = i => cy + (Math.floor(i / 15) - 6) * d;
  line("mineShaft", "", cx, cy, 15 * d + 12, 13 * d + 12, 1, shaft);
  for (let i = 0; i < 195; i++) {
    if (!visible[i]) continue;
    const art = tiles[floor.tiles[i]];
    line("mineCell" + i, art.symbol, x(i), y(i), d, d, d * .58, art.css);
    if (floor.loose[i]) line("mineLoot" + i, "", x(i), y(i), d, d, 1, `z-index:3;background:${nugget};` + glow(gold));
  }
  if (floor.warden >= 0 && visible[floor.warden]) {
    figure(line, "mineWarden", warden, x(floor.warden), y(floor.warden), d, "z-index:4;");
  }
  const bob = reduceMotion ? 0 : Math.sin(now * 4) * d * .035;
  function miner(m, self) {
    const px = x(m.pos), py = y(m.pos), dir = m.dir;
    const state = m.stun ? "opacity:.65;" : m.immune ? "border-radius:50%;box-shadow:0 0 0 1px #fff8b8;" : "";
    figure(line, self ? "mineSelf" : "minePeer", self ? hero : stranger, px, py + bob, d, (self ? "z-index:6;" : "z-index:5;") + state);
    if (m.bag) {
      const size = d * (.26 + .32 * m.bag / m.cap);
      line(self ? "mineSack" : "minePeerSack", "", px + (dir === 4 ? .37 : -.37) * d,
        py + bob + .18 * d, size, size, 1, "z-index:7;border-radius:42% 42% 32% 32%;border:1px solid #301912;background:radial-gradient(circle at 36% 27%,#fdda72 10%,#bb7427 34%,#693416 75%);box-shadow:0 -2px #e7b653;");
    }
    line(self ? "mineFacing" : "minePeerFacing", ["", "▲", "▶", "▼", "◀"][dir], px + dx[dir] * d * .52,
      py + dy[dir] * d * .52, d * .5, d * .5, d * .46, `z-index:7;color:${self ? gold : coral};text-shadow:0 1px 2px #090510;`);
  }
  if (peer) miner(peer, false);
  miner(p, true);
}

// Event 6 is silent. Show protection (8) only while contact is still protected.
const news = ["", "Gold in the bag", "Diamond found!", "Banked at the cart", "Ouch! Watch your step",
  "Bonk!", "", "Light fingers!", "", "Bag full · Return to the cart", "Vault open!",
  "Rumble! Clear the cracks", "Shoved!", "Bank your haul first", "Blast!"];
function distance(a, b) {
  return Math.abs(a % 15 - b % 15) + Math.abs(Math.floor(a / 15) - Math.floor(b / 15));
}
function near(ui, p, code) {
  for (const i of [p.pos, p.pos - 15, p.pos + 1, p.pos + 15, p.pos - 1]) {
    if (ui.visible[i] && distance(i, p.pos) <= 1 && ui.floor.tiles[i] === code) return true;
  }
  return false;
}
function tip(ui, p, peer, cartHere, stairsHere) {
  if (p.stun) return "Stunned!";
  if (near(ui, p, 7) || near(ui, p, 14)) return "Danger! Dodge cracks and gas";
  const encounter = p.event === 5 || p.event === 7 || p.event === 12;
  if ((!encounter || peer) && ui.g.tick - p.eventTick < 16 && news[p.event]) return news[p.event];
  if (peer && distance(p.pos, peer.pos) === 1) {
    if (peer.phase || contactProtected(p, peer)) return "Protected · No tricks here";
    return p.pos === peer.pos - dx[peer.dir] - 15 * dy[peer.dir] ? "Behind! Tap Steal" : "Bonk or shove · Steal from behind";
  }
  if (cartHere && p.bag) return "Cart in reach · Deposit your bag";
  if (stairsHere) return "Stairs · Bank first, then descend";
  if (p.bag >= p.cap) return "Bag full · Return to the cart";
  if (p.fuel <= 20) return "Low fuel · Find a torch";
  return "Hold arrows · Walk into ore to mine";
}

// Only local touch preferences live here. The room owns every gameplay value.
let run, sprint = false, overlay = "";
const bronze = "background:linear-gradient(#ffdb79,#e7903e);border-color:#fff0a3;color:#401c1d;";
const jade = "background:linear-gradient(#277766,#17453e);border-color:#68dcac;color:#fffad9;";
const wine = "background:linear-gradient(#973d55,#61243c);border-color:#fc9272;";
const muted = "color:#ae9ab3;background:#241e31;";
function key(line, id, label, x, y, w, h, size, style = "", hold = false) {
  return line("mine" + id, label, x, y, w, h, size,
    panel + type + "padding:0;z-index:8;color:#fff0ce;" + style, true, hold);
}
const arrows = ["", "Up", "Right", "Down", "Left"];
function controls(line, l, p, cartHere, stairsHere) {
  const { pitch: d, left, right, dockY: y } = l;
  const size = Math.min(15, d * .236);
  let move = 0, action = 0;
  for (let dir = 1; dir <= 4; dir++) {
    if (key(line, arrows[dir], ["", "▲", "▶", "▼", "◀"][dir], left + d * dx[dir], y + d * dy[dir], d - 4, d - 4, d * .42, "color:" + mint + ";", true)) move = dir;
  }
  if (key(line, "Sprint", sprint ? "RUN\nON" : "Sprint", left, y, d - 4, d - 4, size, sprint ? jade : "")) sprint = !sprint;
  function pad(id, label, col, row, code, style, enabled = true) {
    const x = right + col * d * .75, top = y + row * d, w = 1.5 * d - 5;
    if (enabled) {
      if (key(line, id, label, x, top, w, d - 4, size, style)) action = code;
    } else {
      line("mineLocked" + id, label, x, top, w, d - 4, size, panel + type + muted);
    }
  }
  pad("Use", cartHere ? "Deposit" : stairsHere ? "Descend" : "Use", -1, -1, 9, bronze);
  pad("Out", "Clock out", 1, -1, 10, jade, cartHere);
  pad("Bonk", "Bonk", -1, 0, 5, "");
  pad("Steal", "Steal", 1, 0, 6, "color:" + gold + ";");
  pad("Shove", "Shove", -1, 1, 7, "");
  pad("Blast", "Blast", 1, 1, 8, wine, !!(p.perks & 4));
  return action || (move && sprint ? move + 15 : move);
}

const perks = ["Greed", "Haste", "Dynamite", "Magnet", "Deep Pockets", "Lucky Strike", "Rat King", "Blood Money"];
const endings = ["", "", "", "Clocked out", "Buried deep", "Time’s up", "Left the mine"];
const guide = [
  [2, "Hold arrows into ore to mine."],
  [4, "Use by cart: bank gold safely."],
  [5, "Bank first. Use stairs to descend."],
  [16, "Torches refill fuel. Dodge gas!"],
  [7, "Flee cracks. Sprint uses stamina."],
  [0, "Bonk or shove up close."],
  [8, "Steal unseen from behind."],
];
function menuKeys(line, x, y, w) {
  if (key(line, "Help", "Help", x - w / 4, y, w / 2 - 4, 44, 13)) overlay = "help";
  if (key(line, "Quit", "Quit", x + w / 4, y, w / 2 - 4, 44, 13, "color:" + coral + ";")) overlay = "quit";
}

// Panels replace the control layer, never draw a second set of live targets behind it.
function sheet(ui, line, p) {
  const cx = ui.width / 2, cy = ui.height / 2;
  const w = Math.min(ui.width - 20, 432), h = Math.min(ui.height - 16, 406), inner = w - 28;
  const scale = h / 300, font = Math.min(16, inner / 21);
  const at = y => cy + (y - 150) * scale;
  line("mineCard", "", cx, cy, w, h, 1, panel + "border:2px solid #b47a46;box-shadow:0 4px #613239,0 15px 42px #0c071c;");
  function label(id, text, y, size = font, style = type + "color:" + cream + ";") {
    line("mine" + id, text, cx, at(y), inner, size * 1.35, size, style);
  }
  function title(text) { label("Headline", text, 25, Math.min(27, inner / 11), marquee); }
  function bottom(id, label, side, style = "") {
    return key(line, id, label, cx + side * inner / 4, at(263), inner / 2 - 5, 46 * scale, font, style);
  }
  function icon(css) { line("mineEmblem", "", cx, at(85), 56 * scale, 56 * scale, 1, css); }
  if (p.phase >= 3) {
    title(endings[p.phase]);
    figure(line, "mineEmblem", hero, cx, at(85), 56 * scale);
    label("Reward", "+" + ui.earned + " XP", 135, 24, type + "color:" + mint + ";");
    label("Totals", `Depth ${p.depth}   ·   Bank ${p.bank}   ·   Gems ${p.diamonds}`, 165);
    if (p.phase === 3 && p.met && ui.peerName) {
      label("Reveal", "Met " + ui.peerName, 196, font, type + "color:" + gold + ";white-space:nowrap;overflow:hidden;text-overflow:ellipsis;");
    }
    if (p.met) label("Theft", `Stole ${p.stolen}   ·   Lost ${p.lost}`, 217, font - 1);
    const home = bottom("Home", "Home", -1);
    const again = bottom("Again", "Again", 1, bronze);
    return home ? 20 : again ? 21 : 0;
  }
  if (overlay === "help") {
    title("Miner’s handbook");
    for (let i = 0; i < guide.length; i++) {
      const [code, text] = guide[i], y = at(57 + i * 26);
      if (code) line("mineSample" + i, "", cx - inner / 2 + 13, y, 22 * scale, 22 * scale, 1, tiles[code].css);
      else figure(line, "mineGuideGoblin", hero, cx - inner / 2 + 13, y, 22 * scale);
      line("mineRule" + i, text, cx + 18, y, inner - 34, 24, Math.min(15, (inner - 34) / 18.5), "text-align:left;color:" + cream + ";");
    }
    if (bottom("Back", "Back", -1, jade)) overlay = "";
    if (bottom("Quit", "Quit", 1)) overlay = "quit";
  } else if (overlay === "quit") {
    title("Leave the mine?");
    icon(tiles[4].css);
    label("Kept", `Keep ${p.bank} banked gold`, 145, font + 2, type + "color:" + mint + ";");
    label("Risk", `Forfeit ${p.bag} in your bag`, 178);
    if (bottom("Stay", "Stay", -1, jade)) overlay = "";
    if (bottom("Confirm", "Quit run", 1, wine)) return 15;
  } else if (p.phase === 1) {
    title("Pick a perk");
    label("Free", "Free pick   ·   Keep your gold", 53);
    let pick = 0;
    for (let i = 0; i < 3; i++) {
      if (key(line, "Pick" + i, perks[p.offers[i]], cx, at(94 + 55 * i), inner, 47 * scale, font + 2, jade)) pick = 12 + i;
    }
    menuKeys(line, cx, at(263), inner);
    if (!overlay) return pick;
  } else {
    title("The vault");
    icon(tiles[11].css);
    label("Stash", `Depth ${p.depth}   ·   ${p.bank} banked`, 135);
    const cash = key(line, "Cash", "Clock out + bonus", cx, at(173), inner, 44 * scale, font, bronze);
    const deeper = key(line, "Deeper", "Go deeper", cx, at(220), inner, 44 * scale, font, jade);
    menuKeys(line, cx, at(270), inner);
    if (!overlay) return cash ? 10 : deeper ? 11 : 0;
  }
  return 0;
}

export function mineHud(ui, line, blockInput) {
  if (run !== ui.run) {
    run = ui.run;
    sprint = false;
    overlay = "";
  }
  const { width: w, height: h, g, seat } = ui, p = g.miners[seat];
  const l = layout(w, h);
  line("mineNight", "", w / 2, h / 2, w, h, 1, night);
  if (p.phase || overlay) {
    const wasOpen = overlay;
    const command = sheet(ui, line, p);
    if (!command && p.phase < 3 && (wasOpen || overlay)) blockInput?.();
    return command;
  }
  gauges(ui, line, l, p);
  trim(line, l, w / 2);

  const other = g.miners[1 - seat];
  const peer = other && other.depth === p.depth && other.phase < 3 && ui.visible[other.pos] ? other : null;
  board(ui, line, l, p, peer);
  const cartHere = near(ui, p, 4), stairsHere = near(ui, p, 5);
  const message = tip(ui, p, peer, cartHere, stairsHere);
  const hintWidth = l.wide ? l.cell * 15 : l.span;
  const hintY = l.wide ? h - 29 : l.dockY - l.pitch * 1.5 - (l.rail ? 11 : 24);
  const hintSize = Math.max(11, Math.min(15, hintWidth / (l.rail ? 23 : 21)));
  line("mineTip", message, w / 2, hintY, hintWidth, l.rail ? 20 : 38, hintSize, type + "color:" + gold + ";");
  const command = controls(line, l, p, cartHere, stairsHere);
  if (overlay) blockInput?.();
  return overlay ? 0 : command;
}