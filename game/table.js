import { create, act, tick } from "./court.js";
import { view, pick, focus } from "./view.js";
import { buffers } from "./host.js";
import "./yard.js";
import { hud } from "./hud.js";
import { connectView, command } from "./duelView.js";
import * as profiles from "./progression.js";
import * as accrual from "./accrual.js";
import { packChoice, readChoice } from "./duelist.js";
const link = {};
const pendingCancels = new WeakMap();
const pendingLocals = new WeakMap();
let owner, homeRoom, selfRecord;
let localRun = null, receipts = {};
let duel = null;
const cameraRig = spawn({
  camera: 0,
  at: [1, 0, 16, 12],
  size: [18, 15, 100],
  rotation: [-0.88, 0.23, 0],
});
const stage = spawn({ at: [1, 0, 0, 0], host: { count: 0, split: 0 } });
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
  function doll(x, y, z, k, rank, yaw, hp, walking, swing, hit, mist, tx, tz, source = 0) {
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
    data[offset + 13] = source;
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
          s.picks[t],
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
          i < scene.allies ? a.source[i] : 0,
        );
      }
  }
  // Keep miners last: each occupies one doll row but three draw instances.
  const split = n;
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
  stage.host.split = split;
  stage.host.count = split + (n - split) * 3;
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
// Home can discard the displayed court before its native owner is available.
// Retain the terminal separately; never settle against a cached or copied record.
function settleLocal() {
  const p = selfRecord?.duelist, pending = pendingLocals.get(p);
  if (!pending || pending.run.ticket.player !== me) return;
  const { run, quit } = pending;
  accrual.finishLocal(run, selfRecord, me, quit);
  if (p.runId > run.ticket.id || (p.runId === run.ticket.id && !p.runMode)) pendingLocals.delete(p);
}
function endLocal() {
  if (!localRun) return;
  pendingLocals.set(localRun.profile, { run: localRun, quit: localRun.court.phase !== "lost" });
  localRun = null;
  settleLocal();
}
function input(v, dt) {
  ttl -= dt;
  pop -= dt;
  const op = hud(s, {
    started,
    profile: selfRecord?.duelist,
    owner,
    duel,
    connecting: !duel && link.size,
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
    const p = selfRecord?.duelist;
    if (key === "promote") {
      if (p && !started && !link.size) profiles.promote(p);
      return;
    }
    let build;
    if (key === "solo" || key === "reflex" || key === "1v1" || key === "2v2") {
      if (!p || duel || (started && !accrual.canRetry(s, selfRecord, me))) return;
      if (op.arg !== undefined) {
        const choice = readChoice(op.arg);
        if (!choice || !profiles.choose(p, choice.builder, choice.picks)) return;
      }
      build = profiles.selected(p);
      if (!build) return;
    }
    if (key === "1v1" || key === "2v2" || key === "leave" || (duel && key !== "drawer" && key !== "close")) {
      if (key === "leave" && duel) accrual.observeMatch(receipts, selfRecord, me, duel.a, true);
      if (key === "leave" && !duel && link.size && link.code) {
        const { code, size, mine, matchId, runId, profile } = link;
        const request = { code, size, mine, matchId, runId, profile, player: me };
        if (!accrual.cancelMatch(selfRecord, me, request)) pendingCancels.set(profile, request);
      }
      if (!command(link, key, build ? packChoice(build.id, build.picks) : op.arg, selected)) {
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
      s = create(key, build.id, build.picks);
      localRun = accrual.startLocal(selfRecord, me, s);
      if (!localRun) {
        started = false;
        return;
      }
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
      endLocal();
      started = false;
      guide = false;
      selected = -1;
      drawer = false;
      s = create();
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
    // Never spend resources on an order we cannot attribute to this run.
    if (!accrual.localOwner(localRun, selfRecord, me) || localRun.court !== s) return;
    const accepted = act(s, key, op.arg, selected);
    accrual.noteAction(localRun, selfRecord, me, s, key, accepted);
    if (!accepted) {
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
    if (key === "ward") message("Heart ward   ·   −" + s.ward * 10 + "% leak damage");
    if (key === "curse") message("Curse queued   ·   +" + s.income + " E per wave");
  } else if (tap && started && !guide && s.phase === "build" && (!duel || duel.writable)) {
    const i = pick(v, pointer.x, pointer.y);
    selected = selected === i || (s.wave > 20 && !s.grid[i]) ? -1 : i;
    ttl = 0;
    drawer = false;
  }
}
function syncCourt() {
  let state, self;
  for (const t of having("arena")) state = t.arena;
  for (const t of having("duelist", "player")) if (t.player === me) self = t;
  if (owner !== me || homeRoom !== room.name) {
    if (owner !== me) receipts = {};
    localRun = null;
    owner = me;
    homeRoom = room.name;
    for (const key of Object.keys(link)) delete link[key];
    duel = null;
    started = guide = drawer = false;
    selected = -1;
    pop = ttl = elapsed = 0;
    s = create();
  }
  // A copied profile is a missing owner for this launch, not a new client.
  // Do not let it rebind the view, consume Cancel or collect a cold result.
  const changed = self && receipts.profile && receipts.profile !== self.duelist;
  // Phase zero is a lobby; it retains the previous match ID but has no launch.
  if (changed && state?.phase && receipts.code === state.code && receipts.matchId === state.matchId) self = null;
  selfRecord = self;
  if (self) {
    const pending = pendingCancels.get(self.duelist);
    if (pending && accrual.cancelMatch(self, me, pending)) pendingCancels.delete(self.duelist);
    const cache = changed ? {} : receipts;
    accrual.observeMatch(cache, self, me, state);
    if (cache.profile) receipts = cache;
    if (localRun && localRun.court.phase === "lost") endLocal();
    else settleLocal();
  }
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
  const scene = duel?.center || s;
  if (scene.phase === "battle" && !me?.reduceMotion) {
    let near = 6,
      far = -6;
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
  // Finished lanes and Sanctums stop ticking with their last hit still stored.
  if (scene.phase === "battle" && !scene.done && scene.shake && !me?.reduceMotion && (!duel || !duel.a.missing))
    v.cy += Math.sin(clock * 82) * scene.shake * 0.52;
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
        if (s.phase === "lost") endLocal();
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