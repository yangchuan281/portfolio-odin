import test from "node:test";
import assert from "node:assert/strict";
import { scene, fresh, probe, change, tick } from "./engine.ts";
import { report, inspect } from "./diagnostics.ts";
test("recorded observations survive recovery and serialization", () => {
  const s = scene(6);
  const first = JSON.stringify(s.traces[0]);
  assert.equal(s.traces[0].issues.length, 3);
  assert.ok(
    s.logs.filter((l) => l.kind === "告警").every((l) => l.trace === 1),
  );
  change(s, "修复网络", () => (s.link = false));
  assert.equal(JSON.stringify(s.traces[1]), first);
  assert.match(inspect(s, "ping tencent-worker"), /28 ms/);
  assert.match(s.traces[1].spans[4].output, /timeout/);
  assert.equal(s.traces[0].issues.length, 2);
});
test("automated rollback preserved in report with evidence and recovery", () => {
  const s = scene(3);
  tick(s, s.rollback);
  const md = report(s);
  assert.match(md, /已恢复/);
  assert.match(md, /502 Bad Gateway/);
  assert.match(md, /自动回滚/);
  assert.equal(s.traces[0].issues.length, 0);
  assert.equal(s.traces[1].issues.length, 1);
});
test("terminal cannot mutate state or interpret arbitrary input", () => {
  const s = fresh(),
    snapshot = JSON.stringify(s);
  assert.match(inspect(s, "docker ps -a && echo invalid"), /仅支持/);
  assert.match(inspect(s, "kubectl get pods"), /web-03/);
  assert.equal(JSON.stringify(s), snapshot);
});
test("snapshot history is bounded and uses unique ids", () => {
  const s = fresh();
  for (let i = 0; i < 31; i++) probe(s);
  assert.equal(s.traces.length, 24);
  assert.equal(s.traces.at(-1).id, 8);
  assert.equal(s.traces[0].id, 31);
});
