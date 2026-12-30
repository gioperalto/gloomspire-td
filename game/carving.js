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
function foundry(m) {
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
    for (const [y, w, h = w, dx = 0, dz = 0] of rings) {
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
  for (let i = 0; i < 60; i++) {
    const x = (i % 6) - 2.5,
      z = Math.floor(i / 6) - 4.5;
    tag(i + 1);
    stone(
      [0x56657c, 0x62748b, 0x51667c, 0x62748b][
        ((i + Math.floor(i / 6)) % 2) + 2 * (rnd() > 0.7 ? 1 : 0)
      ],
      x,
      -0.13,
      z,
      0.982,
      0.13,
      0.982,
      0.041,
    );
    tag();
    for (let h = 0; h < 3; h++) {
      const px = x + (rnd() - 0.5) * 0.78,
        pz = z + (rnd() > 0.5 ? 0.415 : -0.415);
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
          x + dx,
          z + dz,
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
      tag(0, 0, 0.72);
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
    spike(0x303757, x, y + 0.2, z, 0.76, 1.85, 8);
    spike(gilt, x, y + 1.87, z, 0.084, 0.59);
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
export function regiment(m) {
  const { tag, tri, quad, loft, stone, spike } = foundry(m);
  for (const side of [-1, 1]) {
    const x = side * 0.115;
    tag(0, side);
    loft(
      dark,
      x,
      0,
      [
        [0.02, 0.099, 0.14, 0, -0.038],
        [0.11, 0.09],
        [0.36, 0.081],
      ],
      6,
    );
    tag(0, 2 * side);
    loft(
      iron,
      2 * x,
      0,
      [
        [0.35, 0.075, 0.085, 0, -0.175],
        [0.41, 0.095, 0.11, 0, -0.115],
        [0.6, 0.096],
      ],
      6,
    );
    tag(1, 2 * side);
    loft(
      red,
      2 * x,
      0,
      [
        [0.5, 0.11],
        [0.62, 0.156],
        [0.7, 0.046, 0.05, 0.048 * side],
      ],
      6,
    );
    tag(2, 2 * side);
    loft(
      gilt,
      2 * x,
      0,
      [
        [0.49, 0.13],
        [0.59, 0.142],
        [0.66, 0.084],
      ],
      6,
    );
    tag(0, 0, 1);
    stone(0xffc556, x * 0.62, 0.782, -0.179, 0.076, 0.033, 0.039);
    tag(1);
    spike(red, side * 0.222, 0.53, 0.09, 0.089, 0.38, 4);
    tag(8, 3);
    const p = [x, 0.59, 0.12],
      tip = [side * 0.81, 1.13, 0.24];
    for (let i = 0; i < 3; i++) {
      const a = side * (0.28 + 0.19 * i),
        b = a + side * 0.19;
      tri(0x8f153e, p, tip, [a, 0.22 + i * 0.13, 0.21]);
      tri(red, [a, 0.22 + i * 0.13, 0.21], tip, [b, 0.55 + i * 0.1, 0.22]);
    }
    tag(4, side * 2);
    loft(
      cream,
      2 * x,
      -0.22,
      [
        [0.32, 0.055, 0.058],
        [0.58, 0.055, 0.058],
        [0.84, 0, 0, side * 0.09, -0.11],
      ],
      4,
    );
    tag(10);
    for (const z of [-0.2, 0.2])
      loft(
        dark,
        x,
        z,
        [
          [0, 0.057],
          [0.23, 0.088],
        ],
        5,
      );
    tag(10);
    spike(iron, x, 0.45, -0.28, 0.09, 0.24, 4);
    tag(11);
    loft(
      0x96be4c,
      side * 0.16,
      -0.18,
      [
        [0.42, 0.08],
        [0.52, 0.082, 0.056, x],
        [0.61, 0, 0, 2 * x],
      ],
      5,
    );
    tag(11, side);
    stone(dark, x, 0, -0.13, 0.13, 0.22, 0.21);
  }
  tag(0);
  loft(
    iron,
    0,
    0,
    [
      [0.21, 0.22, 0.17],
      [0.37, 0.155, 0.145],
      [0.59, 0.249, 0.161],
      [0.67, 0.14, 0.11],
    ],
    8,
  );
  loft(
    0xd4a691,
    0,
    -0.02,
    [
      [0.65, 0.097],
      [0.74, 0.17],
      [0.87, 0.172],
      [0.918, 0.105],
    ],
    7,
  );
  tag(1);
  loft(
    0x421b37,
    0,
    -0.002,
    [
      [0.73, 0.174],
      [0.84, 0.214],
      [0.948, 0.161],
      [1.009, 0.03, 0.04, 0, 0.09],
    ],
    7,
  );
  for (let t = 0; t < 6; t++) {
    tag(20 + t);
    const cloak = [0x752341, 0x321832, 0xc62244, 0x7b1841, 0x301439, 0x850527][t];
    const width = [0.22, 0.2, 0.28, 0.26, 0.36, 0.34][t],
      hem = t === 1 ? 0.32 : t === 0 ? 0.24 : 0.07;
    loft(
      cloak,
      0,
      0.13,
      [
        [hem, width, 0.106, 0, 0.14],
        [0.58, 0.252, 0.08],
        [0.68, 0.2, 0.06],
      ],
      7,
    );
    loft(
      t === 0 ? iron : gilt,
      0,
      0.13,
      [
        [hem, width + 0.015, 0.119, 0, 0.14],
        [hem + 0.052, width, 0.115, 0, 0.125],
      ],
      7,
    );
    if (t > 1)
      loft(
        gilt,
        0,
        0.32,
        [
          [0.24, 0],
          [0.42, 0.078, 0.043],
          [0.575, 0],
        ],
        4,
      );
  }
  tag(5);
  loft(
    red,
    0,
    0.04,
    [
      [0.95, 0.042],
      [1.14, 0.076, 0.102, 0.045, 0.09],
      [1.12, 0.012, 0.012, 0.09, 0.32],
    ],
    6,
  );
  tag(4);
  for (const x of [-0.16, 0.16]) spike(0x493052, x, 0.77, 0.03, 0.098, 0.31, 4);
  tag(26);
  for (const wing of [-1, 1]) {
    tri(dark, [0, 0, 0], [wing * 0.21, 0.07, 0], [wing * 0.12, -0.051, 0]);
    tri(red, [0, 0, 0], [wing * 0.09, -0.082, 0.02], [wing * 0.12, 0.04, 0]);
  }
  tag(27);
  for (let i = 0; i < 5; i++)
    spike(gilt, (i - 2) * 0.085, 0.92, 0.046, 0.055, 0.26 - 0.03 * Math.abs(2 - i), 5);
  tag(2);
  loft(
    0xcbd4db,
    0,
    0,
    [
      [0.806, 0.224],
      [0.856, 0.22],
      [0.981, 0.123],
      [1, 0.045],
    ],
    8,
  );
  loft(
    cream,
    0,
    -0.036,
    [
      [0.19, 0.188, 0.17],
      [0.56, 0.17, 0.139],
      [0.65, 0.123, 0.13],
    ],
    7,
  );
  stone(gilt, 0, 0.25, -0.214, 0.063, 0.33, 0.03);
  tag(0);
  loft(
    gilt,
    0,
    -0.008,
    [
      [0.381, 0.19, 0.174],
      [0.426, 0.188, 0.17],
    ],
    7,
  );
  tag(3, 2);
  stone(0x92694f, 0.25, 0.34, -0.19, 0.06, 0.39, 0.06);
  loft(
    0xbfc2ca,
    0.25,
    -0.19,
    [
      [0.68, 0.09],
      [0.82, 0.133],
      [0.91, 0.06],
    ],
    6,
  );
  tag(5, 2);
  stone(gilt, 0.24, 0.42, -0.2, 0.34, 0.043, 0.05);
  loft(
    cream,
    0.25,
    -0.2,
    [
      [0.42, 0.047],
      [1.32, 0, 0, 0.26, -0.26],
    ],
    4,
  );
  tag(6);
  loft(
    0x831338,
    0,
    0,
    [
      [0.015, 0.298],
      [0.35, 0.164],
      [0.65, 0.139],
    ],
    8,
  );
  spike(red, 0, 0.893, 0, 0.198, 0.33);
  tag(7);
  loft(
    0x431638,
    0,
    0.15,
    [
      [0.02, 0.354, 0.18],
      [0.68, 0.28, 0.12],
      [0.98, 0.38, 0.14],
    ],
    7,
  );
  tag(12);
  for (let i = -2; i <= 2; i++)
    spike(gilt, i * 0.087, 0.872, 0, 0.068, 0.23 - 0.036 * Math.abs(i), 4);
  tag(9);
  loft(
    0x342133,
    0,
    0,
    [
      [0.85, 0.369],
      [0.89, 0.368],
      [0.899, 0.2],
      [1.18, 0.13],
    ],
    9,
  );
  loft(
    gilt,
    0,
    0,
    [
      [0.92, 0.207],
      [0.98, 0.192],
    ],
    9,
  );
  tag(14, 2);
  stone(0x88552e, 0.23, 0.42, -0.32, 0.069, 0.067, 0.49);
  stone(gilt, 0.23, 0.438, -0.48, 0.58, 0.064, 0.05);
  tag(15, 2);
  stone(0x9d6b47, 0.275, 0.13, -0.218, 0.047, 0.94, 0.049);
  stone(edge, 0.275, 1, -0.218, 0.266, 0.047, 0.05);
  for (let j = -1; j <= 1; j++)
    spike(cream, 0.275 + 0.105 * j, 1, -0.218, 0.044, 0.304 - 0.065 * Math.abs(j), 4);
  tag(16, 2);
  stone(0x865b39, 0.27, 0.28, -0.2, 0.07, 0.62, 0.07);
  tag(16, 2, 1);
  spike(0xffab35, 0.27, 0.9, -0.2, 0.133, 0.34);
  tag(17, -2);
  loft(
    0xc48c41,
    -0.23,
    -0.27,
    [
      [0.107, 0.021],
      [0.34, 0.217, 0.059],
      [0.637, 0.196, 0.058],
      [0.68, 0.021],
    ],
    4,
  );
  stone(cream, -0.23, 0.26, -0.338, 0.052, 0.343, 0.03);
  tag(18, 2);
  stone(gilt, 0.28, 0.023, -0.19, 0.052, 1.056, 0.056);
  tag(18, 2, 1);
  loft(
    0xff4761,
    0.28,
    -0.19,
    [
      [0.86, 0],
      [1.1, 0.119],
      [1.28, 0],
    ],
    6,
  );
  tag(10);
  loft(
    iron,
    0,
    0,
    [
      [0.156, 0.14, 0.29],
      [0.32, 0.213, 0.422],
      [0.46, 0.139, 0.28],
    ],
    7,
  );
  loft(
    0x795246,
    0,
    -0.32,
    [
      [0.27, 0.096, 0.183],
      [0.41, 0.195, 0.26],
      [0.56, 0.156],
    ],
    6,
  );
  tag(10, 0, 0.8);
  for (const x of [-0.08, 0.08]) stone(0xff993a, x, 0.42, -0.53, 0.044, 0.046, 0.04);
  tag(11);
  loft(
    0x784829,
    0,
    -0.14,
    [
      [0.13, 0.151],
      [0.36, 0.214],
      [0.42, 0.08],
    ],
    7,
  );
  loft(
    0x97bb56,
    0,
    -0.21,
    [
      [0.33, 0.129],
      [0.5, 0.222],
      [0.61, 0.191],
    ],
    7,
  );
  spike(gilt, 0, 0.55, -0.2, 0.24, 0.21);
  stone(0x995331, 0, 0.11, 0.36, 0.6, 0.34, 0.49, 0.05);
  for (let j = -1; j <= 1; j++) spike(gilt, j * 0.15, 0.44, 0.36, 0.175, 0.24 - 0.07 * Math.abs(j));
  tag(0, 4);
  quad(0x080915, [-0.5, 0.021, -0.5], [0.5, 0.021, -0.5], [0.5, 0.021, 0.5], [-0.5, 0.021, 0.5]);
  for (let b = 5; b <= 7; b++) {
    tag(0, b, 1);
    quad(cream, [-0.5, 0, 0], [0.5, 0, 0], [0.5, 1, 0], [-0.5, 1, 0]);
  }
  tag(0, 8, 1);
  quad(red, [-1, 0.027, -1], [1, 0.027, -1], [1, 0.027, 1], [-1, 0.027, 1]);
}
