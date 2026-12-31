import { cells, tileX, tileZ } from "../board.js";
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
    if (sculpt === courtyard) assert.deepEqual([...tiles], Array.from({length:40}, (_,i)=>i+1));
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
import { readFileSync } from 'node:fs';
import { figure } from '../figures.js';
import { runInNewContext } from 'node:vm';
import { create } from '../court.js';

// Exercise the actual local render properties and paint loop without Spawn.
function script(name) {
  return readFileSync(new URL(`../${name}.js`, import.meta.url), 'utf8')
    .replace(/^import .*$/gm, '').replace(/^export /gm, '');
}
const { shader, vertexCount, buffers } = runInNewContext(
  script('host') + '\n({ shader, vertexCount, buffers })', { figure, on() {} });

test('all 67 slices fit one triangle-aligned draw segment except the three-segment miner', () => {
  const offsets = shader.match(/array<u32,68>\(([^)]+)\)/)[1].split(',').map(x => parseInt(x));
  assert.equal(vertexCount % 3, 0);
  assert.ok(vertexCount < 10000, 'ordinary dolls must not pay for the full miner mesh');
  let total = 0;
  for (let k = 0; k < 67; k++) {
    const n = bake(m => figure(m, k)).length / 16;
    assert.ok(n > 0 && n % 3 === 0);
    if (k === 35) assert.equal(n, 3 * vertexCount);
    else assert.ok(n <= vertexCount, `slice ${k} exceeds the ordinary draw`);
    total += n;
    assert.equal(total, offsets[k + 1]);
  }
  assert.equal(total * 16, buffers.foundryData.length);
});

test('paint keeps one row per doll and splits only miners after the mist bats', () => {
  const paint = runInNewContext(script('table') + `
    (scene) => { started = true; s = scene; paint(0); return stage.host; }`,
    { create, tileX, tileZ, buffers, on() {}, spawn: data => data });
  const s = create();
  s.phase = 'battle';
  s.count = 2;
  s.army.hp.fill(1);
  s.army.max.fill(1);
  s.army.kind[0] = 5;
  s.army.mist[0] = 1;
  s.army.kind[1] = 9;
  s.miners = 2;
  const stage = paint(s);
  assert.equal(stage.split, 8);
  assert.equal(stage.count, 14);
  const kinds = Array.from({ length: 10 }, (_, i) => buffers.dolls[i * 16 + 4]);
  assert.deepEqual(kinds, [5, 36, 36, 36, 36, 36, 36, 9, 35, 35]);
  for (let i = 1; i <= 6; i++) assert.equal(buffers.dolls[i * 16 + 15], Math.fround(i * 0.898));

  // Mist can fill the row budget before all miners fit. Never draw stale rows.
  s.count = s.army.hp.length;
  s.army.mist.fill(1);
  s.miners = 10;
  assert.equal(paint(s).count, buffers.dolls.length / 16);
  assert.equal(stage.split, stage.count);
});

import {foundry} from '../carving.js';
import {dress} from '../domains.js';


test('yard shader centers the inlay and shades all four boundaries of every tile', () => {
  // Read the WGSL transform, including the implicit unit grid of bare fract(c.at.xz).
  const fragment = script('yard').split('fn fragment(')[1].replace(/\s+/g, '');
  const edge = fragment.match(/letedge=abs\(fract\(c\.at\.xz(?:\/([\d.]+)\+vec2f\(([\d.]+),([\d.]+)\))?\)-([\d.]+)\);letr=max\(edge\.x,edge\.y\);/);
  assert.ok(edge, 'expected the fragment edge radius expression');
  const [, scale = 1, ox = 0, oz = 0, center] = edge.map(v => v === undefined ? v : Number(v));
  const distance = t => Math.abs(t - Math.floor(t) - center);
  for (let i = 0; i < cells; i++) {
    for (const [dx, dz] of [[0, 0], [-.5, 0], [.5, 0], [0, -.5], [0, .5]]) {
      const x = tileX(i, dx), z = tileZ(i, dz);
      const r = Math.max(distance(x / scale + ox), distance(z / scale + oz));
      const expected = dx || dz ? .5 : 0;
      assert.ok(Math.abs(r - expected) < 1e-6, `tile ${i} at (${x}, ${z}): r=${r}, expected ${expected}`);
    }
  }
});

test('all nine house trims fit their shared draw, with matching shader offsets',()=>{
 const sizes=Array.from({length:9},(_,i)=>{
   const data=bake(m=>dress(foundry(m),i));
   assert.ok(data.length>0 && data.length%48===0 && data.every(Number.isFinite));
   return data.length/16;
 });
 const {shader,vertexCount}=runInNewContext(script('yard')+'\n({shader,vertexCount})',{bake,foundry,courtyard,dress});
 const start=bake(courtyard).length/16;
 assert.equal(vertexCount,start+Math.max(...sizes));
 let n=start;
 assert.deepEqual(shader.match(/array<u32,10>\(([^)]+)\)/)[1].split(',').map(x=>parseInt(x)),[start,...sizes.map(s=>n+=s)]);
});
