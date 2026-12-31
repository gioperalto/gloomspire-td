import { hires, speeds, prices, gains, expansion, refund } from "./court.js";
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
      const n = s.costs[s.tier[i]];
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
    if (s.wave > 20) return [order("close", "Back", "Court")];
    return s.names.map((name, t) => {
      const short = s.picks[t] === 0 ? ["Thrall", "Stalker", "Duelist", "Acolyte", "Baron", "Nosferatu"][t]
        : name.split(" ").filter(word => word.length > 3 && word.length <= 11).at(-1) || name.slice(0, 10);
      return order("summon", short, s.costs[t] + " E", s.essence >= s.costs[t], t);
    });
  }
  const hire = hires[s.miners - 1],
    speed = speeds[s.speed - 1];
  const rows = [
    order("hire", "Miner +", hire ? hire + " E" : "Max", s.essence >= hire),
    order("speed", "Speed", speed ? speed + " E" : "Max", s.essence >= speed),
    order(
      "expand",
      "Supply",
      s.cap === 100 ? "Max" : expansion(s) + " G",
      s.cap < 100 && s.gold >= expansion(s),
    ),
    order("drawer", "Curses", "Send"),
  ];
  if (s.wave <= 20) rows.push(order("ready", "Ready", "Fight"));
  return rows;
}