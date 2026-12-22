import type { State } from "./engine.ts";

export const commands = [
  "docker ps -a",
  "free -m",
  "kubectl get pods",
  "curl /health",
  "ping tencent-worker",
  "db count posts",
  "help",
];
export function inspect(s: State, raw: string) {
  const cmd = raw.trim().replace(/\s+/g, " ");
  const down = (i: number) => s.stopped.includes(i);
  switch (cmd) {
    case commands[0]:
      return [
        "NAME             STATUS",
        ...[
          "gateway",
          "portfolio-api",
          "postgres",
          "redis",
          "prometheus",
          "worker",
        ].map((n, i) => n.padEnd(17) + (down(i) ? "Exited" : "Up")),
      ].join("\n");
    case commands[1]:
      return (
        "aliyun-server  total: 4096 MiB\nworker limit: " +
        s.limit +
        " MiB\n" +
        (s.ram ? "memory 96% · cache pressure" : "memory pressure: normal")
      );
    case commands[2]:
      return [
        "NAME      NODE              STATUS",
        ...Array.from(
          { length: s.replicas },
          (_, i) =>
            "web-0" +
            (i + 1) +
            "    " +
            (i % 2 ? "tencent-worker    " : "aliyun-server     ") +
            (s.pod && i === 0
              ? "ImagePullBackOff"
              : s.link && i % 2
                ? "Unknown"
                : "Running"),
        ),
      ].join("\n");
    case commands[3]:
      return (
        "Blue " +
        (100 - s.weight) +
        "% · " +
        (down(0) || down(1) ? "503" : "200") +
        "\nGreen " +
        s.weight +
        "% · " +
        (down(0) || down(1) ? "503" : s.bad ? "502" : "200")
      );
    case commands[4]:
      return s.link ? "WireGuard · Request timeout" : "tencent-worker · 28 ms";
    case commands[5]:
      return down(2)
        ? "postgres · connection refused"
        : "SELECT count(*) FROM posts → " + s.rows;
    case "help":
      return commands.slice(0, -1).join("\n");
    default:
      return "仅支持上方模拟命令。输入 help 查看列表。";
  }
}
export function snapshot(s: State, problems: string[][], id: number) {
  const checks = [
    ["portfolio-api", "容器探测", 0, 22, 185, "Docker 容器"],
    ["worker", "内存检查", 1, 48, 240, "监控中心"],
    ["web-01", "Pod 就绪", 2, 66, 160, "K3s 集群"],
    ["gateway", "在线版本探测", 3, 30, 312, "灰度发布"],
    ["WireGuard", "跨云往返", 4, 28, 820, "跨云拓扑"],
    ["PostgreSQL", "文章校验", 5, 44, 120, "备份容灾"],
  ] as const;
  const spans: Span[] = checks.map(
    ([service, label, index, ok, fail, page], i) => {
      const dependency =
        index === 3
          ? problems.find(
              (a) => a[0] === "API 容器退出" || a[0] === "gateway 已停止",
            )
          : index === 5
            ? problems.find((a) => a[0] === "postgres 已停止")
            : undefined;
      const issue =
        dependency ||
        problems.find(
          (a) =>
            a[1] === page &&
            (page !== "Docker 容器" || a[0] === "API 容器退出"),
        );
      return {
        service,
        label,
        command: commands[index],
        page: dependency?.[1] || page,
        start: 12 + i * 9,
        duration: issue ? fail : ok,
        issue: issue?.[0] || "",
        detail: dependency
          ? "依赖不可用 · " + dependency[2]
          : issue?.[2] || "检查通过",
        output: inspect(s, commands[index]),
      };
    },
  );
  for (const a of problems.filter((x) => x[0].endsWith(" 已停止"))) {
    spans.push({
      service: a[0].split(" ")[0],
      label: "容器探测",
      command: commands[0],
      page: "Docker 容器",
      start: 12,
      duration: 185,
      issue: a[0],
      detail: a[2],
      output: inspect(s, commands[0]),
    });
  }
  return {
    id,
    ts: Date.now(),
    spans,
    duration: Math.max(...spans.map((a) => a.start + a.duration)) + 8,
    issues: problems.map((a) => a[0]),
  };
}
type Span = {
  service: string;
  label: string;
  page: string;
  command: string;
  start: number;
  duration: number;
  issue: string;
  detail: string;
  output: string;
};
export type Trace = {
  id: number;
  ts: number;
  spans: Span[];
  duration: number;
  issues: string[];
};
export function report(s: State) {
  const logs = s.logs
    .filter((l) => l.ts >= s.start && (!s.end || l.ts <= s.end))
    .reverse();
  const traces = s.traces
    .filter((t) => t.ts >= s.start && (!s.end || t.ts <= s.end))
    .reverse();
  return [
    "# OpsPilot 实验室 · 模拟故障复盘",
    "",
    s.end
      ? "已恢复 · " + Math.ceil((s.end - s.start) / 1000) + " 秒"
      : "进行中",
    "",
    "## 诊断快照",
    ...traces.flatMap((t) => [
      "",
      "### #" +
        t.id +
        " · " +
        new Date(t.ts).toISOString() +
        " · " +
        t.duration +
        " ms",
      ...t.spans.map(
        (a) =>
          "- " +
          a.service +
          " / " +
          a.label +
          " · " +
          a.duration +
          " ms · " +
          a.detail,
      ),
    ]),
    "",
    "## 操作时间线",
    ...logs.map(
      (l) =>
        "- " + new Date(l.ts).toISOString() + " · " + l.kind + " · " + l.msg,
    ),
  ].join("\n");
}
