import assert from "node:assert/strict";
import { start, legal, play, resume, shapes, line } from "./engine.mjs";
import { choose } from "./ai.mjs";
const check = (s) => {
  assert.equal(new Set(s.ps.map((p) => p.x + 15 * p.y)).size, 22);
  assert(
    s.ps.every(
      (p) =>
        p.e >= 0 &&
        p.e <= 100 &&
        p.used <= 2 &&
        p.x >= 0 &&
        p.x <= 14 &&
        p.y >= 0 &&
        p.y <= 8,
    ),
  );
  assert(s.cp > 0 && s.cp <= 4);
  assert(
    s.ps[s.ball]
      ? !s.loose
      : s.loose && !s.ps.some((p) => p.x === s.loose.x && p.y === s.loose.y),
  );
};
for (const a of Object.keys(shapes))
  for (const b of Object.keys(shapes))
    for (let i = 0; i < 5; i++) check(start([0, 1], [a, b], "Standard", 42, i));
const s = start(),
  copy = structuredClone(s);
assert.throws(() => play(s, { id: 0, kind: "Move", x: 1, y: 1 }));
legal(s, 20);
assert.deepEqual(s, copy);
assert.equal(line({ x: 0, y: 0 }, { x: 2, y: 1 }).length, 2);
let goals = 0,
  shots = 0;
for (let i = 0; i < 24; i++) {
  const m = start(
    [i % 4, (i + 1) % 4],
    undefined,
    ["Easy", "Standard", "Expert"][i % 3],
    i * 18571,
  );
  let n = 0;
  while (m.turn < 48) {
    if (m.half) resume(m, m.forms);
    play(m, choose(m));
    check(m);
    assert(++n <= 192);
  }
  goals += m.score[0] + m.score[1];
  shots += m.stats[0].shots + m.stats[1].shots;
}
console.log({ goals, shots, matches: 24 });
// Restart, aim, handover and deterministic saves
const shot = start([0, 1], undefined, "Standard", 77, 3);
const aims = legal(shot, 9).filter((a) => a.kind === "Shoot");
assert.equal(aims.length, 3);
const replay = structuredClone(shot);
play(shot, aims[1]);
play(replay, aims[1]);
assert.deepEqual(shot, replay);
assert.equal(shot.turn, 1);
assert.equal(shot.stats[0].shots, 1);
const half = start();
for (let i = 0; i < 24; i++) play(half, null);
assert(half.half);
assert.throws(() => play(half, null));
resume(half, ["4-4-2", "4-3-3"]);
assert.equal(half.ps[half.ball].t, half.t);
check(half);
const trap = start([0, 1], undefined, "Standard", 123, 2);
assert(legal(trap, 9).some((a) => a.kind === "Tackle"));
const off = start([0, 1], undefined, "Standard", 42, 3);
Object.assign(off.ps[10], { x: 14, y: 3 });
assert(!legal(off, 9).some((a) => a.to === 10));
