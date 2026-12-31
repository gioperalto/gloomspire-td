// One outstanding order per player. Never write a peer's mailbox, even to ack it.
export const schema = {
  code: "u32", want: "u8", echo: "u32", turn: "u32", seq: "u32",
  sent: "u32", op: "u8", arg: "u8", cell: "u8",
};
export const slots = ["a1", "b1", "a2", "b2"];
export const actions = ["ready", "hire", "speed", "expand", "curse", "summon", "sell", "evolve", "ward", "heal"];
export const lobby = 0, build = 1, battle = 2, result = 3;

export function seat(a, player) {
  if (player) for (let i = 0; i < a.size; i++) if (a[slots[i]] === player) return i;
  return -1;
}

export function contact(p, a, size) {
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
  p.op = op;
  p.arg = arg;
  p.cell = cell;
  p.sent = a.beat;
  p.turn = a.turn;
  p.seq = a.ack[i] + 1;
  return true;
}
