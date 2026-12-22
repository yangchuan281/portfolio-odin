import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  scene,
  alerts,
  change,
  metrics,
  route,
  tick,
} from "./engine.ts";
test("all seven challenges resolve and record a report", () => {
  for (let i = 0; i < 7; i++) {
    const s = scene(i);
    assert.equal(alerts(s).length, i === 6 ? 3 : 1);
    change(s, "recover", () =>
      Object.assign(s, {
        weight: 0,
        stopped: [],
        ram: false,
        pod: false,
        link: false,
        rows: 128,
      }),
    );
    assert.equal(alerts(s).length, 0);
    assert.ok(s.end);
    assert.equal(s.logs[0].kind, "复盘");
  }
});
test("timeout rolls back and manual rollback cancels timer", () => {
  const s = scene(3);
  assert.ok(metrics(s, 0)[3] > 2);
  tick(s, s.rollback - 1);
  assert.equal(s.weight, 20);
  tick(s, s.rollback);
  assert.equal(s.weight, 0);
  assert.ok(s.end);
  route(s, 5);
  route(s, 0);
  assert.equal(s.rollback, 0);
});
test("release pipeline only changes the candidate after all steps", () => {
  const s = fresh();
  s.buildTime = 1;
  for (let i = 1; i <= 4; i++) {
    tick(s, s.buildTime);
    assert.equal(s.build, i);
    assert.equal(s.release, i === 4 ? 2 : 1);
  }
  assert.equal(s.weight, 0);
  assert.equal(s.buildTime, 0);
});
test("multi incident stays open until last repair", () => {
  const s = scene(6);
  change(s, "restart", () => (s.stopped = []));
  assert.equal(alerts(s).length, 2);
  assert.equal(s.end, 0);
  assert.ok(metrics(s, 0)[3] < 100);
});
