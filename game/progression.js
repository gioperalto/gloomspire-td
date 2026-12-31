// Spread into duelist.schema. All writes belong to the profile's own player.
export const profileSchema = {
  xp: "u32", xpFraction: "u32", prestige: "u8", chosenClass: "u8", custom: "u32",
  runId: "u32", runMode: "u8",
  mineNonce: "u32", minePaid: "u32", mineStart: "u32",
};

// Each bracket costs 1.5× the previous one, starting with one 20-wave clear.
const to10 = 100, to20 = to10 * 1.5, to30 = to20 * 1.5, to40 = to30 * 1.5;
const maxXP = to10 + to20 + to30 + to40;
const precision = 1000000;
const levels = [1, 1, 1, 10, 20, 30];
const ranks = [1, 3, 2]; // Lich, Deep, Custom in stable orbit order.

function uint(value) {
  return Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
}

// Keep the integer and sub-XP remainder in native unsigned fields.
function units(p) {
  if (!uint(p.xp)) return 0;
  const remainder = uint(p.xpFraction) && p.xpFraction < precision ? p.xpFraction : 0;
  return Math.min(maxXP * precision, p.xp * precision + remainder);
}

export function experience(p) {
  return units(p) / precision;
}

export function level(p) {
  // The first bracket spans nine level-ups. The others span ten each.
  let remaining = units(p);
  if (remaining < to10 * precision) return 1 + Math.floor(remaining * 9 / (to10 * precision));
  remaining -= to10 * precision;
  if (remaining < to20 * precision) return 10 + Math.floor(remaining * 10 / (to20 * precision));
  remaining -= to20 * precision;
  if (remaining < to30 * precision) return 20 + Math.floor(remaining * 10 / (to30 * precision));
  remaining -= to30 * precision;
  return 30 + Math.floor(remaining * 10 / (to40 * precision));
}

export function prestige(p) {
  return uint(p.prestige) && p.prestige <= 3 ? p.prestige : 0;
}

function classId(id) {
  return Number.isInteger(id) && id >= 0 && id <= 8;
}

export function unlocked(p, id) {
  if (!classId(id)) return false;
  return id < 6 ? level(p) >= levels[id] : prestige(p) >= ranks[id - 6];
}

export function requirement(id) {
  if (!classId(id)) return "Unavailable";
  return id < 6 ? "Level " + levels[id] : "Prestige " + ranks[id - 6];
}

export function hasCrest(p) {
  return prestige(p) >= 2;
}

export function promote(p) {
  if (level(p) !== 40 || prestige(p) >= 3) return false;
  p.prestige = prestige(p) + 1;
  p.xp = 0;
  p.xpFraction = 0;
  p.runMode = 0;
  if (!selected(p)) p.chosenClass = 0;
  return true;
}

// picks[tier] is a source class, never a unit index. Ordinary courts use
// their own roster regardless of the builder draft. No passive is chosen here.
export function validBuild(p, id, picks) {
  if (!unlocked(p, id)) return false;
  if (id !== 8) return true;
  if (!Array.isArray(picks) || picks.length !== 6) return false;
  for (let tier = 0; tier < 6; tier++) {
    if (picks[tier] === 8 || !unlocked(p, picks[tier])) return false;
  }
  return true;
}

// Confirm a draft only after all tiers validate. Six 3-bit sources in one
// scalar, plus one so an unset draft differs from six Vampire picks.
export function choose(p, id, picks) {
  if (!validBuild(p, id, picks)) return false;
  if (id === 8) {
    let packed = 0;
    for (let tier = 0; tier < 6; tier++) packed |= picks[tier] << (3 * tier);
    p.custom = packed + 1;
  }
  p.chosenClass = id;
  return true;
}

export function customPicks(p) {
  if (!uint(p.custom) || !p.custom || p.custom > (1 << 18)) return null;
  const packed = p.custom - 1;
  const picks = Array.from({ length: 6 }, (_, tier) => (packed >> (3 * tier)) & 7);
  return validBuild(p, 8, picks) ? picks : null;
}

// Snapshot for launch. A null result requires a new choice, not a stale roster.
export function selected(p) {
  const id = p.chosenClass ?? 0;
  const picks = id === 8 ? customPicks(p) : null;
  return validBuild(p, id, picks) ? { id, picks } : null;
}

const modes = ["solo", "reflex", "1v1", "2v2"];
// Waves are completed waves, not the number on the incoming wave banner.
// One active wave establishes participation. A finished formation keeps earning
// XP even when it clears Overdrive without any further player orders.
function payout(mode, result) {
  if (!modes.includes(mode) || !result) return null;
  const { waves, active, outcome } = result;
  if (outcome === "quit") return 0;
  if (!uint(waves) || !uint(active) || active > waves) return null;
  const local = mode === "solo" || mode === "reflex";
  if (outcome !== "loss" && outcome !== "win" && (local || outcome !== "draw")) return null;
  if (local && outcome === "win" && waves < 20) return null;
  if (!active) return 0;
  let value = 5;
  let total = Math.min(waves, 20) * value;
  // Never round a wave before the next multiplier. Stop at the prestige cap.
  for (let wave = 21; wave <= waves && total < maxXP; wave++) {
    value *= 1.2;
    total += value;
  }
  return Math.min(maxXP * precision, Math.round(total * precision) * (local ? 1 : 2));
}

export function reward(mode, result) {
  return (payout(mode, result) ?? 0) / precision;
}

// Pass (t.duelist, t.player) from the same owner's native record. Mint once
// at actual start, not on view creation. Snapshot the ticket with the run
// (in PvP store id per seat alongside the fixed player and match mode).
// Reuse that ticket on reconnect, never derive it from the latest profile.
export function beginRun(p, player, mode) {
  const previous = p.runId ?? 0, code = modes.indexOf(mode) + 1;
  if (!player || !code || !uint(previous) || previous === 0xffffffff || !selected(p)) return null;
  p.runId = previous + 1;
  p.runMode = code;
  return { player, mode, id: p.runId };
}

// Only the owner writes, using a terminal result from the simulation/referee.
// Returns XP added. Zero-pay terminals (including {outcome:"quit"}) close
// the ticket too.
export function settle(p, player, ticket, result) {
  if (!player || !ticket || ticket.player !== player || !uint(ticket.id) || !ticket.id) return 0;
  if (ticket.id !== p.runId || !p.runMode || modes[p.runMode - 1] !== ticket.mode) return 0;
  const amount = payout(ticket.mode, result);
  if (amount === null) return 0;
  p.runMode = 0;
  return addXP(p, amount);
}

function addXP(p, amount) {
  const before = units(p), after = Math.min(maxXP * precision, before + amount);
  p.xp = Math.floor(after / precision);
  p.xpFraction = after % precision;
  return (after - before) / precision;
}

// Keep the four existing save codes stable. A shift uses a deposit watermark,
// not a wave count. Only the owner observes a verified mine seat and credits it.
export const shiftMode = 5;
export function startShift(p, player, nonce) {
  const last = p.runId ?? 0;
  if (!player || !uint(nonce) || !nonce || p.runMode || !uint(last) || last === 0xffffffff) return null;
  p.runId = last + 1;
  p.runMode = shiftMode;
  p.mineNonce = nonce;
  p.minePaid = 0;
  p.mineStart = units(p);
  return { player, id: p.runId, nonce };
}

export function creditShift(p, player, t, total, finished = false) {
  if (!player || !t || t.player !== player || !t.id || t.id !== p.runId || p.runMode !== shiftMode ||
      !t.nonce || t.nonce !== p.mineNonce || !uint(total) || !uint(p.minePaid) || total < p.minePaid) return 0;
  const delta = total - p.minePaid;
  p.minePaid = total;
  if (finished) p.runMode = 0;
  return addXP(p, delta * precision);
}

export function shiftEarned(p) {
  return Math.max(0, units(p) - p.mineStart) / precision;
}
