import { create, act, tick } from "./court.js";
import { view, pick, focus } from "./view.js";
import { buffers } from "./host.js";
import "./yard.js";
import { hud } from "./hud.js";
import { connectView, command } from "./duelView.js";
const link = {};
let duel = null;
const cameraRig = spawn({
  camera: 0,
  at: [1, 0, 16, 12],
  size: [18, 15, 100],
  rotation: [-0.88, 0.23, 0],
});
const stage = spawn({ at: [1, 0, 0, 0], host: { count: 0 } });
const floor = spawn({ at: [1, 0, 0, 0], yard: { chosen: 0 } });
let s = create(),
  started = false,
  selected = -1,
  elapsed = 0,
  clock = 0,
  readyGPU = false;
on("gpu", () => {
  readyGPU = true;
});
function paint(alpha) {
  let n = 0;
  const data = buffers.dolls;
  function doll(x, y, z, k, rank, yaw, hp, walking, swing, hit, mist, tx, tz) {
    if (n >= data.length / 16) return;
    const offset = n++ * 16;
    data[offset] = x;
    data[offset + 1] = y;
    data[offset + 2] = z;
    data[offset + 3] =
      (k === 5
        ? 1.55
        : k >= 10 && k <= 25 && k % 5 === 0
          ? 1.41
          : k === 0
            ? 0.86
            : k === 29
              ? 0.64
              : 1) * (rank ? 1.09 : 1);
    data[offset + 4] = k;
    data[offset + 5] = rank;
    data[offset + 6] = yaw;
    data[offset + 7] = hp;
    data[offset + 8] = walking;
    data[offset + 9] = swing;
    data[offset + 10] = hit;
    data[offset + 11] = mist;
    data[offset + 12] = tx;
    data[offset + 13] = 0;
    data[offset + 14] = tz;
    data[offset + 15] = 0;
    if (mist)
      for (let j = 1; j < 7 && n < 260; j++) {
        data.copyWithin(n * 16, offset, offset + 16);
        data[n * 16 + 4] = 36;
        data[n * 16 + 15] = j * 0.898;
        n++;
      }
  }
  if (!started) {
    for (let i = 0; i < 6; i++)
      doll([-1.7,-.12,1.45,-1.96,1.72,-.16][i], 0, [-1.58,-1.76,-1.58,.32,.32,3.04][i], i, 0, 2.97, -1, 0, 0, 0, 0, 0, 0);
  } else if (s.phase === "build") {
    for (let i = 0; i < 60; i++)
      if (s.grid[i] === i + 1) {
        const t = s.tier[i],
          o = t === 5 ? 0.5 : 0;
        doll(
          (i % 6) - 2.5 + o,
          0,
          Math.floor(i / 6) - 4.5 + o,
          t,
          s.up[i],
          0,
          -1,
          0,
          0,
          0,
          0,
          0,
          0,
        );
      }
  } else {
    const scene = duel?.center || s, a = scene.army;
    for (let i = 0; i < scene.count; i++)
      if (a.hp[i] > 0) {
        const dx = a.x[i] - a.px[i],
          dz = a.z[i] - a.pz[i];
        doll(
          a.px[i] + dx * alpha,
          0,
          a.pz[i] + dz * alpha,
          a.kind[i],
          a.rank[i],
          a.facing[i],
          a.hp[i] / a.max[i],
          Math.min(1, Math.hypot(dx, dz) * 16),
          a.swing[i] / 6,
          a.hit[i] / 4,
          a.mist[i],
          a.strikeX[i],
          a.strikeZ[i],
        );
      }
  }
  for (let i = 0; i < s.miners; i++) {
    const u = (clock * 0.103 + i / s.miners) % 1;
    doll(
      -4.45,
      -0.29,
      3.18 - Math.abs(u - 0.5) * 12.72,
      35,
      0,
      u < 0.5 ? Math.PI : 0,
      -1,
      1,
      0,
      0,
      0,
      0,
      0,
    );
  }
  stage.host.count = n;
  if (readyGPU) gpu.writeBuffer(data);
}
const surface = spawn({ style: "display:none", press: {} });
let drawer = false,
  guide = false,
  note = "",
  ttl = 0,
  pop = 0,
  gain = "";
let cameraScale = 0,
  cameraCenter = 0;
function message(text) {
  note = text;
  ttl = 1.65;
}
function input(v, dt) {
  ttl -= dt;
  pop -= dt;
  const op = hud(s, {
    started,
    duel,
    tile: selected,
    drawer,
    guide,
    notice: ttl > 0 ? note : "",
    pop,
    gain,
  });
  surface.style =
    started && !guide && s.phase === "build" && (!duel || duel.writable)
      ? "position:absolute;top:0;left:0;width:100%;height:100%;z-index:-1;"
      : "display:none";
  const tap = surface.press.pressed;
  if (op) {
    const key = op.action;
    ttl = 0;
    if (key === "1v1" || key === "2v2" || (duel && key !== "drawer" && key !== "close")) {
      if (!command(link, key, op.arg, selected)) {
        message("Waiting for order confirmation");
        return;
      }
      if (key === "leave") {
        duel = null;
        s = create();
        started = false;
      }
      selected = -1;
      drawer = guide = false;
      pop = elapsed = 0;
      return;
    }
    if (key === "solo" || key === "reflex") {
      if (link.size) command(link, "leave");
      s = create(key);
      started = true;
      selected = -1;
      drawer = false;
      guide = false;
      elapsed = 0;
      pop = 0;
      return;
    }
    if (key === "guide") {
      guide = !guide;
      return;
    }
    if (key === "quit") {
      started = false;
      guide = false;
      selected = -1;
      drawer = false;
      s = create();
      return;
    }
    if (key === "ward" && act(s, key)) {
      message("Heart ward   ·   −" + s.ward * 10 + "% leak damage");
      return;
    }
    if (key === "drawer") {
      drawer = true;
      return;
    }
    if (key === "close") {
      drawer = false;
      selected = -1;
      return;
    }
    if (!act(s, key, op.arg, selected)) {
      message(
        key === "summon" && op.enabled
          ? "Check supply and tile space"
          : op.enabled === false && op.hint === "Max"
            ? "Already at maximum"
            : "Not enough " +
              (["ward", "heal", "expand", "curse"].includes(key) ? "Gold" : "Essence"),
      );
      return;
    }
    selected = -1;
    drawer = false;
    if (key === "curse") message("Curse queued   ·   +" + s.income + " E per wave");
  } else if (tap && started && !guide && s.phase === "build" && (!duel || duel.writable)) {
    const i = pick(v, pointer.x, pointer.y);
    selected = selected === i ? -1 : i;
    ttl = 0;
    drawer = false;
  }
}
function syncCourt() {
  let state, self;
  for (const t of having("arena")) state = t.arena;
  for (const t of having("duelist", "player")) if (t.player === me) self = t;
  const old = duel, turn = link.turn;
  duel = connectView(link, self, state, room.name);
  if (!duel && !old) return;
  if (!duel || !old || turn !== link.turn || duel.screen !== old.screen) {
    drawer = guide = false;
    selected = -1;
    pop = ttl = elapsed = 0;
    s = create();
  }
  started = !!duel;
  if (duel?.lane) s = duel.lane;
}
export function step(dt) {
  clock += dt;
  syncCourt();
  const w = canvas.width,
    h = canvas.height,
    v = view(w, h, duel ? 124 : 62, w < 560 ? 149 : 98);
  input(v, dt);
  if (!started) {
    v.scale *= 1.5; v.pitch=.69;
    v.cy = h * 0.51;
  }
  if (s.phase === "battle" && !me?.reduceMotion) {
    let near = 6,
      far = -6;
    const scene = duel?.center || s;
    for (let i = 0; i < scene.count; i++)
      if (scene.army.hp[i] > 0) {
        const z = Math.max(-7, scene.army.z[i]);
        near = Math.min(near, z);
        far = Math.max(far, z);
      }
    focus(v, w, h, near, far);
    const t = 1 - Math.exp(-dt * 5);
    v.scale = cameraScale + (v.scale - cameraScale) * t;
    v.cy = cameraCenter + (v.cy - cameraCenter) * t;
  }
  cameraScale = v.scale;
  cameraCenter = v.cy;
  if (s.phase === "battle" && s.shake && !me?.reduceMotion)
    v.cy += Math.sin(clock * 82) * s.shake * 0.52;
  const c = Math.cos(v.yaw),
    sn = Math.sin(v.yaw),
    up = Math.sin(v.pitch),
    away = Math.cos(v.pitch);
  const dz = (h / 2 - v.cy) / v.scale / up + 20 * away;
  cameraRig.at = [1, sn * dz, 20 * up, c * dz];
  cameraRig.rotation = [-v.pitch, v.yaw, 0];
  cameraRig.size = [w / v.scale, h / v.scale, 100];
  floor.yard.chosen = selected + 1;
  if (started && !guide && !duel) {
    elapsed += dt;
    while (elapsed >= 0.05) {
      const phase = s.phase,
        oldGold = Math.floor(s.gold / 20);
      tick(s);
      elapsed -= 0.05;
      if (s.phase !== phase) {
        selected = -1;
        drawer = false;
        ttl = 0;
        if (s.phase === "build") {
          pop = 1.25;
          gain = "+" + s.paid + " Essence";
          if (s.wave === 21) message("Crusade defeated · Overdrive");
        }
      } else if (Math.floor(s.gold / 20) > oldGold && pop <= 0) {
        pop = 0.65;
        gain = "+20 Gold";
      }
    }
  }
  paint(duel ? duel.a.fraction : elapsed * 20);
}
