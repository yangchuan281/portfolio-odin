import assert from "node:assert/strict";
import test from "node:test";
import {
  fresh,
  scene,
  tick,
  launch,
  cancel,
  route,
  alerts,
  metrics,
} from "./engine.ts";
import { reply, plan } from "./assistant.ts";
test("failed stages preserve the image and clean retry deploys exactly once", () => {
  for (let i = 0; i < 4; i++) {
    const s = fresh();
    assert.equal(launch(s, i), true);
    assert.equal(launch(s), false);
    tick(s, s.buildTime + 10000);
    assert.equal(s.builds[0].status, "失败");
    assert.equal(s.build, i);
    assert.equal(s.release, 1);
    assert.equal(launch(s), true);
    tick(s, s.buildTime + 10000);
    assert.equal(s.builds[0].status, "成功");
    assert.equal(s.release, 2);
    assert.equal(s.weight, 0);
  }
});
test("active green, cancellation and disconnected nodes block deployment", () => {
  const s = scene(4);
  route(s, 10);
  assert.equal(launch(s), false);
  route(s, 0);
  launch(s);
  tick(s, s.buildTime + 10000);
  assert.equal(s.builds[0].status, "失败");
  launch(s);
  cancel(s);
  tick(s, Date.now() + 40000);
  assert.equal(s.release, 1);
  assert.equal(s.builds[0].status, "已取消");
});
test("advisor requires explicit execution and ignores stale repairs", () => {
  const s = scene(6);
  for (const q of ["跨云网络", "容器状态", "内存使用率"]) {
    const n = alerts(s).length;
    reply(s, q, metrics(s, 1));
    const job = plan(s, s.chat.at(-1).issue);
    assert.equal(alerts(s).length, n);
    job.execute();
    job.execute();
    assert.equal(alerts(s).length, n - 1);
  }
  assert.ok(s.end);
  assert.equal(s.logs.filter((e) => e.kind === "审批").length, 3);
});
test("database recovery requires manual snapshot selection", () => {
  const s = scene(5);
  reply(s, "故障原因", metrics(s, 0));
  assert.equal(plan(s, s.chat[0].issue), undefined);
  assert.equal(s.rows, 0);
  for (let i = 0; i < 32; i++) reply(s, "文章备份", metrics(s, 0));
  assert.equal(s.chat.length, 30);
});
