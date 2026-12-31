import { shiftMode, startShift, creditShift, shiftEarned } from "./progression.js";

export function enlist(t, me, nonce, hall, pulse) {
  if (!me || t?.player !== me || !hall || !pulse || !t.pickaxe || t.duelist.want) return null;
  const ticket = startShift(t.duelist, me, nonce);
  if (ticket) {
    const k = t.pickaxe;
    k.hall = hall;
    k.pulse = pulse;
    k.assigned = k.seq = k.order = k.sent = k.walk = k.repeat = 0;
  }
  return ticket;
}

export function available(t, hall, now) {
  const k = t.pickaxe, p = t.duelist;
  return !!(t.player && k && p && !p.want && p.runMode === shiftMode && p.runId && p.mineNonce &&
    k.hall === hall && k.pulse && k.pulse <= now && now - k.pulse <= 30);
}

export function seat(s, t) {
  if (!t?.player || !t.duelist) return -1;
  const i = t.player === s.first ? 0 : t.player === s.second ? 1 : -1;
  return i >= 0 && s.runs[i] && s.runs[i] === t.duelist.runId && s.nonces[i] === t.duelist.mineNonce &&
    (!t.pickaxe.assigned || t.pickaxe.assigned === s.id) ? i : -1;
}

export function bind(s, t, i) {
  if (i === 0) s.first = t.player;
  else s.second = t.player;
  s.runs[i] = t.duelist.runId;
  s.nonces[i] = t.duelist.mineNonce;
}

// Only offer fresh, occupied shafts. An unmatched pair gets a single roll,
// never a roll per frame. Neither player waits for the other's arrival.
function open(s, t) {
  return !s.tried && !s.done && !s.runs[1] && s.first && s.first !== t.player && !s.away[0] && s.age <= 450;
}

export function assign(shafts, t, roll) {
  const other = shafts.find(s => open(s, t));
  if (other) other.tried = 1;
  return other && roll < .35 ? other : null;
}

export function allocate(shafts, peers, hall, now, random, fresh, join, eligible = () => true) {
  const active = peers.filter(t => available(t, hall, now));
  for (const t of active) {
    if (t.pickaxe.assigned || shafts.some(s => seat(s, t) >= 0)) continue;
    const options = shafts.filter(s => open(s, t) && active.some(p => seat(s, p) === 0) && eligible(s));
    const other = options.length && assign(options, t, random());
    if (other && join(other)) bind(other, t, 1);
    else {
      const own = fresh();
      own.tried = options.length ? 1 : 0;
      bind(own, t, 0);
      shafts.push(own);
    }
  }
}

export function send(k, s, i, code, now) {
  if (!Number.isInteger(code) || code < 1 || code > 19 || k.seq !== s.ack[i]) return false;
  k.sent = now;
  k.order = code;
  k.seq++;
  return true;
}

export function receive(s, t, i, now) {
  if (seat(s, t) !== i) return 0;
  const k = t.pickaxe;
  if (k.seq === s.ack[i] && direction(k.walk) && now >= k.repeat && now - k.repeat <= 3) return k.walk;
  if (k.seq !== s.ack[i] + 1) return 0;
  s.ack[i] = k.seq;
  return k.sent > now || now - k.sent > 10 || k.order < 1 || k.order > 19 ? 0 : k.order;
}

function direction(code) {
  return (code >= 1 && code <= 4) || (code >= 16 && code <= 19);
}

const buttons = ["north", "east", "south", "west", "bonk", "steal", "shove", "blast", "use"];
export function controls(keys) {
  if (!keys) return 0;
  for (let i = 4; i < buttons.length; i++) if (keys[buttons[i]]?.pressed) return i + 1;
  for (let i = 0; i < 4; i++) {
    const b = keys[buttons[i]];
    if (b?.pressed || b?.held) return (keys.rush?.held ? 16 : 1) + i;
  }
  return 0;
}

export function transmit(client, k, s, i, code, now) {
  const walk = direction(code) ? code : 0;
  if (code && !walk && client.pending !== 15) {
    client.pending = code;
    client.expires = now + 10;
  }
  if (client.pending !== 15 && now > client.expires) client.pending = 0;
  if (client.pending) {
    k.walk = 0;
    if (send(k, s, i, client.pending, now)) client.pending = 0;
    return;
  }
  // Queue a single step even if a tap releases before the next 100ms tick.
  if (walk && walk !== k.walk) send(k, s, i, walk, now);
  k.walk = walk;
  if (walk) k.repeat = now;
}

export function observe(client, t, me, s, i, miner, total) {
  if (i < 0 || !me || t?.player !== me || seat(s, t) !== i || !miner || !s.id) return null;
  const p = t.duelist;
  if (p.runMode !== shiftMode || (client.profile && client.profile !== p) || total < p.minePaid) return null;
  if (!client.ticket) {
    client.ticket = { player: me, id: s.runs[i], nonce: s.nonces[i] };
    client.profile = p;
  }
  const ticket = client.ticket;
  if (ticket.player !== me || ticket.id !== p.runId || ticket.nonce !== p.mineNonce) return null;
  t.pickaxe.assigned = s.id;
  const done = miner.phase >= 3;
  creditShift(p, me, ticket, total, done);
  const peer = i ? s.first : s.second;
  let peerName = "";
  if (miner.phase === 3 && miner.met && peer && peer === client.seen) {
    peerName = String(peer.name || "").replace(/[<>\u0000-\u001f]/g, "").slice(0, 28) || "Another goblin";
  }
  return { earned: shiftEarned(p), peerName };
}

export function orders(s, peers, hall, now) {
  const pair = [0, 0];
  for (let i = 0; i < 2; i++) {
    if (!s.runs[i] || (s.done & (1 << i))) continue;
    const t = peers.find(p => available(p, hall, now) && seat(s, p) === i);
    if (!t) {
      if (++s.away[i] >= 150) pair[i] = 15;
      continue;
    }
    s.away[i] = 0;
    pair[i] = receive(s, t, i, now);
  }
  return pair;
}
