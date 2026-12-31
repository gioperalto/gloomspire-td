import { profileSchema } from "./progression.js";

// The last observed launch binds an owner ticket to a single arena seat.
export const receiptFields = {
  receiptCode: "u32", receiptMatch: "u32", receiptRun: "u32",
  receiptSeat: "u8", receiptSize: "u8", receiptChoice: "u32",
};

// One outstanding order per player. Never write a peer's mailbox, even to ack it.
export const schema = {
  ...profileSchema,
  ...receiptFields,
  code: "u32", want: "u8", choice: "u32", echo: "u32", turn: "u32", seq: "u32",
  readyCode: "u32", readyMatch: "u32", readyRun: "u32", readySize: "u8", readySeat: "u8",
  sent: "u32", op: "u8", arg: "u8", cell: "u8", readyChoice: "u32",
};
export const slots = ["a1", "b1", "a2", "b2"];
export const actions = ["ready", "hire", "speed", "expand", "curse", "summon", "sell", "evolve", "ward", "heal"];
export const lobby = 0, build = 1, battle = 2, result = 3;

// One atomic selection: four bits for the builder, three per Custom tier.
// The referee checks account unlocks separately from this wire format.
export function packChoice(builder, picks) {
  if (!Number.isInteger(builder) || builder < 0 || builder > 8) return null;
  if (builder !== 8) return builder;
  if (!picks || picks.length !== 6) return null;
  let choice = 8;
  for (let i = 0; i < 6; i++) {
    const id = picks[i];
    if (!Number.isInteger(id) || id < 0 || id >= 8) return null;
    choice |= id << (4 + i * 3);
  }
  return choice;
}

export function readChoice(choice) {
  if (!Number.isInteger(choice) || choice < 0 || choice >= 1 << 22) return null;
  const builder = choice & 15;
  if (builder !== 8 && choice > 7) return null;
  const picks = [];
  for (let i = 0; i < 6; i++) picks.push(builder === 8 ? (choice >> (4 + i * 3)) & 7 : builder);
  return { builder, picks };
}

export function seat(a, player) {
  if (player) for (let i = 0; i < a.size; i++) if (a[slots[i]] === player) return i;
  return -1;
}

export function contact(p, a, size, choice = p.choice) {
  if (!size) choice = 0;
  // Keep a bad request invalid even if a native u32 write would truncate it.
  if (p.choice !== choice) p.choice = readChoice(choice) ? choice : 0xffffffff;
  if (p.code !== a.code || p.want !== size) {
    p.turn = 0;
    p.code = a.code;
    p.want = size;
  }
  if (size && p.echo !== a.beat) p.echo = a.beat;
}

export function issue(t, a, key, arg = 0, cell = 0) {
  const i = seat(a, t.player), p = t.duelist, op = actions.indexOf(key);
  if (i < 0 || op < 0 || p.want !== a.size || p.code !== a.code || a.missing) return false;
  if (key === "ready" ? a.phase !== lobby && a.phase !== result : a.phase !== build) return false;
  if (p.turn === a.turn && p.seq !== a.ack[i]) return false;
  if (key === "ready") {
    // The mailbox is reused by every room. Save the vote separately until
    // we see the first build, even if another menu replaces p.choice.
    p.readyChoice = p.choice;
    p.readyCode = (a.ready & (1 << i)) ? 0 : a.code;
    p.readyMatch = (a.matchId + 1) >>> 0;
    p.readyRun = (p.runId + 1) >>> 0;
    p.readySize = a.size;
    p.readySeat = i + 1;
  }
  p.op = op;
  p.arg = arg;
  p.cell = cell < 0 ? 0 : cell;
  p.sent = a.beat;
  p.turn = a.turn;
  p.seq = a.ack[i] + 1;
  return true;
}
