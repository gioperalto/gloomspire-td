import { fit, box, clearWidth } from "lib/boxes/fit";
import { options } from "./orders.js";
import { names, evolved, waves, rates, curses } from "./court.js";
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
  if (!ui.started || s.phase === "lost") {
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
    if (build) {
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
      const rows = options(s, tile, drawer),
        two = compact && rows.length === 6;
      const unit = Math.min(142, (w - 10) / (two ? 3 : rows.length)),
        bottom = h - (low ? 28 : 34),
        level = bottom - (two ? 55 : 0);
      const help = ui.notice || title;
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
      } else {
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
      line("engaged", note, cx, h - 32, Math.min(w - 10, 400), 40, 14, panel);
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
