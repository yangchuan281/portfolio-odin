import { type State, alerts, change, faults, names, log } from "./engine.ts";
export function reply(s: State, q: string, values: number[]) {
  const active = alerts(s),
    prev = s.chat.at(-1);
  const [cpu, mem, p95, err] = values;
  const issue =
    active.find((a) => q.includes(a[0])) ||
    (/怎么|建议|处理|修复|为什么|继续/.test(q) &&
      active.find((a) => a[0] === prev?.issue)) ||
    active[0];
  let text = "",
    page = 17,
    target = "";
  const exact = active.find((a) => q.includes(a[0]));
  if (exact) {
    text = exact[2] + "。建议" + exact[3] + "。";
    target = exact[0];
    page = exact === faults[5] ? 13 : 17;
  } else if (/日报|总结|概况|报告/.test(q)) {
    text =
      "本次实验有 " +
      active.length +
      " 项活跃告警，" +
      s.traces.length +
      " 份保留快照，" +
      s.buildNumber +
      " 次构建。当前错误率 " +
      err +
      "%，P95 延迟 " +
      p95 +
      " ms。" +
      (active.length
        ? "建议先排查 " + active[0][0] + "。"
        : "当前无活跃告警。");
    page = 18;
  } else if (/构建|流水线|CI\/CD/i.test(q)) {
    const b = s.builds[0];
    text = b
      ? "最近一次构建 #" +
        b.number +
        " " +
        b.status +
        "。" +
        b.events.at(-1)?.text +
        (b.status === "失败"
          ? "。绿色版本保持不变。" +
            (s.link ? "先恢复跨云隧道。" : "可以选择正常重试。")
          : "")
      : "还没有构建记录。先运行一次流水线，观察四个阶段。";
    page = 6;
  } else if (/切流|流量|发布|版本|502|回滚/.test(q)) {
    text =
      "蓝色 " +
      (100 - s.weight) +
      "%，绿色 " +
      s.weight +
      "%。" +
      (s.bad
        ? s.weight
          ? "绿色版本健康检查失败，建议立即回退。"
          : "故障镜像已隔离，请重新构建。"
        : "当前候选镜像正常。");
    page = 7;
    target = s.bad && s.weight ? faults[3][0] : "";
  } else if (/内存|cpu|磁盘|延迟/i.test(q)) {
    text =
      "CPU " +
      cpu +
      "%，内存 " +
      mem +
      "%，P95 " +
      p95 +
      " ms。" +
      (s.ram ? "worker 缓存压力过高，建议调整上限。" : "内存压力正常。") +
      (/磁盘/.test(q) ? "本实验未采集磁盘指标。" : "");
    page = 3;
    target = s.ram ? faults[1][0] : "";
  } else if (/容器|docker|api/i.test(q)) {
    text = s.stopped.length
      ? "已停止 " +
        s.stopped.map((i) => names[i]).join("、") +
        "。先检查退出原因，再按需启动。"
      : "全部 " + names.length + " 个容器运行中。";
    page = 4;
    target =
      active.find(
        (a) => a[1] === "Docker 容器" && q.includes(a[0].split(" ")[0]),
      )?.[0] ||
      active.find((a) => a[1] === "Docker 容器")?.[0] ||
      "";
  } else if (/网络|跨云|隧道|wireguard/i.test(q)) {
    text = s.link
      ? "跨云隧道握手超时，腾讯云节点不可达。建议重建隧道。"
      : "两端节点可达，模拟往返 28 ms。";
    page = 1;
    target = s.link ? faults[4][0] : "";
  } else if (/数据库|备份|文章|恢复数据/.test(q)) {
    text =
      "文章库 " +
      s.rows +
      " 篇，保留 " +
      s.backups.length +
      " 个快照。" +
      (s.stopped.includes(2)
        ? "PostgreSQL 已停止。"
        : s.rows
          ? "可创建异地副本。"
          : "请在备份页核对快照后手动恢复。");
    page = 13;
  } else if (/k3s|pod|副本/i.test(q)) {
    text =
      "期望 " +
      s.replicas +
      " 个副本。" +
      (s.pod
        ? "web-01 镜像标签缺失，请更正后重建。"
        : s.link
          ? "跨云隧道中断，请先检查腾讯云节点。"
          : "Pod 就绪检查通过。") +
      (s.drift ? " 与 Git 配置不一致。" : "");
    page = 5;
    target = s.pod ? faults[2][0] : "";
  } else if (
    /故障|告警|问题|诊断|原因|建议|处理|修复|异常|排查|继续|怎么办|恢复/.test(q)
  ) {
    text = issue
      ? "当前异常：" +
        active.map((a) => a[0]).join("、") +
        "。优先检查 " +
        issue[0] +
        "。证据：" +
        issue[2] +
        "。建议" +
        issue[3] +
        "。"
      : "当前没有活跃告警。可查看最近一次诊断快照。";
    target = issue?.[0] || "";
  } else {
    text =
      "可以问我当前告警、资源、容器、跨云、构建和发布情况。输入“实验总结”查看概况。";
    page = 18;
  }
  s.chat.push({
    q,
    text,
    page,
    ts: Date.now(),
    issue: target,
    trace: s.traces[0]?.id,
  });
  if (s.chat.length > 30) s.chat.shift();
}
export function plan(s: State, title: string) {
  const a = alerts(s).find((a) => a[0] === title);
  if (!a || a === faults[5]) return;
  const i = faults.indexOf(a);
  const id = s.stopped.find((n) =>
    n === 1 ? i === 0 : names[n] + " 已停止" === title,
  );
  if (id === undefined && ![1, 2, 3, 4].includes(i)) return;
  return {
    label: a[3],
    execute() {
      if (!alerts(s).some((x) => x[0] === title)) return;
      log(s, "助手修复已确认 · " + title, "审批");
      change(
        s,
        a[3],
        () => {
          if (id !== undefined) s.stopped = s.stopped.filter((n) => n !== id);
          if (i === 1) {
            s.ram = false;
            s.limit = 256;
          }
          if (i === 2) s.pod = false;
          if (i === 3) {
            s.weight = 0;
            s.rollback = 0;
          }
          if (i === 4) s.link = false;
        },
        "助手修复",
      );
    },
  };
}
