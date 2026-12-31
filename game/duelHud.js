import { slots } from "./duelist.js";
import { options } from "./orders.js";

const tags = ["A1", "B1", "A2", "B2"];
const plate = "background:#101321ef;border-radius:6px;";

export function modes({ btn, h }, mid, y, width) {
  const top = y - Math.min(72, Math.max(55, h * 0.095));
  if (btn("duelOne", "1v1", mid - (width + 12) / 2, top, width)) return "1v1";
  if (btn("duelPair", "2v2", mid + (width + 12) / 2, top, width)) return "2v2";
  return "";
}

export function dock(s, tile, drawer) {
  const rows = options(s, tile, drawer);
  if (tile < 0 && !drawer) rows[4] = { action: "heart", label: "Heart", hint: "Ward " + s.ward };
  return rows;
}

export function status(d, { line, btn, w, h }) {
  const own = d.watch === d.mine;
  const text = (own ? "You " : "View ") + tags[d.watch] + "  ·  " + tags[d.watch ^ 1] + " ♥ " + d.a.hearts[(d.watch & 1) ^ 1];
  line("duelScore", text, w / 2, 93, Math.min(320, w - 146), 40, w < 380 ? 11 : 13, plate);
  if (btn("scout", own ? "Scout" : "Next", 36, 93, 66)) return { action: "next" };
  if (btn("exitDuel", "Leave", w - 36, 93, 66)) return { action: "confirm" };
  if (!own && btn("ownLane", "My lane  ·  " + tags[d.mine], w / 2, h - 32, 150, true))
    return { action: "homeLane" };
  return null;
}

export function panel(d, { line, btn, w, h }) {
  const { a, mine, size, screen, lane } = d;
  const cx = w / 2, cy = h / 2, width = Math.min(w - 10, 420), unit = Math.min(1, h / 336);
  const mode = size === 2 ? "1v1" : "2v2";
  if (screen === "connecting") {
    const card = Math.min(width, 356);
    line("duelPanel", "", cx, cy, card, 240 * unit, 1, plate + "border:1px solid #986c45;box-shadow:0 8px 36px #08030ace;");
    line("duelTitle", mode + (d.courtName ? "   ◆   " + d.courtName : ""), cx, cy - 77 * unit, card, 30, 12, "color:#f0ca83;letter-spacing:1.5px;");
    line("duelInfo", "Connecting to arena…", cx, cy - 19 * unit, card, 42, Math.min(24,card/13), "font-family:Georgia,serif;");
    return btn("duel_leave", "Cancel", cx, cy + 62 * unit, card - 48) ? { action: "leave" } : null;
  }
  const voted = !!(a.ready & (1 << mine));
  const full = slots.slice(0, size).every(k => !!a[k]);
  let title = mode + "  ·  " + (d.courtName || "Vampire Court"), info = "", buttons = [["Cancel", "leave"]];
  if (screen === "wait") {
    info = a.size && a.size !== size ? "Another mode is using this room."
      : full ? "Court full. Waiting for a seat…" : "Joining the court…";
  } else if (screen === "sync") {
    title = mode + "  ·  Wave " + a.wave;
    info = "Catching up to the battle…";
    buttons = [["Leave", "confirm"]];
  } else if (screen === "pause") {
    title = "Match paused";
    const i = tags.findIndex((_, n) => a.missing & (1 << n));
    info = "Reconnecting " + tags[i] + "  ·  " + Math.max(0, 15 - Math.floor((a.beat - a.away[i]) / 2)) + "s until forfeit";
    buttons = [["Leave", "confirm"]];
  } else if (screen === "confirm") {
    title = "Forfeit this match?";
    info = "Leaving gives the other team the win.";
    buttons = [["Stay", "resume"], ["Forfeit", "leave"]];
  } else if (screen === "heart") {
    title = "Team " + tags[mine][0] + "  ·  ♥ " + lane.heart + " / 1000";
    info = "Ward " + lane.ward + "/3  ·  −10% leak damage per level\n" + Math.floor(lane.gold) + " Gold  ·  Build " + Math.ceil(lane.left / 20) + "s";
    buttons = [["Back", "resume"], ["Heal 125\n60 G", "heal", lane.gold >= 60 && lane.heart < 1000],
      ["Ward +\n120 G", "ward", lane.gold >= 120 && lane.ward < 3]];
  } else {
    const end = screen === "result";
    title = mode + "  ·  " + (end ? d.outcome : "Lobby") + "  ·  You " + tags[mine];
    const rows = [];
    for (let i = 0; i < size; i++) {
      const p = a[slots[i]];
      const name = i === mine ? "You" : p ? String(p.name || "Player").slice(0, 14) : "Open";
      rows.push(tags[i] + "   " + name + (a.ready & (1 << i) ? "   ✓" : ""));
    }
    info = rows.join("\n") + "\n\n" + (end ? (a.forfeit ? "Forfeit" : "Wave " + a.wave) + "   A ♥ " + a.hearts[0] + "   B ♥ " + a.hearts[1]
      : full ? "All ready starts a 20s build." : "Waiting for players in this room");
    if (end && d.account) info += "\n" + d.account;
    if (end) buttons = [["Leave", "leave"]];
    if (full || end) buttons.push([voted ? "Unready" : end ? "Rematch" : "Ready", "ready"]);
  }
  line("duelPanel", "", cx, cy, width, 330 * unit, 1, plate);
  line("duelTitle", title, cx, cy - 129 * unit, width, 38, Math.min(20, width / 17), "color:#f0ca83");
  line("duelInfo", info, cx, cy - 15 * unit, width - 12, 172 * unit, Math.min(16, 16 * unit, width / 22), "text-align:center");
  const pitch = (width - 8) / buttons.length;
  for (let i = 0; i < buttons.length; i++) {
    const [text, action, enabled] = buttons[i];
    if (btn("duel_" + action, text, cx + (i - (buttons.length - 1) / 2) * pitch, cy + 119 * unit, pitch - 6, action === "ready", enabled) && enabled !== false)
      return { action };
  }
  return null;
}

export function hint(d, drawer, title) {
  if (d.pending) return "Sending order…";
  if (drawer) return "Send curses to " + tags[d.mine ^ 1];
  if (d.failed) return "Order declined · check cost, supply and space";
  return title;
}