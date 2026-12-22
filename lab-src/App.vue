<script setup lang="ts">
import { ref, computed, watch } from "vue";
import {
  LayoutDashboard,
  Network,
  Server,
  Activity,
  Boxes,
  Container,
  GitBranch,
  ArrowLeftRight,
  ScrollText,
  Bell,
  Bot,
  ScanLine,
  Database,
  HardDrive,
  GitCompare,
  ShieldCheck,
  RotateCcw,
  ArrowUpRight,
  Menu,
  X,
  ChevronRight,
  Layers,
  FlaskConical,
  Cloud,
  Globe,
  ArrowLeft,
  TriangleAlert,
  CheckCircle2,
  Clock3,
  Play,
  Waypoints,
  ClipboardList,
} from "lucide-vue-next";
import {
  type State,
  fresh,
  probe,
  scene,
  alerts,
  metrics,
  names,
  log,
  change,
  faults,
  tick,
  route,
} from "./engine.ts";
import Diagnostics from "./Diagnostics.vue";
import { report } from "./diagnostics.ts";
const titles = [
  "运维仪表盘",
  "跨云拓扑",
  "资产管理",
  "监控中心",
  "Docker 容器",
  "K3s 集群",
  "CI/CD 流水线",
  "灰度发布",
  "统一日志",
  "告警中心",
  "智能助手",
  "智能巡检",
  "数据库",
  "备份容灾",
  "GitOps",
  "操作审计",
  "演练复盘",
  "故障诊断",
];
const icons = [
  LayoutDashboard,
  Network,
  Server,
  Activity,
  Container,
  Boxes,
  GitBranch,
  ArrowLeftRight,
  ScrollText,
  Bell,
  Bot,
  ScanLine,
  Database,
  HardDrive,
  GitCompare,
  ShieldCheck,
  ClipboardList,
  Waypoints,
];
const groups: Record<number, string> = {
  0: "总览",
  2: "基础设施",
  6: "应用交付",
  8: "可观测性与智能运维",
  12: "数据与治理",
};
const key = "opslab.v1";
const saved = ref(true);
function read(): State {
  try {
    return { ...fresh(), ...JSON.parse(localStorage.getItem(key) || "null") };
  } catch {
    saved.value = false;
    return fresh();
  }
}
const state = ref(read()),
  now = ref(Date.now()),
  menu = ref(false),
  modal = ref(false),
  previewGreen = ref(false),
  host = ref(0),
  query = ref(""),
  ask = ref(""),
  question = ref(""),
  kind = ref(""),
  metric = ref(0);
const s = computed(() => state.value);
const ids = [
  "overview",
  "network",
  "hosts",
  "monitor",
  "docker",
  "k3s",
  "pipeline",
  "release",
  "logs",
  "alerts",
  "assistant",
  "scan",
  "database",
  "backup",
  "gitops",
  "audit",
  "report",
  "diagnostics",
];
const navOrder = [0, 17, ...ids.slice(1, 17).map((_, i) => i + 1)];
const page = ref(Math.max(0, ids.indexOf(location.hash.slice(1))));
const traceId = ref(0),
  focusIssue = ref(""),
  logTrace = ref(0);
function diagnose(id = 0, issue = "") {
  focusIssue.value = issue;
  traceId.value = id || s.value.traces[0]?.id || probe(s.value);
  go(17);
}
function related(name: string) {
  if (name === "统一日志") logTrace.value = traceId.value;
  go(titles.indexOf(name));
}
function download() {
  const url = URL.createObjectURL(
    new Blob([report(s.value)], { type: "text/markdown;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "OpsPilot-" + s.value.start + ".md";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
watch(
  [page, state],
  () => {
    if (page.value !== 8) logTrace.value = 0;
    if (page.value !== 17) {
      traceId.value = 0;
      focusIssue.value = "";
    } else if (!s.value.traces.some((t) => t.id === traceId.value))
      traceId.value = s.value.traces[0]?.id || probe(s.value);
  },
  { immediate: true, flush: "sync" },
);
function go(i: number) {
  location.hash = ids[i];
  menu.value = false;
}
window.onhashchange = () => {
  page.value = Math.max(0, ids.indexOf(location.hash.slice(1)));
  menu.value = false;
  if (page.value !== 8) query.value = "";
  kind.value = "";
  window.scrollTo(0, 0);
};
const alarms = computed(() => alerts(s.value));
const count = computed(() => alarms.value.length);
const time = (t: number) =>
  new Date(t).toLocaleTimeString("zh-CN", { hour12: false });
const trend = () =>
  Array.from({ length: 41 }, (_, i) =>
    metrics(s.value, Math.floor(Date.now() / 2000) - 40 + i),
  );
const history = ref(trend());
const last = computed(() => history.value[40]);
function sample() {
  history.value = [
    ...history.value.slice(1),
    metrics(s.value, Math.floor(Date.now() / 2000)),
  ];
}
watch(
  state,
  () => {
    try {
      localStorage.setItem(key, JSON.stringify(s.value));
    } catch {
      saved.value = false;
    }
    history.value[40] = metrics(s.value, Math.floor(Date.now() / 2000));
  },
  { deep: true },
);
setInterval(() => {
  now.value = Date.now();
  tick(s.value, now.value);
  if (Math.floor(now.value / 1000) % 2 === 0) sample();
}, 1000);
const chartNames = ["CPU 使用率", "内存使用率", "P95 延迟", "请求错误率"],
  units = ["%", "%", " ms", "%"],
  colors = ["#1575e7", "#00a295", "#8864dc", "#ec9045"];
function points(i: number, mini = false) {
  const data = history.value.map((a) => a[i]),
    max = mini
      ? Math.max(...data)
      : i === 2
        ? Math.ceil(Math.max(...data) / 100) * 100
        : 100,
    min = mini ? Math.min(...data) : 0;
  return data
    .map((v, j) =>
      [j * 15, 180 - (168 * (v - min)) / (max - min || 1)].join(","),
    )
    .join(" ");
}
function act(msg: string, fn: () => void = () => {}, cat = "操作") {
  change(s.value, msg, fn, cat);
}
function start(i: number) {
  promptAction(
    i < 0 ? "重置实验" : faults[i][0],
    "当前实验进度将被替换，仅影响此浏览器。",
    () => {
      previewGreen.value = i === 3;
      now.value = Date.now();
      state.value = scene(i);
      history.value = trend();
      modal.value = false;
      question.value = "";
      ask.value = "";
      go(i === 3 ? 7 : 0);
    },
  );
}
const elapsed = computed(() =>
  Math.max(0, Math.floor(((s.value.end || now.value) - s.value.start) / 1000)),
);
function toggle(i: number) {
  const list = s.value.stopped;
  const stop = !list.includes(i);
  act(
    (stop ? "停止 " : "启动 ") + names[i],
    () => (s.value.stopped = stop ? [...list, i] : list.filter((v) => v !== i)),
  );
}
function fix(i: number) {
  act(faults[i][3], () => {
    if (i === 1) {
      s.value.ram = false;
      s.value.limit = 256;
    }
    if (i === 2) s.value.pod = false;
    if (i === 4) s.value.link = false;
  });
}
function scale(n: number) {
  act("期望副本数调整为 " + n, () => {
    s.value.replicas = n;
    s.value.drift = n !== 3;
  });
}
const hosts = ["aliyun-server", "tencent-worker"];
const filtered = computed(() =>
  s.value.logs.filter(
    (l) =>
      (!logTrace.value || logTrace.value === l.trace) &&
      (!kind.value || l.kind === kind.value) &&
      l.msg.toLowerCase().includes(query.value.toLowerCase()),
  ),
);
const answer = computed(() => {
  const q = question.value,
    t = s.value;
  if (/内存|CPU/i.test(q))
    return (
      "CPU " +
      last.value[0] +
      "% · 内存 " +
      last.value[1] +
      "%" +
      (t.ram ? "。worker 缓存过高，建议在监控中心回收。" : "")
    );
  if (/发布|流量|版本/.test(q))
    return (
      "蓝色 " +
      (100 - t.weight) +
      "%，绿色 " +
      t.weight +
      "%。" +
      (t.bad
        ? "绿色镜像存在故障，建议保持蓝色并重新构建。"
        : "当前候选镜像正常。")
    );
  if (/容器/.test(q))
    return t.stopped.length
      ? "已停止 " + t.stopped.map((i) => names[i]).join("、")
      : "所有容器正在运行。";
  return count.value
    ? alarms.value.map((a) => a[0] + "，建议" + a[3]).join("。")
    : "未检测到活跃故障。可以查询内存、容器或发布流量。";
});
function requestTraffic(n: number) {
  if (n === 100) {
    promptAction(
      "全量发布审批",
      "将全部流量交给绿色 v2.5." + s.value.release + "，请确认已检查候选版本。",
      () => {
        log(s.value, "全量发布已确认", "审批");
        route(s.value, 100);
        previewGreen.value = true;
      },
    );
    return;
  }
  route(s.value, n);
  previewGreen.value = n >= 50;
}
const success = computed(
  () =>
    100 -
    history.value.reduce((n, row) => n + row[3], 0) / history.value.length,
);
const steps = ["单元测试", "构建镜像", "推送仓库", "部署绿色环境"];
const replicas = computed(
  () =>
    s.value.replicas -
    Array.from(
      { length: s.value.replicas },
      (_, i) => (s.value.pod && i === 0) || (s.value.link && i % 2 === 1),
    ).filter(Boolean).length,
);
const dialog = ref<HTMLDialogElement>();
const pending = ref({ name: "", description: "", accept: () => {} });
function promptAction(name: string, description: string, accept: () => void) {
  pending.value = { name, description, accept };
  dialog.value?.showModal();
}
</script>
<template>
  <dialog ref="dialog" aria-labelledby="confirm-title">
    <h2 id="confirm-title">{{ pending.name }}</h2>
    <p>{{ pending.description }}</p>
    <form method="dialog" class="buttons">
      <button autofocus>取消</button
      ><button
        type="button"
        class="primary"
        @click="
          dialog?.close();
          pending.accept();
        "
      >
        确认操作
      </button>
    </form>
  </dialog>
  <div v-if="menu" class="shade" @click="menu = false"></div>
  <aside :class="{ open: menu }">
    <div class="brand">
      <Layers />OpsPilot <small>LAB</small
      ><button @click="menu = false" class="mobile"><X /></button>
    </div>
    <nav>
      <template v-for="i in navOrder" :key="i">
        <small v-if="groups[i]">{{ groups[i] }}</small>
        <a
          :href="'#' + ids[i]"
          :class="{ active: i === page }"
          @click="menu = false"
          ><component :is="icons[i]" />{{ titles[i]
          }}<b v-if="i === 9 && count">{{ count }}</b></a
        >
      </template>
    </nav>
    <a class="back" href="/demo/#ops-pilot"><ArrowLeft /> 返回演示中心</a>
  </aside>
  <main>
    <header>
      <button class="mobile" aria-label="菜单" @click="menu = true">
        <Menu /></button
      ><span class="desk"
        >高级仿真实验室 <ChevronRight /> {{ titles[page] }}</span
      >
      <em :class="{ red: !saved }">{{ saved ? "本地仿真" : "临时仿真" }}</em>
      <div class="spacer"></div>
      <button @click="go(9)" aria-label="告警">
        <Bell />{{ count || "" }}
      </button>
      <button @click="start(-1)"><RotateCcw />重置</button
      ><button class="primary" @click="modal = true">
        <FlaskConical />故障挑战
      </button>
    </header>
    <div class="body">
      <div v-if="s.start" class="banner" :class="{ warn: !s.end }">
        <Clock3 />{{ faults[s.scenario][0] }} · {{ elapsed }} 秒 ·
        {{ s.end ? "已恢复" : "排查并消除活跃告警"
        }}<button @click="go(16)">查看复盘</button>
      </div>
      <div class="title">
        <h1>{{ titles[page] }}</h1>
        <span v-if="page === 0" class="dot" :class="{ bad: count }">{{
          count ? count + " 项异常" : "系统正常"
        }}</span>
        <div class="spacer"></div>
        <button class="primary" v-if="page === 0" @click="diagnose()">
          <Waypoints />故障诊断</button
        ><small v-else>{{ time(now) }} · 模拟数据</small>
      </div>
      <div v-if="page === 0 || page === 3">
        <div class="metrics">
          <button
            v-for="(name, i) in chartNames"
            @click="
              metric = i;
              go(3);
            "
            :style="{ '--color': colors[i] }"
          >
            <span>{{ name }}</span><strong
              >{{ last[i] }}<small>{{ units[i] }}</small></strong
            >
            <svg viewBox="0 0 600 200" preserveAspectRatio="none">
              <defs>
                <linearGradient :id="'fill' + i" x2="0" y2="1">
                  <stop :stop-color="colors[i]" stop-opacity=".23" />
                  <stop offset="1" :stop-color="colors[i]" stop-opacity="0" />
                </linearGradient>
              </defs>
              <polygon
                :points="'0,200 ' + points(i, true) + ' 600,200'"
                :fill="'url(#fill' + i + ')'"
              />
              <polyline
                :points="points(i, true)"
                fill="none"
                :stroke="colors[i]"
                stroke-width="2"
                vector-effect="non-scaling-stroke"
              />
            </svg>
          </button>
        </div>
      </div>
      <div class="grid" :class="{ full: page !== 0 }">
        <Diagnostics
          v-if="page === 17"
          :key="s.start"
          :state="s"
          :focus-issue="focusIssue"
          v-model="traceId"
          @open="related"
        />
        <section v-if="[0, 3].includes(page)">
          <h2>
            资源趋势
            <div class="spacer"></div>
            <button
              v-for="(m, i) in chartNames.slice(0, page ? 4 : 2)"
              :class="{ on: i === metric }"
              @click="metric = i"
            >
              {{ m.split(" ")[0] }}
            </button>
          </h2>
          <div class="legend">
            <span
              v-for="i in metric < 2 ? [metric, 1 - metric] : [metric]"
              :style="{ color: colors[i] }"
              >● {{ chartNames[i] }} {{ last[i] }}{{ units[i] }}</span
            >
          </div>
          <div class="chart">
            <div class="axis">
              <small v-for="i in [4, 3, 2, 1, 0]"
                >{{
                  metric === 2
                    ? Math.ceil(Math.max(...history.map((h) => h[2])) / 100) *
                      25 *
                      i
                    : i * 25
                }}{{ units[metric] }}</small
              >
            </div>
            <svg viewBox="0 0 600 192" preserveAspectRatio="none">
              <path
                v-for="y in [12, 54, 96, 138, 180]"
                :d="'M0 ' + y + 'H600'"
                stroke="#dce5ef"
                stroke-dasharray="4 4"
              />
              <polygon
                :points="'0,180 ' + points(metric) + ' 600,180'"
                :fill="'url(#fill' + metric + ')'"
              />
              <polyline
                v-for="i in metric < 2 ? [1 - metric, metric] : [metric]"
                :points="points(i)"
                fill="none"
                :stroke="colors[i]"
                stroke-width="2.4"
                vector-effect="non-scaling-stroke"
              />
            </svg>
          </div>
          <div class="axisX">
            <small v-for="v in [80, 60, 40, 20, 0]">{{
              v ? v + " 秒前" : "现在"
            }}</small>
          </div>
          <div v-if="page === 3" class="line">
            worker 缓存上限 {{ s.limit }} MiB
            <button @click="fix(1)">限制缓存并回收</button>
          </div>
        </section>
        <section v-if="page === 0 || page === 1" class="net">
          <h2>
            跨云拓扑
            <button @click="go(page ? 2 : 1)">
              {{ page ? "资产详情" : "查看详情" }} <ArrowUpRight />
            </button>
          </h2>
          <div class="map">
            <button class="node" @click="go(7)"><Globe /> portfolio-web</button>
            <div class="fork"></div>
            <div class="clouds">
              <button
                v-for="(h, i) in hosts"
                @click="
                  host = i;
                  go(2);
                "
                :class="{ broken: i && s.link }"
              >
                <Cloud />{{ i ? "腾讯云" : "阿里云" }}<small>{{ h }}</small>
              </button>
              <span class="wire" :class="{ broken: s.link }">{{
                s.link ? "中断" : "WireGuard"
              }}</span>
            </div>
            <div class="bottom">
              <span>● {{ s.link ? "1 / 2" : "2 / 2" }} 节点在线</span
              ><span>● {{ replicas }} / {{ s.replicas }} Pod 就绪</span>
            </div>
          </div>
        </section>
        <section v-if="page === 1">
          <h2>服务依赖与可用性</h2>
          <div class="line">
            网关 → API → PostgreSQL / Redis
            <button @click="go(4)">查看依赖</button>
          </div>
          <div class="line">
            最近 80 秒 · 等权采样可用性 {{ success.toFixed(2) }}%<em
              :class="{ red: success < 99.9 }"
              >SLO 99.9% · 错误预算剩余
              {{ Math.max(0, (success - 99.9) * 1000).toFixed(1) }}%</em
            >
          </div>
          <div class="line">
            瞬时成功率 {{ (100 - last[3]).toFixed(2) }}% · 目标 99.9%<button
              @click="fix(4)"
              :disabled="!s.link"
            >
              重建跨云隧道
            </button>
          </div>
        </section>
        <section v-if="page === 0 || page === 7">
          <h2>
            蓝绿发布
            <button @click="go(page ? 6 : 7)">
              {{ page ? "构建版本" : "流量管理" }} <ArrowUpRight />
            </button>
          </h2>
          <div class="line">
            <b>portfolio-web</b
            ><em :class="{ red: s.bad && s.weight }">{{
              s.bad && s.weight ? "异常" : "运行中"
            }}</em>
          </div>
          <div class="split">
            <span>蓝色 · v2.4.1　{{ 100 - s.weight }}%</span
            ><span>绿色 · v2.5.{{ s.release }}　{{ s.weight }}%</span>
          </div>
          <div class="bar">
            <div :style="{ width: 100 - s.weight + '%' }"></div>
          </div>
          <div v-if="page === 7">
            <p>选择绿色版本流量 · 发布期间错误率超过 2% 将触发回退</p>
            <div class="buttons">
              <button
                v-for="n in [0, 1, 5, 10, 20, 50, 100]"
                :disabled="!!s.buildTime"
                :class="{ on: n === s.weight }"
                @click="requestTraffic(n)"
              >
                {{ n }}%
              </button>
            </div>
            <div class="line">
              绿色探测错误率 {{ s.bad ? "50" : "0.02" }}% · 整体 {{ last[3] }}%
              <button
                :disabled="!!s.weight || !!s.buildTime"
                @click="act('切换绿色镜像', () => (s.bad = !s.bad))"
              >
                {{ s.bad ? "恢复正常镜像" : "注入故障镜像" }}
              </button>
            </div>
            <div v-if="s.rollback" class="banner warn">
              候选版本异常，{{
                Math.ceil((s.rollback - now) / 1000)
              }}
              秒后自动回滚 <button @click="route(s, 0)">立即回退</button>
            </div>
            <div class="buttons">
              <b>页面预览</b
              ><button
                :class="{ on: !previewGreen }"
                @click="previewGreen = false"
              >
                蓝色</button
              ><button
                :class="{ on: previewGreen }"
                @click="previewGreen = true"
              >
                绿色</button
              ><button @click="previewGreen = Math.random() * 100 < s.weight">
                模拟新访客
              </button>
            </div>
            <div class="preview" :class="{ green: previewGreen }">
              虎　绣虎 · {{ previewGreen ? "绿色" : "蓝色" }}版本预览
              <h2>
                {{
                  previewGreen
                    ? s.bad
                      ? "502 · Bad Gateway"
                      : "从故障现场到技术笔记"
                    : "跨云运维实践"
                }}
              </h2>
              项目　 /　 演示　 /　 笔记
            </div>
          </div>
          <div v-else class="line">
            <small>绿色版本 · {{ s.bad ? "探测异常" : "就绪" }}</small
            ><button @click="go(6)"><GitBranch /> 前往流水线</button>
          </div>
        </section>
        <section v-if="[0, 8, 15].includes(page)">
          <h2>
            {{ page ? "事件记录" : "最近动态" }}
            <button v-if="!page" @click="go(8)">
              全部日志 <ArrowUpRight /></button
            ><small v-else>最近 150 条</small>
          </h2>
          <div class="buttons" v-if="page">
            <button v-if="logTrace" @click="logTrace = 0">
              探测 #{{ logTrace }} ×</button
            ><input v-model="query" placeholder="搜索事件内容" /><select
              v-model="kind"
            >
              <option value="">全部类型</option>
              <option v-for="k in new Set(s.logs.map((l) => l.kind))">
                {{ k }}
              </option>
            </select>
          </div>
          <div class="event" v-for="l in page ? filtered : s.logs.slice(0, 4)">
            <small>{{ time(l.ts) }}</small><em
              :class="{ red: l.kind === '告警' }"
              >{{ l.kind }}</em
            >{{ l.msg
            }}<button
              v-if="page && l.trace && s.traces.some((t) => t.id === l.trace)"
              @click="diagnose(l.trace)"
            >
              链路 #{{ l.trace }}
            </button>
          </div>
          <p v-if="page && !filtered.length">没有匹配的记录</p>
        </section>
        <section v-if="page === 2">
          <h2>主机清单</h2>
          <div v-for="(h, i) in hosts" class="line">
            <Server />{{ h }}
            <em :class="{ red: i && s.link }">{{
              i && s.link ? "离线" : "在线"
            }}</em><button @click="host = i">详情</button>
          </div>
          <div class="preview">
            {{ hosts[host] }} ·
            {{ host ? "腾讯云 / Worker" : "阿里云 / Control plane" }}
            <h2>Linux · 2 vCPU · 4 GiB</h2>
            内网地址 10.10.0.{{ host + 1 }} ·
            {{
              host && s.link
                ? "不可达"
                : host
                  ? "内存 48%"
                  : "内存 " + last[1] + "%"
            }}
          </div>
        </section>
        <section v-if="page === 4">
          <h2>
            容器实例
            <small
              >{{ names.length - s.stopped.length }} /
              {{ names.length }} 运行中</small
            >
          </h2>
          <div class="line" v-for="(n, i) in names">
            <Container />{{ n
            }}<em :class="{ red: s.stopped.includes(i) }">{{
              s.stopped.includes(i) ? "已退出" : "运行中"
            }}</em
            ><button @click="toggle(i)">
              {{ s.stopped.includes(i) ? "启动" : "停止" }}</button
            ><button
              @click="
                go(8);
                query = n;
              "
            >
              日志
            </button>
          </div>
          <div class="line">
            worker 内存上限
            <select
              :value="s.limit"
              @change="
                act('调整 worker 限额', () => {
                  s.limit = Number(($event.target as HTMLSelectElement).value);
                  s.ram = s.limit >= 1024;
                })
              "
            >
              <option v-for="n in [256, 512, 1024]" :value="n">
                {{ n }} MiB
              </option>
            </select>
          </div>
        </section>
        <section v-if="page === 5">
          <h2>
            portfolio-web · Deployment
            <small>就绪 {{ replicas }} / {{ s.replicas }}</small>
          </h2>
          <div class="line">
            期望副本
            <button :disabled="s.replicas <= 1" @click="scale(s.replicas - 1)">
              −</button
            >{{ s.replicas
            }}<button
              :disabled="s.replicas >= 8"
              @click="scale(s.replicas + 1)"
            >
              +</button
            ><button v-if="s.pod" @click="fix(2)">更正镜像并重建</button>
          </div>
          <div v-for="n in s.replicas" class="line">
            <Boxes />web-0{{ n }} <small>{{ hosts[(n - 1) % 2] }}</small><em
              :class="{ red: (s.pod && n === 1) || (s.link && n % 2 === 0) }"
              >{{
                s.pod && n === 1
                  ? "ImagePullBackOff"
                  : s.link && n % 2 === 0
                    ? "Unknown"
                    : "Running"
              }}</em
            ><button
              @click="
                act(
                  '重建 web-0' +
                    n +
                    ' · ' +
                    (s.pod && n === 1
                      ? '镜像拉取失败'
                      : s.link && n % 2 === 0
                        ? '节点不可达'
                        : '健康检查通过'),
                )
              "
            >
              重建
            </button>
          </div>
        </section>
        <section v-if="page === 6">
          <h2>portfolio-web <small>main → registry → K3s</small></h2>
          <p>流水线将新版本部署至零流量的绿色环境。</p>
          <div class="line" v-for="(step, i) in steps">
            <component :is="i < s.build ? CheckCircle2 : Clock3" />{{ step
            }}<em>{{
              i < s.build
                ? "通过"
                : s.buildTime && s.build === i
                  ? "执行中"
                  : "等待"
            }}</em>
          </div>
          <div class="line">
            <button
              class="primary"
              :disabled="!!s.buildTime || !!s.weight"
              @click="
                act(
                  '开始构建',
                  () => {
                    s.build = 0;
                    s.buildTime = Date.now() + 1500;
                  },
                  'CI/CD',
                )
              "
            >
              <Play />运行流水线</button
            ><span v-if="s.weight">请先将绿色流量调为 0%</span
            ><button @click="go(7)">灰度发布 →</button>
          </div>
        </section>
        <section v-if="page === 9 || page === 10">
          <h2>
            {{ page === 9 ? "活跃告警" : "OpsPilot 助手 · 本地规则模拟"
            }}<small>{{ count }} 项</small>
          </h2>
          <template v-if="page === 10"
            ><div class="buttons">
              <button
                v-for="q in ['故障原因', '内存使用率', '容器状态', '发布流量']"
                @click="question = q"
              >
                {{ q }}
              </button>
            </div>
            <form
              class="buttons"
              @submit.prevent="
                question = ask;
                ask = '';
              "
            >
              <input
                required
                v-model="ask"
                placeholder="查询内存、容器、流量或故障"
              /><button class="primary">查询</button>
            </form>
            <div class="banner">
              {{ question || "故障分析" }} · {{ answer }}
            </div></template
          >
          <div class="line" v-if="s.mute.length">
            静默中 · {{ s.mute.join("、")
            }}<button @click="act('清除静默', () => (s.mute = []))">
              全部解除
            </button>
          </div>
          <p v-if="!count">所有检查通过，暂无活跃告警。</p>
          <div class="line" v-for="a in alarms">
            <TriangleAlert color="#e37b38" />
            <div>
              <b>{{ a[0] }}</b>
              <p>{{ a[2] }}</p>
            </div>
            <button @click="diagnose(0, a[0])">诊断</button
            ><button
              v-if="page === 9"
              :disabled="s.ack.includes(a[0])"
              @click="act('确认 ' + a[0], () => s.ack.push(a[0]))"
            >
              {{ s.ack.includes(a[0]) ? "已确认" : "确认" }}</button
            ><button
              v-if="page === 9"
              @click="
                act(
                  '切换静默 ' + a[0],
                  () =>
                    (s.mute = s.mute.includes(a[0])
                      ? s.mute.filter((x) => x !== a[0])
                      : [...s.mute, a[0]]),
                )
              "
            >
              {{ s.mute.includes(a[0]) ? "解除静默" : "静默" }}</button
            ><button @click="go(titles.indexOf(a[1]))">{{ a[1] }} →</button>
          </div>
        </section>
        <section v-if="page === 11">
          <h2>
            巡检报告<button
              class="primary"
              @click="
                act(
                  '手动巡检',
                  () =>
                    (s.report =
                      time(now) +
                      ' · ' +
                      (alarms.map((a) => a[0]).join('、') || '未发现异常')),
                  '巡检',
                )
              "
            >
              执行巡检
            </button>
          </h2>
          <p>{{ s.report || "尚未执行手动巡检" }}</p>
          <div class="line" v-for="(f, i) in faults.slice(0, 6)">
            {{ f[0]
            }}<em :class="{ red: alarms.includes(f) }">{{
              alarms.includes(f) ? "异常" : "正常"
            }}</em
            ><button @click="go(titles.indexOf(f[1]))">查看</button>
          </div>
        </section>
        <section v-if="page === 12">
          <h2>数据库实例</h2>
          <div v-for="i in [2, 3]" class="line">
            <Database />{{ names[i] }}
            <em :class="{ red: s.stopped.includes(i) }">{{
              s.stopped.includes(i) ? "离线" : "在线"
            }}</em>{{ i === 2 ? s.rows + " 篇文章" : "缓存命中率 96%"
            }}<button @click="go(4)">管理容器</button>
          </div>
          <div class="line">
            <button @click="go(13)">备份与恢复</button
            ><button
              :disabled="!s.rows || s.stopped.includes(2)"
              @click="act('模拟误删', () => (s.rows = 0))"
            >
              模拟清空文章
            </button>
          </div>
        </section>
        <section v-if="page === 13">
          <h2>
            文章库快照 · {{ s.rows }} 篇<button
              class="primary"
              :disabled="s.stopped.includes(2)"
              @click="
                act(
                  '创建本地快照',
                  () =>
                    s.backups.unshift({
                      ts: Date.now(),
                      rows: s.rows,
                      cloud: '阿里云',
                    }),
                  '备份',
                )
              "
            >
              创建快照
            </button>
          </h2>
          <div class="line" v-for="b in s.backups">
            <HardDrive />{{ b.cloud }} · {{ time(b.ts) }} · {{ b.rows }} 篇
            <button
              v-if="b.cloud === '阿里云'"
              @click="
                act(
                  '复制异地快照',
                  () =>
                    s.backups.unshift({
                      ...b,
                      cloud: '腾讯云',
                      ts: Date.now(),
                    }),
                  '备份',
                )
              "
            >
              复制到腾讯云</button
            ><button
              :disabled="s.stopped.includes(2)"
              @click="
                act(
                  '恢复 ' + b.rows + ' 篇文章',
                  () => (s.rows = b.rows),
                  '备份',
                )
              "
            >
              恢复
            </button>
          </div>
        </section>
        <section v-if="page === 14">
          <h2>
            GitOps · portfolio-web
            <em :class="{ red: s.drift }">{{
              s.drift ? "OutOfSync" : "Synced"
            }}</em>
          </h2>
          <div class="preview">
            Git 期望副本 3　/　集群实际副本 {{ s.replicas }}
          </div>
          <div class="line">
            <button @click="go(5)">手动扩缩容</button
            ><button :disabled="!s.drift" @click="scale(3)">
              同步 Git 配置
            </button>
          </div>
        </section>
        <section v-if="page === 16">
          <h2>故障复盘<button @click="modal = true">选择挑战</button></h2>
          <template v-if="s.start"
            ><h3>
              {{ faults[s.scenario][0] }} · {{ elapsed }} 秒 ·
              {{ s.end ? "已完成" : "进行中" }}
            </h3>
            <div class="buttons">
              <button @click="diagnose()">查看链路</button
              ><button class="primary" @click="download">导出复盘</button>
            </div>
            <p>推荐处理方式 · {{ faults[s.scenario][3] }}</p>
            <div
              class="event"
              v-for="l in s.logs
                .filter((l) => l.ts >= s.start && (!s.end || l.ts <= s.end))
                .reverse()"
            >
              <small>{{ time(l.ts) }}</small>{{ l.msg
              }}<button
                v-if="page && l.trace && s.traces.some((t) => t.id === l.trace)"
                @click="diagnose(l.trace)"
              >
                链路 #{{ l.trace }}
              </button>
            </div></template
          >
          <p v-else>
            当前为自由探索。选择一项故障挑战后，将记录处理耗时和修复步骤。
          </p>
        </section>
      </div>
      <button
        v-if="count && ![9, 10, 17].includes(page)"
        class="incident"
        @click="go(9)"
      >
        <TriangleAlert />{{ count }} 项告警 · {{ alarms[0][0] }} →
      </button>
      <footer>OpsPilot Lab　 /　浏览器内模拟，操作仅影响本机实验数据</footer>
    </div>
  </main>
  <div
    v-if="modal"
    class="shade front"
    @click.self="modal = false"
    @keydown.esc="modal = false"
  >
    <section role="dialog" aria-label="故障挑战">
      <h2>
        故障挑战<button aria-label="关闭" @click="modal = false"><X /></button>
      </h2>
      <p>从故障现场开始，自由排查。恢复所有服务后自动生成复盘。</p>
      <button v-for="(f, i) in faults" class="choice" @click="start(i)">
        <small>0{{ i + 1 }}</small
        >{{ f[0] }}<span>{{ "★".repeat([1, 2, 2, 3, 3, 4, 5][i]) }}</span
        ><ChevronRight />
      </button>
    </section>
  </div>
</template>
