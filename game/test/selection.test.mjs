import assert from "node:assert/strict";
import test from "node:test";
import * as mail from "../duelist.js";
import { command, connectView } from "../duelView.js";

for (const mode of ["1v1", "2v2"]) test(`${mode} keeps the confirmed faction across delayed room initialization`, () => {
  const a = { code: 0, size: 0, beat: 1, phase: 0 }, c = {};
  const t = { player: 1, duelist: { want: 0, choice: 0 } };
  connectView(c, t, a, "hall");
  assert.ok(command(c, mode, 2));
  assert.equal(t.duelist.want, 0);
  a.code = 27;
  connectView(c, t, a, "hall");
  assert.equal(t.duelist.choice, 2);
  assert.equal(mail.schema.choice, "u32");
  connectView(c, t, a, "hall");
  assert.equal(t.duelist.choice, 2);
  command(c, "leave");
  assert.equal(t.duelist.choice, 0);
  command(c, mode, 1);
  assert.equal(t.duelist.choice, 1);
  connectView(c, t, a, "elsewhere");
  assert.equal(t.duelist.choice, 0);
});
test("a six-tier Custom choice crosses a native u32 without confusing it with a pure faction", () => {
  assert.equal(typeof mail.packChoice, "function");
  for (let id = 0; id < 8; id++) {
    assert.equal(mail.packChoice(id), id);
    assert.deepEqual(mail.readChoice(id), { builder: id, picks: Array(6).fill(id) });
  }
  for (const picks of [[7,6,5,4,3,2], [0,0,0,0,0,0], [1,1,0,1,1,7]]) {
    const [value] = new Uint32Array([mail.packChoice(8, picks)]);
    assert.deepEqual(mail.readChoice(value), { builder: 8, picks });
  }
  for (const picks of [[], [0,0,0,0,0,8], [0,0,0,0,0,-1], [0,1,2,3,4,0.5], Array(6)]) {
    assert.equal(mail.packChoice(8, picks), null);
  }
  for (const value of [-1, 1.5, 9, 16, 2**22 + 8, Infinity, null, "2"]) {
    assert.equal(mail.readChoice(value), null);
  }
});
test("a malformed Custom request cannot join as a different builder after integer coercion", () => {
  const c = {};
  assert.equal(command(c, "2v2", 2**32 + 1), false);
  assert.ok(!c.size);
  const picks = [2,1,0,1,2,1];
  assert.ok(command(c, "2v2", mail.packChoice(8, picks)));
  const t = { player: 1, duelist: { want: 0, choice: 0 } };
  connectView(c, t, { code: 3, size: 0, phase: 0, beat: 1 }, "hall");
  assert.deepEqual(mail.readChoice(t.duelist.choice), { builder: 8, picks });
});

test("a malformed rejoin choice cannot replace the confirmed class or enter replay", () => {
  const p = { chosenClass: 2, want: 0, choice: 0 }, t = { player: 1, duelist: p };
  const a = { code: 42, phase: mail.build, size: 2, a1: 1, b1: 2, matchId: 1,
    runIds: new Uint32Array([1, 1]), choices: new Uint32Array([9, 0]) };
  assert.equal(connectView({}, t, a, "first"), null);
  assert.deepEqual(p, { chosenClass: 2, want: 0, choice: 0 });
});
