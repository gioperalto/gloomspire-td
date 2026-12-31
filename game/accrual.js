import { beginRun, selected, settle, choose } from "./progression.js";
import { actions, contact, packChoice, readChoice, seat, slots, build, battle, result } from "./duelist.js";

// Always pass the current native `me`, not a cached player or watched lane.
function owner(t, me) {
  return t && me && t.player === me ? t.duelist : null;
}

function choice(p) {
  const pick = selected(p);
  return pick && packChoice(pick.id, pick.picks);
}

// Device-only; never attach a profile to a simulation snapshot.
const launches = new WeakMap();

// Call only on confirmed launch, never for the menu's preview court.
export function startLocal(t, me, s) {
  const p = owner(t, me);
  if (!p || s?.phase !== "build" || s.wave !== 1 || (s.mode !== "solo" && s.mode !== "reflex")) return null;
  const previous = launches.get(s);
  if (previous) return localOwner(previous, t, me) ? previous : null;
  if (choice(p) !== packChoice(s.builder, s.picks)) return null;
  const ticket = beginRun(p, me, s.mode);
  if (!ticket) return null;
  const run = { ticket, profile: p, court: s, last: 0, active: 0 };
  launches.set(s, run);
  return run;
}

function sameLaunch(run, t, me) {
  return run && launches.get(run.court) === run && run.ticket.player === me && run.profile === owner(t, me) &&
    run.ticket.id === run.profile.runId && run.ticket.mode === run.court.mode;
}

export function localOwner(run, t, me) {
  return sameLaunch(run, t, me) && run.profile.runMode;
}

export function canRetry(s, t, me) {
  const run = launches.get(s);
  return s.phase === "lost" && sameLaunch(run, t, me) && run.profile.runMode === 0;
}

// Pass the actual return value of act(), including the separate ward path.
// True means a newly active wave, NOT order acceptance.
export function noteAction(run, t, me, s, key, accepted) {
  if (!localOwner(run, t, me) || run.court !== s || s.phase !== "build") return false;
  if (accepted !== true || actions.indexOf(key) <= 0 || !Number.isInteger(s.wave) || s.wave <= run.last) return false;
  run.last = s.wave;
  run.active++;
  return true;
}

// After tick or before discarding the court (quit). The current wave died
// unfinished, so its orders cannot establish participation.
export function finishLocal(run, t, me, quit = false) {
  if (!localOwner(run, t, me)) return 0;
  if (quit) return settle(run.profile, me, run.ticket, { outcome: "quit" });
  const { phase, wave } = run.court;
  if (phase !== "lost" || !Number.isInteger(wave) || wave < run.last) return 0;
  const active = run.active - (run.last === wave ? 1 : 0);
  return settle(run.profile, me, run.ticket, { outcome: "loss", waves: wave - 1, active });
}

function validId(n) {
  return Number.isInteger(n) && n > 0 && n <= 0xffffffff;
}

// Match the referee's pinned seat, not the mutable menu/mailbox selection.
export function liveReceipt(p, a, mine) {
  return validId(a.code) && validId(a.matchId) && validId(p.runId) &&
    (a.size === 2 || a.size === 4) && p.runMode === (a.size === 2 ? 3 : 4) &&
    p.runId === p.receiptRun && p.receiptRun === a.runIds?.[mine] &&
    p.receiptCode === a.code && p.receiptMatch === a.matchId && p.receiptSize === a.size &&
    p.receiptSeat === mine + 1 && p.receiptChoice === a.choices?.[mine];
}

function outcomeFor(a, mine) {
  const { winner, forfeit } = a, team = mine & 1;
  if (![0, 1, 2].includes(winner) || ![0, 1, 2, 3].includes(forfeit)) return null;
  if (forfeit && winner !== (forfeit === 3 ? 2 : forfeit === 1 ? 1 : 0)) return null;
  // The referee vacates quitters' seats. A remaining 2v2 defender with
  // a vacated partner isn't a quitter. An unexplained own forfeit pays zero.
  if ((forfeit & (1 << team)) && (a.size === 2 || a[slots[mine ^ 2]])) return "quit";
  return winner === 2 ? "draw" : winner === team ? "win" : "loss";
}

// Connecting Cancel has no live arena. Close only the last displayed launch,
// never a newer ticket or some other room's mailbox. Keep a deferred Cancel
// pending while the matching owner record is unavailable.
export function cancelMatch(t, me, request) {
  const p = owner(t, me);
  if (!p || request?.profile !== p || request.player !== me) return false;
  const { code, size, mine, matchId, runId } = request;
  if (matchId) {
    if (p.runId > runId) return true; // already superseded
    if (!validId(runId) || p.runId !== runId || p.receiptRun !== runId || p.receiptMatch !== matchId ||
        p.receiptCode !== code || p.receiptSize !== size || p.receiptSeat !== mine + 1) return false;
    settle(p, me, { player: me, id: runId, mode: size === 2 ? "1v1" : "2v2" }, { outcome: "quit" });
  }
  if (p.readyCode === code && p.readySize === size && p.readySeat === mine + 1) p.readyCode = 0;
  if (p.code === code && p.want === size) contact(p, request, 0);
  return true;
}

// Keep one device-local {} per owner/profile across frames and room changes.
// A reloaded native profile needs a fresh cache, not another player's cache.
// Observe before connectView can clear want on a cold result. Pass quit=true
// before leaving a live match, not on transient disconnects. Returns XP added.
export function observeMatch(c, t, me, a, quit = false) {
  const p = owner(t, me);
  if (!p || !a || !validId(a.code) || (a.size !== 2 && a.size !== 4)) return 0;
  if (!validId(a.matchId) || (a.phase !== build && a.phase !== battle && a.phase !== result)) return 0;
  // A result can outlive the mailbox, but cannot create a ticket.
  const requested = p.code === a.code && p.want === a.size;
  const mine = seat(a, me);
  if (mine < 0) return 0;
  for (let i = mine + 1; i < a.size; i++) if (a[slots[i]] === me) return 0;
  // A lobby can be replayed. Only a launch pinned to this owner's next
  // persistent run can mint, even after other rooms and a cold reload.
  const runId = a.runIds?.[mine];
  if (!validId(runId)) return 0;
  const packed = a.choices?.[mine];
  const returning = p.readyCode === a.code && p.readyMatch === a.matchId &&
    p.readySeat === mine + 1 && p.readySize === a.size && p.readyRun === runId &&
    p.readyChoice === packed;
  if (a.phase !== result && !requested && !returning) return 0;
  if (!c.skipped) {
    c.profile = p;
    c.player = me;
    c.skipped = new Set();
  }
  if (c.profile !== p || c.player !== me) return 0;
  c.code = a.code;
  c.matchId = a.matchId;
  const mode = a.size === 2 ? "1v1" : "2v2";
  if (a.phase === result || quit) {
    const outcome = a.phase === result ? outcomeFor(a, mine) : "quit";
    if (!outcome) return 0;
    if (!liveReceipt(p, a, mine)) {
      // A terminal seen before its build cannot be opened by a late frame.
      if (a.phase === result && runId === p.runId + 1) c.skipped.add(a.code + ":" + a.matchId);
      return 0;
    }
    const ticket = { player: me, id: p.receiptRun, mode };
    return settle(p, me, ticket, { outcome, waves: a.cleared, active: a.active?.[mine] });
  }
  if (runId !== p.runId + 1 || (p.receiptCode === a.code && p.receiptMatch >= a.matchId)) return 0;
  if (c.skipped.has(a.code + ":" + a.matchId)) return 0;
  if (choice(p) !== packed) {
    // Recovery is for this seat's exact unconsumed vote only. Never restore
    // on a result, a superseded ticket or a now-locked draft.
    const pinned = returning && readChoice(packed);
    if (!pinned || !choose(p, pinned.builder, pinned.picks)) return 0;
  }
  const ticket = beginRun(p, me, mode);
  if (!ticket) return 0;
  c.skipped.clear();
  p.receiptRun = ticket.id;
  p.receiptCode = a.code;
  p.receiptMatch = a.matchId;
  p.receiptSeat = mine + 1;
  p.receiptSize = a.size;
  p.receiptChoice = packed;
  return 0;
}
