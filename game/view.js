export function view(w, h, top, bottom) {
  const yaw = w < h ? 0.105 : 0.235,
    pitch = w < h ? 1.03 : 0.88;
  const scale = Math.min(
    w / (w < h ? 9.85 : 10.8),
    (h - top - bottom) / ((13.15 * Math.cos(yaw) + 6.9 * Math.sin(yaw)) * Math.sin(pitch)),
  );
  return { cx: w / 2, cy: (top + h - bottom) / 2, scale, pitch, yaw };
}
export function pick(v, x, y) {
  const u = (x - v.cx) / v.scale,
    t = (y - v.cy) / v.scale / Math.sin(v.pitch),
    c = Math.cos(v.yaw),
    s = Math.sin(v.yaw);
  const col = Math.floor(u * c + t * s + 3),
    row = Math.floor(t * c - u * s + 5);
  return col >= 0 && row >= 0 && col < 6 && row < 10 ? row * 6 + col : -1;
}
export function focus(v, w, h, near, far) {
  const travel = Math.max(0, far - near);
  v.scale = Math.min(
    v.scale * 1.72,
    w / (w < h ? 7.55 : 8.5),
    (h - 130) / ((travel + 5) * Math.sin(v.pitch)),
  );
  v.cy =
    h * (w < h && far < 0 ? 0.39 : 0.54) -
    (near + far) * 0.5 * Math.cos(v.yaw) * v.scale * Math.sin(v.pitch);
}
