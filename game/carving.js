import { cells, columns, pitch, tileX, tileZ } from "./board.js";
// Miniature foundry: loft clipped stone or round sections; bake face normals and foot occlusion.
export function bake(sculpt) {
  const relief = [];
  sculpt({
    vertex(x, y, z, nx, ny, nz, r, g, b, ao, part, bone, emit) {
      relief.push(x, y, z, 0, nx, ny, nz, 0, r, g, b, ao, part, bone, emit, 0);
    },
  });
  return relief;
}
export function foundry(m) {
  let part = 0,
    bone = 0,
    glow = 0;
  function tag(p = 0, b = 0, g = 0) {
    part = p;
    bone = b;
    glow = g;
  }
  function tri(c, a, b, d) {
    const u = b.map((v, i) => v - a[i]),
      v = d.map((x, i) => x - a[i]);
    const x = u[1] * v[2] - u[2] * v[1],
      y = u[2] * v[0] - u[0] * v[2],
      z = u[0] * v[1] - u[1] * v[0],
      l = Math.hypot(x, y, z);
    if (l < 0.000001) return;
    for (const p of [a, b, d])
      m.vertex(
        ...p,
        x / l,
        y / l,
        z / l,
        (c >> 16) / 255,
        ((c >> 8) & 255) / 255,
        (c & 255) / 255,
        p[1] < 0.05 ? 0.76 : Math.min(1, 0.79 + p[1] * 0.47),
        part,
        bone,
        glow,
      );
  }
  function quad(c, a, b, d, e) {
    tri(c, a, b, d);
    tri(c, a, d, e);
  }
  function loft(c, x, z, rings, n = 8) {
    let prev;
    // Index the mixed-width profiles directly; nested iterator destructuring
    // intermittently fails on trim id 5 with Bun's JIT enabled.
    for (let r = 0; r < rings.length; r++) {
      const row = rings[r], y = row[0], w = row[1];
      const h = row[2] ?? w, dx = row[3] ?? 0, dz = row[4] ?? 0;
      const ring = [];
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) * Math.PI * 2) / n,
          f = n === 4 ? Math.SQRT2 : 1;
        ring.push([x + dx + w * Math.cos(a) * f, y, z + dz + h * Math.sin(a) * f]);
      }
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        if (prev) quad(c, prev[i], ring[i], ring[j], prev[j]);
        else tri(c, [x + dx, y, z + dz], ring[i], ring[j]);
      }
      prev = ring;
    }
    for (let i = 2; i < n; i++) tri(c, prev[0], prev[i], prev[i - 1]);
  }
  function stone(c, x, y, z, w, h, d, b = 0) {
    const a = w / 2,
      r = d / 2;
    loft(
      c,
      x,
      z,
      [
        [y, a, r],
        [y + h - b, a, r],
        [y + h, a - b, r - b],
      ],
      4,
    );
  }
  function spike(c, x, y, z, r, h, n = 7) {
    loft(
      c,
      x,
      z,
      [
        [y, r],
        [y + h, 0],
      ],
      n,
    );
  }
  return { tag, tri, quad, loft, stone, spike };
}
const dark = 0x17192c,
  iron = 0x303951,
  edge = 0x68748a,
  gilt = 0xe4ae53,
  red = 0xb42246,
  cream = 0xffedcd;
export function courtyard(m) {
  const { tag, tri, quad, loft, stone, spike } = foundry(m);
  let seed = 87;
  function rnd() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  stone(0x101425, 0, -1.32, 0, 7.7, 1.21, 13, 0.19);
  for (let i = 0; i < cells; i++) {
    const x = tileX(i),
      z = tileZ(i);
    tag(i + 1);
    stone(
      [0x56657c, 0x62748b, 0x51667c, 0x62748b][
        ((i % columns + Math.floor(i / columns)) % 2) + 2 * (rnd() > 0.7 ? 1 : 0)
      ],
      x,
      -0.13,
      z,
      pitch - 0.018,
      0.13,
      pitch - 0.018,
      0.041,
    );
    tag();
    for (let h = 0; h < 3; h++) {
      const px = x + (rnd() - 0.5) * 0.78 * pitch,
        pz = z + (rnd() > 0.5 ? 0.415 : -0.415) * pitch;
      loft(
        h === 1 ? 0x425968 : 0x748579,
        px,
        pz,
        [
          [0.002, 0.08 * rnd(), 0.034],
          [0.014, 0.042, 0.017],
        ],
        5,
      );
    }
    for (const dx of [-0.42, 0.42])
      for (const dz of [-0.42, 0.42])
        loft(
          0xaaa27f,
          x + dx * pitch,
          z + dz * pitch,
          [
            [0.003, 0.022],
            [0.012, 0.014],
          ],
          4,
        );
  }
  for (const side of [-1, 1]) {
    stone(gilt, side * 3.045, -0.02, 0, 0.055, 0.056, 10.14, 0.009);
    for (let j = -6; j <= 6; j++) {
      const x = side * 3.39;
      stone(iron, x, -0.17, j, 0.56, 0.3, 0.96, 0.06);
      if (j % 3 !== 0) {
        for (let p = -2; p <= 2; p++) {
          const z = j + p * 0.19;
          stone(dark, x, 0.1, z, 0.042, 0.55, 0.042);
          spike(edge, x, 0.65, z, 0.074, 0.165, 4);
        }
        stone(dark, x, 0.45, j, 0.07, 0.062, 1.1);
        continue;
      }
      const h = Math.abs(j) === 6 ? 1.46 : 0.78;
      loft(
        iron,
        x,
        j,
        [
          [0, 0.46],
          [0.2, 0.46],
          [0.32, 0.34],
          [h, 0.29],
          [h + 0.08, 0.4],
          [h + 0.19, 0.39],
        ],
        8,
      );
      loft(
        gilt,
        x,
        j,
        [
          [h - 0.08, 0.32],
          [h, 0.32],
        ],
        8,
      );
      if (j === -6) {
        spire(x, j, h);
        continue;
      }
      loft(0x9a6538, x, j, [
        [h + 0.19, 0.18],
        [h + 0.37, 0.33],
        [h + 0.43, 0.31],
      ]);
      tag(0, 0, 1);
      spike(0xff8723, x, h + 0.41, j, 0.225, 0.72);
      spike(0xffd456, x + 0.1, h + 0.41, j + 0.05, 0.145, 0.46);
      tag();
    }
    for (let i = 0; i < 11; i++) {
      const x = side * (4.45 + rnd() * 3.7),
        z = i * 1.55 - 7.8,
        y = -1.7 - rnd() * 2;
      if (side < 0 && Math.abs(z) < 4) continue;
      const h = 1.4 + rnd() * 3.3;
      stone(dark, x, -6, z, 1.28, 6 + y, 1.28, 0.055);
      for (let n = 0; n < 4; n++)
        spike(n % 2 ? 0x223d4b : 0x1c3040, x, y + h * 0.18 * n, z, 0.87 - 0.14 * n, h * 0.51, 8);
    }
    for (let i = 0; i < 5; i++) spire(side * (1.9 + i * 1.26), -8.4 - rnd(), rnd() * 2.2 - 0.4);
    for (let j = 0; j < 12; j++) {
      const x = side * (1.35 + j * 0.17);
      stone(dark, x, 0.01, -5.32, 0.056, 1.13, 0.06);
      spike(gilt, x, 1.12, -5.32, 0.09, 0.26, 4);
    }
    for (const h of [0.29, 0.9]) stone(iron, side * 2.34, h, -5.32, 2.05, 0.08, 0.09);
    const bx = side * 2.52;
    quad(
      red,
      [bx - 0.35, 1.94, -5.25],
      [bx + 0.35, 1.94, -5.25],
      [bx + 0.35, 0.82, -5.25],
      [bx - 0.35, 0.82, -5.25],
    );
    tri(red, [bx - 0.35, 0.82, -5.25], [bx + 0.35, 0.82, -5.25], [bx, 0.45, -5.25]);
    stone(gilt, bx, 1.94, -5.25, 0.86, 0.05, 0.08);
    loft(
      gilt,
      bx,
      -5.21,
      [
        [0.95, 0],
        [1.32, 0.19, 0.035],
        [1.68, 0],
      ],
      4,
    );
  }
  function spire(x, z, y) {
    if(z < -7) tag(0, 31);
    loft(
      iron,
      x,
      z,
      [
        [-5, 0.59],
        [y, 0.55],
        [y + 0.08, 0.64],
        [y + 0.2, 0.57],
      ],
      8,
    );
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      tag(0, z < -7 ? 31 : 0, 0.72);
      loft(
        0xffaf52,
        x + 0.52 * Math.cos(a),
        z + 0.52 * Math.sin(a),
        [
          [y - 0.81, 0.066],
          [y - 0.39, 0.066],
          [y - 0.25, 0],
        ],
        5,
      );
      tag();
    }
    if(z < -7) tag(0,31);
    spike(0x303757, x, y + 0.2, z, 0.76, 1.85, 8);
    spike(gilt, x, y + 1.87, z, 0.084, 0.59);
    tag();
  }
  for (const z of [-5.9, 5.9])
    for (let j = -3; j <= 3; j++) stone(0x3b485f, j, -0.14, z, 0.985, 0.12, 1.72, 0.025);
  for (let j = 0; j < 5; j++)
    loft(
      j % 2 ? gilt : iron,
      0,
      5.84,
      [
        [0.085 * j, 0.98 - j * 0.12],
        [0.085 * j + 0.085, 0.94 - j * 0.12],
      ],
      10,
    );
  tag(0, 0, 1.3);
  loft(
    0xff2048,
    0,
    5.84,
    [
      [0.45, 0],
      [0.98, 0.42],
      [1.18, 0.31],
      [1.25, 0.08],
    ],
    7,
  );
  tag();
  for (let i = 0; i < 10; i++)
    spike(gilt, 0.61 * Math.cos(i * 0.628), 0.28, 5.84 + 0.61 * Math.sin(i * 0.628), 0.065, 0.33);
  // Sunken mine, parallel brass rails and tunnel ribs.
  stone(dark, -4.45, -1.5, 0, 1.74, 1.02, 8.6, 0.14);
  for (let i = 0; i < 21; i++)
    stone(0x72463a, -4.45, -0.48, i * 0.38 - 3.8, 1.38, 0.12, 0.18, 0.024);
  for (const x of [-4.7, -4.2]) stone(gilt, x, -0.38, 0, 0.065, 0.09, 7.94, 0.012);
  for (const z of [-3.84, 3.84]) {
    stone(dark, -4.45, -0.48, z, 1.66, 1.3, 0.44, 0.075);
    for (const x of [-5.14, -3.76]) stone(0x915539, x, -0.46, z + 0.24, 0.16, 1.44, 0.2, 0.024);
    stone(0xc68f52, -4.45, 0.89, z, 1.78, 0.2, 0.72, 0.04);
    tag(0, 0, 0.9);
    spike(0xffbd46, -4.45, 1.1, z, 0.14, 0.27);
    tag();
  }
}
// Tags select layered equipment in a single instanced draw. Bones ±1 stride, ±2 strike.
export {regiment} from "./figures.js";
