import { hires, speeds, prices, gains, costs, expansion, refund } from "./court.js";
function order(action, label, hint, enabled = true, arg = 0) {
  return { action, label, hint, enabled, arg };
}
export function options(s, tile, drawer) {
  if (drawer)
    return ["Rats", "Wail", "Scout", "Totem", "Brute", "Knight"].map((name, i) =>
      order("curse", name, prices[i] + " G  +" + gains[i], s.gold >= prices[i], i),
    );
  if (tile >= 0) {
    const i = s.grid[tile] - 1;
    if (i >= 0) {
      const n = costs[s.tier[i]];
      return [
        order(
          "evolve",
          s.up[i] ? "Evolved" : "Evolve",
          s.up[i] ? "Max" : n + " E",
          !s.up[i] && s.essence >= n,
          tile,
        ),
        order("sell", "Sell", "+" + refund(s, i) + " E", true, tile),
        order("close", "Back", "Court"),
      ];
    }
    return ["Thrall", "Stalker", "Duelist", "Acolyte", "Baron", "Nosferatu"].map((name, t) =>
      order("summon", name, costs[t] + " E", s.essence >= costs[t], t),
    );
  }
  const hire = hires[s.miners - 1],
    speed = speeds[s.speed - 1];
  return [
    order("hire", "Miner +", hire ? hire + " E" : "Max", s.essence >= hire),
    order("speed", "Speed", speed ? speed + " E" : "Max", s.essence >= speed),
    order(
      "expand",
      "Supply",
      s.cap === 100 ? "Max" : expansion(s) + " G",
      s.cap < 100 && s.gold >= expansion(s),
    ),
    order("drawer", "Curses", "Send"),
    order("ready", "Ready", "Fight"),
  ];
}
