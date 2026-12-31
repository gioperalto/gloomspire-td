// One ephemeral, room-owned shift. A player handle is not a display string.
// The two bindings survive an authority handoff along with the simulation.
export const schema = {
  id: "u32", first: "player", second: "player", tried: "u8",
  runs: "u32[2]", nonces: "u32[2]", ack: "u32[2]", away: "u16[2]",
  done: "u8", age: "u32", revision: "u32", retired: "u16", words: "u32[1536]",
};
