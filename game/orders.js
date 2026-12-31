import { hires, speeds, prices, gains, expansion, refund, summonBlock, supply, supplyStep, maxSupply } from "./court.js";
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
      const reason = summonBlock(s, t, tile);
      return { ...order("summon", name, s.costs[t] + " E · " + supply[t] + " S", !reason, t), reason };
    });
  }
  const hire = hires[s.miners - 1],
    speed = speeds[s.speed - 1];
  const rows = [
    order("hire", "Miner +", hire ? hire + " E" : "Max", s.essence >= hire),
    order("speed", "Speed", speed ? speed + " E" : "Max", s.essence >= speed),
    order(
      "expand",
      s.cap >= maxSupply ? "Supply" : "Supply +" + supplyStep(s),
      s.cap >= maxSupply ? "Max" : expansion(s) + " G",
      s.cap < maxSupply && s.gold >= expansion(s),
    ),
    order("drawer", "Curses", "Send"),
  ];
  if (s.wave <= 20) rows.push(order("ready", "Ready", "Fight"));
  return rows;
}
