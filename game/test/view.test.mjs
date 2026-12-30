import test from "node:test";
import assert from "node:assert/strict";
import { view, pick } from "../view.js";
test("project and pick all 60 tiles on phones, landscape and desktop", () => {
  for (const [w, h] of [
    [375, 812],
    [1280, 720],
    [844, 390],
    [720, 720],
  ]) {
    const v = view(w, h, 58, 114);
    for (let i = 0; i < 60; i++) {
      const x = (i % 6) - 2.5,
        z = Math.floor(i / 6) - 4.5,
        u = v.cx + (x * Math.cos(v.yaw) - z * Math.sin(v.yaw)) * v.scale,
        y = v.cy + (x * Math.sin(v.yaw) + z * Math.cos(v.yaw)) * Math.sin(v.pitch) * v.scale;
      assert.ok(u >= 0 && u < w && y > 58 && y < h - 114);
      assert.equal(pick(v, u, y), i);
    }
    assert.equal(pick(v, 0, 0), -1);
  }
});
import { focus } from "../view.js";
test("battle camera zooms into a clash but keeps both armies in frame", () => {
  const v = view(1200, 800, 62, 98),
    prev = v.scale;
  focus(v, 1200, 800, -6, -3);
  assert.ok(v.scale > prev);
  assert.ok(v.cy > 400);
  for (const x of [-2.5, 2.5])
    for (const z of [-6, -3]) {
      const y = v.cy + v.scale * Math.sin(v.pitch) * (x * Math.sin(v.yaw) + z * Math.cos(v.yaw));
      assert.ok(y > 120 && y < 730);
    }
});
test("on phone, a narrow gate fight grows but stays near the top third", () => {
  const v = view(390, 844, 62, 149),
    initial = v.scale;
  focus(v, 390, 844, -6, -4);
  assert.ok(v.scale > initial);
  assert.ok(v.cy - 5 * v.scale * Math.sin(v.pitch) < 360);
});
