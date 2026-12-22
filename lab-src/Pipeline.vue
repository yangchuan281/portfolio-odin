<script setup lang="ts">
import { ref, computed, watch } from "vue";
import {
  GitBranch,
  Play,
  CheckCircle2,
  Box,
  CloudUpload,
  FlaskConical,
  Boxes,
  LoaderCircle,
  XCircle,
} from "lucide-vue-next";
import { type State, stages, launch, cancel } from "./engine.ts";
const props = defineProps<{ s: State }>();
defineEmits<{ go: [number] }>();
const mode = ref(-1),
  selected = ref(0);
const current = computed(() => props.s.builds[0]);
const run = computed(
  () =>
    props.s.builds.find((b) => b.number === selected.value) || current.value,
);
const icons = [FlaskConical, Box, CloudUpload, Boxes];
const details = [
  "test /health",
  "linux/amd64",
  "registry.local",
  "K3s · green",
];
function start(fail: number) {
  if (launch(props.s, fail)) {
    selected.value = 0;
    mode.value = -1;
  }
}
function status(i: number) {
  return i < props.s.build
    ? "通过"
    : i > props.s.build
      ? "等待"
      : props.s.buildTime
        ? "运行中"
        : current.value?.status || "等待";
}
watch(
  () => props.s.buildNumber,
  () => (selected.value = 0),
);
</script>
<template>
  <section class="pipeline">
    <h2>
      <GitBranch /> portfolio-web
      <small
        >main　/　目标 v2.5.{{
          s.buildTime ? current?.version : s.release + 1
        }}</small
      >
    </h2>
    <div class="actions">
      <select v-model="mode" :disabled="!!s.buildTime" aria-label="构建场景">
        <option :value="-1">正常构建</option>
        <option v-for="(step, i) in stages" :value="i">
          模拟{{ step }}失败
        </option>
      </select>
      <button
        class="primary"
        :disabled="!!s.buildTime || !!s.weight"
        @click="start(mode)"
      >
        <Play />运行流水线
      </button>
      <button v-if="s.buildTime" @click="cancel(s)">取消运行</button>
      <button
        v-if="current?.status === '失败'"
        :disabled="!!s.weight"
        @click="start(-1)"
      >
        正常重试
      </button>
      <button @click="$emit('go', 7)">灰度发布 →</button>
    </div>
    <div class="rail">
      <article v-for="(step, i) in stages" :data-status="status(i)">
        <component :is="icons[i]" /><b>{{ step }}</b
        ><small>{{ details[i] }}</small>
        <span
          ><LoaderCircle
            v-if="status(i) === '运行中'"
            class="spin"
          /><CheckCircle2 v-if="status(i) === '通过'" /><XCircle
            v-if="status(i) === '失败'"
          />{{ status(i) }}</span
        >
      </article>
    </div>
    <div v-if="s.weight" class="banner warn">
      绿色环境正在承载 {{ s.weight }}% 流量，部署前请先切回蓝色。
    </div>
    <div v-else-if="s.link" class="banner warn">
      跨云隧道中断，部署检查将失败。<button @click="$emit('go', 1)">
        检查拓扑
      </button>
    </div>
    <div v-else class="banner">
      当前绿色版本 v2.5.{{ s.release }} ·
      构建成功只更新备用环境，流量仍由蓝色承载。
    </div>
  </section>
  <section>
    <h2>
      执行日志
      <select v-if="current" v-model="selected" aria-label="构建历史">
        <option :value="0">最近一次</option>
        <option v-for="b in s.builds" :value="b.number">
          #{{ b.number }} · {{ b.status }}
        </option>
      </select>
    </h2>
    <div class="output">
      <template v-if="run"
        ><strong
          >#{{ run.number }}　portfolio-web:v2.5.{{ run.version }}　{{
            run.status
          }}</strong
        >
        <div v-for="e in run.events" :class="{ fail: e.text.includes('失败') }">
          <time>{{
            new Date(e.time).toLocaleTimeString("zh-CN", { hour12: false })
          }}</time>
          {{ e.text }}
        </div></template
      ><span v-else>$ 选择构建场景后运行流水线，逐步查看执行结果。</span>
    </div>
  </section>
</template>
<style scoped>
.pipeline h2 {
  justify-content: flex-start;
}
.actions,
.rail {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.actions button:last-child {
  margin-left: auto;
}
.rail {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 24px;
  margin: 26px 0;
}
article {
  display: grid;
  position: relative;
  gap: 7px;
  border: 1px solid #dce5ed;
  padding: 18px;
  border-radius: 12px;
  background: #f7fafc;
  min-width: 0;
  color: #62788e;
}
article:not(:last-child):after {
  content: "→";
  position: absolute;
  top: 42%;
  right: -22px;
  font-size: 19px;
}
article span {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 12px;
}
article[data-status="通过"] {
  color: #087e69;
  background: #effbf8;
  border-color: #a1dfd4;
}
article[data-status="失败"] {
  color: #bf4b29;
  background: #fff4ee;
  border-color: #ffa977;
}
article[data-status="运行中"] {
  color: #126edc;
  background: #edf6ff;
  border-color: #70bafa;
}
.spin {
  animation: rotate 1s linear infinite;
}
@keyframes rotate {
  to {
    transform: rotate(360deg);
  }
}
.output {
  background: #10243b;
  padding: 20px;
  color: #9aebd7;
  border-radius: 10px;
  font:
    13px/2 Consolas,
    monospace;
  overflow-wrap: anywhere;
}
.output time {
  color: #98aec5;
  margin-right: 12px;
}
.fail {
  color: #ffa783;
}
.output strong {
  color: white;
}
@media (max-width: 800px) {
  .rail {
    grid-template-columns: 1fr;
    gap: 12px;
  }
  article {
    grid-template-columns: auto 1fr auto;
    align-items: center;
    padding: 12px;
  }
  article small {
    grid-column: 2;
  }
  article span {
    grid-column: 3;
    grid-row: 1/3;
  }
  article:not(:last-child):after {
    display: none;
  }
  .actions button:last-child {
    margin: 0;
  }
}
</style>
