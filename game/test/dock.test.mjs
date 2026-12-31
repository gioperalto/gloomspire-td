import test from "node:test";
import assert from "node:assert/strict";
import { create, act } from "../court.js";
import { options } from "../orders.js";
test("the open tile and occupied tile offer different orders", () => {
  const s = create();
  assert.deepEqual(
    options(s, -1, false).map((b) => b.action),
    ["hire", "speed", "expand", "drawer", "ready"],
  );
  assert.equal(options(s, 4, false).length, 6);
  s.grid[4] = 5;
  assert.deepEqual(
    options(s, 4, false).map((b) => b.action),
    ["evolve", "sell", "close"],
  );
  assert.equal(options(s, 4, true).length, 6);
});
test('summon buttons respect the same supply, footprint and edge rules as purchases', () => {
  const s = create(); s.essence=10000; s.gold=2000; s.minted=s.gold*80;
  assert.ok(act(s,'summon',1,6));
  assert.equal(options(s,0,false)[5].enabled,false);
  assert.match(options(s,0,false)[5].reason,/2×2/);
  assert.equal(options(s,4,false)[5].enabled,false);
  assert.equal(options(s,36,false)[5].enabled,false);
  assert.match(options(s,33,false)[5].reason,/supply/i);
  assert.equal(act(s,'summon',5,33),false);
  assert.ok(act(s,'sell',6));
  assert.equal(options(s,33,false)[5].enabled,true);
  assert.ok(act(s,'summon',5,33));
  assert.ok(options(s,11,false).every(b=>!b.enabled && /supply/i.test(b.reason)));
  assert.equal(act(s,'summon',0,0),false);
  assert.ok(act(s,'evolve',39));
  for (const next of [18,24,30,36,42,48,54,60]) {
    const button=options(s,-1,false).find(b=>b.action==='expand');
    assert.equal(button.label,'Supply +'+(next-s.cap));
    assert.ok(act(s,'expand'));
    assert.equal(s.cap,next);
  }
  assert.deepEqual(options(s,-1,false).filter(b=>b.action==='expand').map(b=>[b.hint,b.enabled]),[['Max',false]]);
  assert.ok(act(s,'sell',38));
  assert.equal(s.used,0);
});
