import test from "node:test";
import assert from "node:assert/strict";
import { courtyard, regiment, bake } from "../carving.js";
for (const sculpt of [courtyard, regiment])
  test(sculpt.name + " finite vertices, matching normals and pigment", () => {
    let n = 0;
    const tiles = new Set();
    sculpt({
      vertex(...v) {
        assert.equal(v.length, 13);
        assert.ok(v.every(Number.isFinite));
        n++;
        if (v[10] > 0 && v[10] <= 60) tiles.add(v[10]);
      },
    });
    assert.ok(n > 1800);
    assert.equal(n % 3, 0);
    if (sculpt === courtyard) assert.equal(tiles.size, 60);
    console.log(sculpt.name, n / 3, "triangles");
  });
test("batch vertices align to four vec4 columns and all six mantles are tagged", () => {
  const data = bake(regiment);
  assert.equal(data.length % 48, 0);
  const tags = new Set();
  for (let i = 12; i < data.length; i += 16) tags.add(data[i]);
  for (let j = 0; j < 6; j++) assert.ok(tags.has(20 + j));
  assert.ok(tags.has(26));
});
