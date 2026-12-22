<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from "vue";
import {
  Maximize2,
  Minimize2,
  Radio,
  ArrowUpRight,
  Server,
  Cloud,
  Activity,
  Boxes,
  Database,
  Globe,
  Layers,
  Waypoints,
} from "lucide-vue-next";
import { type State, alerts } from "./engine.ts";
const props = defineProps<{
  s: State;
  series: number[][];
  ready: number;
  success: number;
  wall: boolean;
  now: number;
}>();
const emit = defineEmits<{
  go: [number];
  fix: [];
  diagnose: [];
  host: [number];
}>();
const expanded = ref(false),
  selected = ref(0);
function escape(e: KeyboardEvent) {
  if (e.key === "Escape") expanded.value = false;
}
onMounted(() => window.addEventListener("keydown", escape));
onUnmounted(() => window.removeEventListener("keydown", escape));
const issues = computed(() => alerts(props.s));
const current = computed(() => props.series.at(-1)!);
const nodes = computed(() => {
  const s = props.s;
  return [
    {
      name: "公网入口",
      text: "portfolio-web",
      icon: Globe,
      info: "蓝色 " + (100 - s.weight) + "% · 绿色 " + s.weight + "%",
      bad: s.stopped.includes(0) || (s.bad && !!s.weight),
      page: 7,
      link: "灰度发布",
    },
    {
      name: "阿里云",
      text: "aliyun-server",
      icon: Server,
      info: "控制节点 · 内存 " + current.value[1] + "%",
      bad: s.ram,
      page: 2,
      link: "主机详情",
    },
    {
      name: "腾讯云",
      text: "tencent-worker",
      icon: Cloud,
      info: s.link ? "网络不可达" : "工作节点 · 内存 48%",
      bad: s.link,
      page: 2,
      link: "主机详情",
    },
    {
      name: "K3s 集群",
      text: props.ready + " / " + s.replicas + " Pod 就绪",
      icon: Boxes,
      info: s.pod
        ? "镜像拉取异常"
        : s.drift
          ? "Git 配置漂移"
          : "跨云 Deployment",
      bad: props.ready !== s.replicas,
      page: 5,
      link: "集群管理",
    },
    {
      name: "API 服务",
      text: "portfolio-api",
      icon: Layers,
      info: s.stopped.includes(1)
        ? "容器已退出"
        : "P95 " + current.value[2] + " ms",
      bad: s.stopped.includes(1),
      page: 4,
      link: "容器管理",
    },
    {
      name: "数据层",
      text: "PostgreSQL / Redis",
      icon: Database,
      info: s.rows + " 篇文章 · " + s.backups.length + " 个快照",
      bad: !s.rows || [2, 3].some((n) => s.stopped.includes(n)),
      page: 12,
      link: "数据库",
    },
  ];
});
const node = computed(() => nodes.value[selected.value]);
const edges = [
  [0, 1, "M500 68 V97 H192 V156"],
  [0, 2, "M500 68 V97 H808 V156"],
  [1, 2, "M192 171 H808"],
  [1, 3, "M192 171 V314"],
  [2, 3, "M808 171 V245 H192 V314"],
  [3, 4, "M192 314 H500"],
  [4, 5, "M500 314 H808"],
] as const;
function broken(a: number, b: number) {
  return nodes.value[a].bad || nodes.value[b].bad;
}
const stats = computed(
  () =>
    [
      ["可用性", props.success.toFixed(2) + "%", 1],
      ["请求错误率", current.value[3] + "%", 3],
      ["在线节点", props.s.link ? "1 / 2" : "2 / 2", 2],
      ["活跃告警", issues.value.length, 9],
    ] as const,
);
function line(i: number) {
  const data = props.series.map((a) => a[i]);
  const max = i === 2 ? Math.max(300, ...data) : 100;
  return data.map((n, j) => j * 10 + "," + (94 - (n / max) * 88)).join(" ");
}
function jump(i: number) {
  expanded.value = false;
  emit("go", i);
}
</script>
<template>
  <section class="board" :class="{ expanded }">
    <div class="heading">
      <Radio /><strong>{{ wall ? "全局运维大屏" : "跨云服务拓扑" }}</strong
      ><span class="live"
        >● 本地仿真 ·
        {{ new Date(now).toLocaleTimeString("zh-CN", { hour12: false }) }}</span
      >
      <button @click="expanded = !expanded">
        <component :is="expanded ? Minimize2 : Maximize2" />{{
          expanded ? "退出大屏" : "沉浸模式"
        }}
      </button>
    </div>
    <div class="stats" v-if="wall">
      <button
        v-for="([k, v, target], i) in stats"
        @click="jump(target)"
        :class="{
          fault: [success < 99.9, current[3] > 2, s.link, issues.length][i],
        }"
      >
        <small>{{ k }}<ArrowUpRight /></small><b>{{ v }}</b>
      </button>
    </div>
    <div class="boardgrid">
      <div class="canvas">
        <svg
          class="links"
          viewBox="0 0 1000 390"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <g v-for="[a, b, d] in edges" :class="{ broken: broken(a, b) }">
            <path :d="d" />
            <path :d="d" class="flow" />
          </g>
        </svg>
        <button
          v-for="(n, i) in nodes"
          class="point"
          :class="{ fault: n.bad, picked: i === selected }"
          :aria-pressed="i === selected"
          @click="selected = i"
        >
          <component :is="n.icon" /><b>{{ n.name }}</b
          ><small>{{ n.text }}</small>
        </button>
        <button class="tunnel" :class="{ fault: s.link }" @click="selected = 2">
          WireGuard · {{ s.link ? "中断" : "28 ms" }}
        </button>
      </div>
      <div class="detail">
        <h2>
          <Waypoints /> {{ node.name }}
          <em :class="{ red: node.bad }">{{ node.bad ? "异常" : "正常" }}</em>
        </h2>
        <p>{{ node.text }}</p>
        <strong>{{ node.info }}</strong>
        <div class="actions">
          <button
            @click="
              node.page === 2 ? emit('host', selected - 1) : jump(node.page)
            "
          >
            {{ node.link }} <ArrowUpRight />
          </button>
          <button @click="emit('diagnose')">故障诊断</button>
        </div>
        <div class="slo">
          SLO 99.9% · 最近 80 秒<br />错误预算剩余
          {{ Math.max(0, (success - 99.9) * 1000).toFixed(1) }}%
          <div class="budget">
            <i
              :style="{ width: Math.max(0, (success - 99.9) * 1000) + '%' }"
            ></i>
          </div>
        </div>
        <button v-if="s.link" @click="emit('fix')">重建跨云隧道</button>
        <button v-else-if="!wall" @click="jump(18)">查看全局大屏</button>
        <button v-else @click="jump(10)">询问智能助手</button>
      </div>
    </div>
    <div class="lower" v-if="wall">
      <div class="graph">
        <h2><Activity />资源与延迟</h2>
        <svg viewBox="0 0 400 100" preserveAspectRatio="none">
          <path
            v-for="y in [10, 35, 60, 85]"
            :d="'M0 ' + y + ' H400'"
            stroke="#24435e"
            stroke-dasharray="3 4"
          />
          <polyline
            v-for="(color, i) in ['#48dcca', '#619efa', '#c299ff']"
            :points="line(i)"
            :stroke="color"
            fill="none"
            stroke-width="2"
            vector-effect="non-scaling-stroke"
          />
        </svg>
        <div class="legend2">
          <span>CPU {{ current[0] }}%</span><span>内存 {{ current[1] }}%</span
          ><span>P95 {{ current[2] }} ms</span>
        </div>
      </div>
      <div class="events">
        <h2>
          系统动态<button @click="jump(8)">日志 <ArrowUpRight /></button>
        </h2>
        <div v-for="e in s.logs.slice(0, 4)">
          <small>{{
            new Date(e.ts).toLocaleTimeString("zh-CN", { hour12: false })
          }}</small>{{ e.msg }}
        </div>
      </div>
    </div>
  </section>
</template>
<style scoped>
.board {
  --mint: #58e2c6;
  --edge: #25455e;
  background: linear-gradient(140deg, #102b45, #091b31 65%);
  color: #e4f4ff;
  container-type: inline-size;
  border: 0;
}
.expanded {
  position: fixed;
  inset: 0;
  z-index: 12;
  overflow: auto;
  border-radius: 0;
  padding: 2vw 4vw;
}
.board button {
  background: #123552;
  color: #c4dff3;
  border: 1px solid #315475;
  font-size: 12px;
}
.board button:hover {
  border-color: var(--mint);
  color: white;
}
.heading,
.actions,
.legend2 {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.heading {
  margin-bottom: 18px;
  font-size: 17px;
}
.heading button {
  margin-left: auto;
}
.live {
  font:
    12px Consolas,
    monospace;
  color: var(--mint);
}
.board small,
.board p {
  color: #92b2cd;
}
.board h2 {
  font-size: 15px;
}
.stats,
.boardgrid,
.lower {
  display: grid;
  gap: 14px;
}
.stats {
  grid-template-columns: repeat(4, 1fr);
  margin-bottom: 14px;
}
.stats button,
.detail,
.graph,
.events {
  padding: 16px;
  border: 1px solid var(--edge);
  background: #112d47;
  border-radius: 10px;
  display: block;
  min-width: 0;
  text-align: left;
}
.stats small {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.stats b {
  color: var(--mint);
  font-size: clamp(21px, 2.6vw, 38px);
  font-variant-numeric: tabular-nums;
}
.boardgrid {
  grid-template-columns: minmax(0, 1fr) 245px;
}
.canvas {
  background:
    radial-gradient(circle, #29516b 1px, transparent 1px) 0 0/18px 18px,
    radial-gradient(ellipse, #123d56, #0b2138 78%);
  position: relative;
  min-height: 390px;
  border-radius: 12px;
  border: 1px solid var(--edge);
}
.links {
  position: absolute;
  width: 100%;
  height: 100%;
  inset: 0;
  fill: none;
  stroke: #287486;
  stroke-width: 2;
}
.flow {
  stroke: var(--mint);
  stroke-dasharray: 11 57;
  animation: travel 2.3s linear infinite;
}
@keyframes travel {
  to {
    stroke-dashoffset: -136;
  }
}
.broken path {
  stroke: #ff9774;
  stroke-dasharray: 6 6;
}
.broken .flow {
  display: none;
}
.point,
.tunnel {
  position: absolute;
  left: 50%;
  transform: translate(-50%, -50%);
  top: 14%;
  height: 74px;
}
.point {
  width: 27%;
  max-width: 200px;
  flex-wrap: wrap;
  gap: 4px;
  align-content: center;
  justify-content: center;
  padding: 4px;
}
.point small {
  width: 100%;
  font-size: 11px;
}
.point svg {
  color: var(--mint);
}
.point:nth-of-type(2),
.point:nth-of-type(3) {
  top: 44%;
}
.point:nth-of-type(n + 4) {
  top: 80.5%;
}
.point:nth-of-type(2),
.point:nth-of-type(4) {
  left: 19.2%;
}
.point:nth-of-type(3),
.point:nth-of-type(6) {
  left: 80.8%;
}
.board .picked {
  border-color: var(--mint);
  box-shadow: 0 0 24px #46d5c028;
}
.board .tunnel {
  top: 44%;
  height: auto;
  color: var(--mint);
  border-radius: 18px;
  white-space: nowrap;
  font-size: 11px;
}
.board .fault,
.board .fault b,
.board .fault svg {
  color: #ffac89;
  border-color: #be694c;
  background: #412e36;
}
.detail {
  display: flex;
  flex-direction: column;
  gap: 13px;
}
.detail h2 {
  justify-content: flex-start;
}
.detail em {
  margin-left: auto;
}
.actions button,
.detail > button {
  justify-content: center;
  flex: 1;
  white-space: nowrap;
  padding: 8px;
}
.detail > button {
  flex: none;
}
.slo {
  margin-top: auto;
  font-size: 12px;
  color: #a7c3de;
  border-top: 1px solid var(--edge);
  padding-top: 16px;
}
.budget {
  height: 5px;
  background: #294964;
  margin-top: 10px;
  border-radius: 4px;
  overflow: hidden;
}
.budget i {
  display: block;
  height: 100%;
  background: var(--mint);
}
.lower {
  margin-top: 14px;
  grid-template-columns: 1fr 1fr;
}
.graph > svg {
  width: 100%;
  height: 94px;
}
.events div {
  display: flex;
  gap: 12px;
  padding: 6px 0;
  font-size: 12px;
  overflow-wrap: anywhere;
}
.legend2 {
  color: var(--mint);
  font-size: 12px;
  justify-content: space-between;
}
.legend2 span:nth-child(2) {
  color: #80b2ff;
}
.legend2 span:last-child {
  color: #c299ff;
}
@container (max-width:800px) {
  .boardgrid,
  .lower {
    grid-template-columns: 100%;
  }
  .detail h2 {
    margin: 0;
  }
  .stats {
    grid-template-columns: 1fr 1fr;
  }
  .heading .live {
    order: 3;
    width: 100%;
  }
  .stats button {
    padding: 10px;
  }
}
@container (max-width:500px) {
  .point small {
    font-size: 10px;
    overflow-wrap: anywhere;
  }
  .point {
    width: 30%;
    font-size: 11px !important;
  }
  .point svg {
    display: none;
  }
  .board .tunnel {
    width: 29%;
    white-space: normal;
    font-size: 10px;
    padding: 4px;
    justify-content: center;
  }
  .heading {
    font-size: 14px;
  }
  .heading button {
    padding: 6px;
  }
  .canvas {
    min-height: 355px;
  }
  .legend2 {
    font-size: 10px;
    gap: 4px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .flow {
    animation: none;
  }
}
.graph h2 {
  justify-content: flex-start;
}
.expanded {
  overscroll-behavior: contain;
}
@media (min-width: 980px) and (max-height: 940px) {
  .expanded {
    padding: 14px 3vw;
  }
  .expanded .heading,
  .expanded .stats {
    margin-bottom: 10px;
  }
  .expanded .stats button {
    padding: 8px 16px;
  }
  .expanded .stats b {
    font-size: 26px;
  }
  .expanded .canvas {
    min-height: clamp(310px, 44vh, 400px);
  }
  .expanded .point {
    height: 62px;
  }
  .expanded .detail {
    gap: 8px;
    padding: 12px;
  }
  .expanded .detail h2,
  .expanded .lower h2 {
    margin: 0;
  }
  .expanded .events,
  .expanded .graph {
    padding: 9px 14px;
  }
  .expanded .events div {
    padding: 3px 0;
    white-space: nowrap;
    overflow: hidden;
  }
  .expanded .graph > svg {
    height: clamp(64px, 10vh, 92px);
  }
  .expanded .lower {
    margin-top: 10px;
  }
}
@media (min-width: 980px) {
  .expanded .canvas {
    min-height: max(390px, calc(100dvh - 510px));
  }
}
@media (min-width: 980px) and (max-height: 940px) {
  .expanded .canvas {
    min-height: max(310px, calc(100dvh - 358px));
  }
}
</style>
