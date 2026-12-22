import { snapshot, type Trace } from "./diagnostics.ts";
export const names = [
  "gateway",
  "portfolio-api",
  "postgres",
  "redis",
  "prometheus",
  "worker",
];
export const faults = [
  [
    "API 容器退出",
    "Docker 容器",
    "portfolio-api exited (137) · upstream unavailable",
    "启动 portfolio-api 并验证上游恢复",
  ],
  [
    "阿里云内存告急",
    "监控中心",
    "memory usage > 90% · worker cache",
    "限制 worker 缓存并回收内存",
  ],
  [
    "Pod 启动失败",
    "K3s 集群",
    "ImagePullBackOff · image tag missing",
    "更正镜像标签并重建 Pod",
  ],
  [
    "新版出现 502",
    "灰度发布",
    "green /health · 502 Bad Gateway",
    "回退到蓝色版本，检查候选镜像",
  ],
  [
    "跨云链路中断",
    "跨云拓扑",
    "WireGuard handshake timeout",
    "重建隧道并检查节点可达性",
  ],
  [
    "文章数据丢失",
    "备份容灾",
    "postgres SELECT posts · 0 rows",
    "选择有数据的快照恢复文章",
  ],
  ["多服务故障", "智能助手", "多个依赖同时异常", "先恢复依赖，再验证应用"],
];
export function fresh() {
  const now = Date.now();
  return {
    scenario: -1,
    traces: [] as Trace[],
    serial: 0,
    start: 0,
    end: 0,
    stopped: [] as number[],
    ram: false,
    pod: false,
    link: false,
    rows: 128,
    replicas: 3,
    weight: 0,
    bad: false,
    rollback: 0,
    drift: false,
    chat: [] as {
      q: string;
      text: string;
      ts: number;
      page: number;
      issue?: string;
      trace?: number;
    }[],
    builds: [] as Build[],
    buildNumber: 0,
    build: 0,
    buildTime: 0,
    release: 1,
    backups: [{ ts: now - 3600000, rows: 128, cloud: "腾讯云" }],
    logs: [
      { ts: now - 12000, msg: "健康巡检通过 · 所有服务可用", kind: "巡检" },
      { ts: now - 75000, msg: "蓝色版本 v2.4.1 已上线", kind: "发布" },
      { ts: now - 180000, msg: "文章库快照已复制到腾讯云", kind: "备份" },
    ] as { ts: number; msg: string; kind: string; trace?: number }[],
    ack: [] as string[],
    mute: [] as string[],
    report: "",
    limit: 512,
  };
}
export type State = ReturnType<typeof fresh>;
export function alerts(s: State) {
  const ids = [
    s.stopped.includes(1),
    s.ram,
    s.pod,
    s.bad && s.weight > 0,
    s.link,
    !s.rows,
  ];
  return [
    ...ids.flatMap((v, i) => (v ? [faults[i]] : [])),
    ...s.stopped
      .filter((i) => i !== 1)
      .map((i) => [
        names[i] + " 已停止",
        "Docker 容器",
        names[i] + " exited (0)",
        "启动 " + names[i],
      ]),
  ];
}
export function metrics(s: State, t: number) {
  const offline = s.stopped.some((i) => i < 3);
  const error = offline
    ? 100
    : Math.min(
        100,
        (s.link ? 25 : 0) +
          (s.pod ? 8 : 0) +
          (s.bad ? s.weight * 0.5 : 0) +
          (!s.rows ? 10 : 0) +
          (s.ram ? 3 : 0) +
          0.02,
      );
  const wave =
    Math.sin(t * 0.32) * 6 + Math.cos(t * 0.67) * 4 + Math.sin(t * 2.9) * 3;
  return [
    Math.round(32 + wave + (s.ram ? 32 : 0) + s.replicas * 2),
    s.ram
      ? 96
      : Math.round(
          56 + Math.sin(t * 0.22) * 5 + wave * 0.14 + (s.limit - 512) / 64,
        ),
    Math.round(180 + Math.cos(t * 0.88) * 20 + wave * 2 + error * 6),
    +error.toFixed(2),
  ];
}
export function probe(s: State) {
  const trace = snapshot(s, alerts(s), ++s.serial);
  s.traces.unshift(trace);
  s.traces.length = Math.min(24, s.traces.length);
  log(
    s,
    "诊断 #" +
      trace.id +
      " · " +
      (trace.issues.join("、") || "全部通过") +
      " · " +
      trace.duration +
      " ms",
    "探测",
    trace.id,
  );
  return trace.id;
}
export function log(s: State, msg: string, kind = "操作", trace?: number) {
  s.logs.unshift({ ts: Date.now(), msg, kind, trace });
  s.logs.length = Math.min(s.logs.length, 150);
}
export function change(s: State, msg: string, fn: () => void, kind = "操作") {
  const old = alerts(s);
  fn();
  log(s, msg, kind);
  const current = alerts(s);
  const changed =
    old.map((a) => a[0]).join() !== current.map((a) => a[0]).join();
  const trace = changed ? probe(s) : undefined;
  for (const a of current)
    if (!old.some((o) => o[0] === a[0]))
      log(
        s,
        a[2] + (s.mute.includes(a[0]) ? " · 已静默" : " · 模拟通知"),
        "告警",
        trace,
      );
  for (const a of old)
    if (!current.some((n) => n[0] === a[0])) {
      log(s, a[0] + " · 已恢复", "恢复", trace);
      s.ack = s.ack.filter((x) => x !== a[0]); // Keep silence across recurrences.
    }
  if (!current.length && s.start && !s.end) {
    s.end = Date.now();
    log(s, "全部检查通过 · 演练结束", "复盘");
  }
}
export function scene(i: number) {
  const s = fresh();
  if (i < 0) return s;
  s.scenario = i;
  s.start = Date.now();
  change(
    s,
    "注入故障 · " + faults[i][0],
    () => {
      if (i === 1 || i === 6) s.limit = 1024;
      if (i === 0 || i === 6) s.stopped = [1];
      s.ram = i === 1 || i === 6;
      s.link = i === 4 || i === 6;
      s.pod = i === 2;
      if (i === 3) {
        s.bad = true;
        s.weight = 20;
        s.rollback = Date.now() + 30000;
      }
      if (i === 5) s.rows = 0;
    },
    "演练",
  );
  return s;
}
export function route(s: State, w: number) {
  change(
    s,
    "绿色流量调整至 " + w + "%",
    () => {
      s.weight = w;
      s.rollback = s.bad && w ? Date.now() + 10000 : 0;
    },
    "发布",
  );
}
export function tick(s: State, now: number) {
  if (s.rollback && now >= s.rollback)
    change(
      s,
      "绿色版本错误率超过 2% · 自动回滚至蓝色",
      () => {
        s.weight = 0;
        s.rollback = 0;
      },
      "发布",
    );

  while (s.buildTime && now >= s.buildTime) {
    const run = s.builds[0];
    const step = s.build;
    const failed =
      run?.fail === step || (step === 3 && (s.link || s.weight > 0));
    const reason =
      run?.fail === step
        ? failures[step]
        : s.link
          ? "跨云隧道不可达"
          : "绿色环境仍在接收流量";
    const message = stages[step] + (failed ? "失败 · " + reason : "完成");
    if (run) {
      run.events.push({ time: s.buildTime, text: message });
      run.status = failed ? "失败" : step === 3 ? "成功" : "运行中";
    }
    log(s, message, "CI/CD");
    if (failed) {
      s.buildTime = 0;
      break;
    }
    s.build++;
    s.buildTime = step === 3 ? 0 : s.buildTime + 1800;
    if (step === 3) {
      s.release++;
      s.bad = false;
      s.rollback = 0;
    }
  }
}
export const stages = ["单元测试", "构建镜像", "推送仓库", "部署绿色环境"];
export const failures = [
  "健康检查断言未通过",
  "构建上下文缺少静态文件",
  "私有仓库响应超时",
  "新 Pod 就绪探针失败",
];
export type Build = {
  number: number;
  version: number;
  fail: number;
  status: string;
  events: { time: number; text: string }[];
};
export function launch(s: State, fail = -1) {
  if (s.buildTime || s.weight) return false;
  const now = Date.now();
  s.buildNumber++;
  s.builds.unshift({
    number: s.buildNumber,
    version: s.release + 1,
    fail,
    status: "运行中",
    events: [{ time: now, text: "main → portfolio-web · 开始执行" }],
  });
  s.builds.length = Math.min(8, s.builds.length);
  s.build = 0;
  s.buildTime = now + 1800;
  log(s, "启动流水线 #" + s.buildNumber, "CI/CD");
  return true;
}
export function cancel(s: State) {
  if (!s.buildTime) return;
  s.buildTime = 0;
  const run = s.builds[0];
  if (run) {
    run.status = "已取消";
    run.events.push({ time: Date.now(), text: "手动取消，保留原镜像" });
  }
  log(s, "取消流水线 #" + s.buildNumber, "CI/CD");
}
