import test from "node:test";
import assert from "node:assert/strict";
import {
  scan,
  initIT,
  next,
  remaining,
  initChat,
  action,
  send,
} from "./model.ts";
test("scan deduplicates alerts and recheck is mandatory", () => {
  const s = initIT();
  assert.equal(scan(s), 3);
  s.threshold = 30;
  assert.equal(scan(s), 1);
  assert.equal(scan(s), 0);
  const t = s.tickets[0];
  next(s, t, "林工");
  next(s, t, "林工");
  assert.equal(t.step, 2);
  s.assets[0].days = 2;
  next(s, t, "林工");
  assert.equal(t.step, 2);
  s.assets[0].days = 90;
  next(s, t, "林工");
  next(s, t, "林工");
  assert.equal(t.step, 4);
  assert.equal(scan(s), 0);
  s.minute = 60;
  assert.equal(remaining(s, t), 30);
  assert.equal(remaining(s, s.tickets[1]), 0);
});
test("a locked account cannot use self-service and queue order is enforced", () => {
  const s = initChat();
  action(s, 1, "自助解决");
  assert.equal(s.rooms[1].phase, 0);
  action(s, 2, "转人工");
  action(s, 1, "转人工");
  action(s, 1, "接单");
  assert.equal(s.rooms[1].phase, 1);
  action(s, 2, "接单");
  action(s, 1, "接单");
  assert.equal(s.rooms[1].phase, 2);
});
test("reopening needs a new reply before confirmation, rating is final", () => {
  const s = initChat();
  const a = (e, n) => action(s, 0, e, n);
  a("转人工");
  a("接单");
  send(s, 0, "客服", "请重试");
  a("提交解决方案");
  a("仍未解决");
  a("提交解决方案");
  assert.equal(s.rooms[0].phase, 2);
  send(s, 0, "客服", "已处理");
  a("提交解决方案");
  a("确认解决");
  a("评分", 9);
  assert.equal(s.rooms[0].phase, 4);
  a("评分", 5);
  a("评分", 2);
  assert.equal(s.rooms[0].rating, 5);
  a("转人工");
  assert.equal(s.rooms[0].phase, 5);
});
