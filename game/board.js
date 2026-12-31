// The keep spans six world units. Larger square tiles leave a narrow lip at each gate.
export const columns = 5, rows = 8, cells = columns * rows, pitch = 1.2;
export function tileX(i, offset = 0) {
  return (i % columns + 0.5 + offset - columns / 2) * pitch;
}
export function tileZ(i, offset = 0) {
  return (Math.floor(i / columns) + 0.5 + offset - rows / 2) * pitch;
}
export function cellAt(x, z) {
  const col = Math.floor(x / pitch + columns / 2), row = Math.floor(z / pitch + rows / 2);
  return col >= 0 && row >= 0 && col < columns && row < rows ? row * columns + col : -1;
}
export function fits(i, tier) {
  return Number.isInteger(i) && i >= 0 && i < cells &&
    (tier !== 5 || (i % columns < columns - 1 && i + columns < cells));
}
export function footprint(i, tier) {
  return tier === 5 ? [i, i + 1, i + columns, i + columns + 1] : [i];
}
