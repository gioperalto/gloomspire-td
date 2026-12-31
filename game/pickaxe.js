// Owner -> foreman. The only mine commands on the wire are directions and
// actions. Never transmit a proposed position, loot value, victim or XP.
export const schema = {
  hall: "u32", pulse: "u32", assigned: "u32", seq: "u32", order: "u8", sent: "u32",
  walk: "u8", repeat: "u32",
};
