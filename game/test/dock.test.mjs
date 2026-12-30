import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../court.js";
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
