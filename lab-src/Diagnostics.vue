<script setup lang="ts">
import { ref, computed, watch } from "vue";
import {
  Terminal,
  RefreshCw,
  ArrowUpRight,
  Activity,
  Clock3,
} from "lucide-vue-next";
import { type State, probe, log } from "./engine.ts";
import { commands, inspect } from "./diagnostics.ts";
const props = defineProps<{ state: State; focusIssue: string }>();
const selected = defineModel<number>({ required: true });
const emit = defineEmits<{ open: [string] }>();
const latest = computed(() => props.state.traces[0]);
const trace = computed(
  () => props.state.traces.find((t) => t.id === selected.value) || latest.value,
);
const index = ref(0),
  input = ref(""),
  output = ref(""),
  ran = ref("");
const span = computed(
  () => trace.value.spans[index.value] || trace.value.spans[0],
);
const previous = computed(() =>
  props.state.traces.find((t) => t.id < trace.value.id && t.issues.length),
);
function selectRow(i: number) {
  index.value = i;
  input.value = span.value.command;
  output.value = "";
  ran.value = "";
}
watch(
  trace,
  (t) => {
    let i = t.spans.findIndex(
      (a) => props.focusIssue && a.issue === props.focusIssue,
    );
    if (i < 0) i = t.spans.findIndex((a) => a.issue);
    selectRow(Math.max(0, i));
  },
  { immediate: true },
);
function run(cmd: string) {
  input.value = cmd;
  ran.value = cmd.trim();
  output.value = inspect(props.state, cmd);
  if (commands.includes(ran.value))
    log(
      props.state,
      "核查 #" + trace.value.id + " · " + ran.value,
      "诊断",
      trace.value.id,
    );
}
const stamp = (ts: number) =>
  new Date(ts).toLocaleTimeString("zh-CN", { hour12: false });
</script>
<template>
  <section class="diag">
    <div class="toolbar">
      <Activity /> <strong>并行健康探测</strong>
      <select aria-label="诊断快照" v-model="selected">
        <option v-for="t in state.traces" :value="t.id">
          #{{ t.id }} · {{ stamp(t.ts) }} ·
          {{ t.issues.length ? t.issues.length + " 异常" : "通过" }}
        </option>
      </select>
      <button class="primary" @click="selected = probe(state)">
        <RefreshCw />重新探测
      </button>
    </div>
    <p v-if="latest.id !== trace.id" class="banner">
      正在查看历史快照，最新探测{{
        latest.issues.length
          ? "仍有 " + latest.issues.length + " 项异常"
          : "已通过"
      }}。<button @click="selected = latest.id">查看最新</button>
    </p>
    <p v-else-if="previous && !trace.issues.length" class="banner">
      全部通过 · 上次异常 #{{ previous.id }} 用时
      {{ previous.duration }} ms，本次 {{ trace.duration }} ms<button
        @click="selected = previous.id"
      >
        对比故障现场
      </button>
    </p>
    <div class="water">
      <div class="ruler">
        <small>服务 / 检查项</small>
        <div>
          <small v-for="x in [0, 1, 2, 3, 4]">{{
            Math.round((trace.duration * x) / 4)
          }}</small>
        </div>
        <small>ms</small>
      </div>
      <button
        v-for="(a, i) in trace.spans"
        :class="{ fault: !!a.issue, chosen: i === index }"
        :aria-pressed="i === index"
        @click="selectRow(i)"
      >
        <span
          >{{ a.service }}<small>{{ a.issue || a.label }}</small></span
        >
        <span class="track"
          ><i
            :style="{
              left: (100 * a.start) / trace.duration + '%',
              width: (100 * a.duration) / trace.duration + '%',
            }"
          ></i
        ></span>
        <b>{{ a.duration }}</b>
      </button>
    </div>
    <div class="bottomrow">
      <Clock3 />总耗时 {{ trace.duration }} ms
      <small>并行执行，含调度开销</small
      ><button @click="emit('open', '统一日志')">
        关联日志 <ArrowUpRight />
      </button>
    </div>
  </section>
  <div class="evidence">
    <section>
      <h2>
        现场证据
        <em :class="{ red: span.issue }">{{ span.issue ? "异常" : "通过" }}</em>
      </h2>
      <b>{{ span.service }} · {{ span.label }}</b>
      <p>{{ span.detail }}</p>
      <pre>{{ span.output }}</pre>
      <button @click="emit('open', span.page)">
        前往{{ span.page }} <ArrowUpRight />
      </button>
    </section>
    <section class="shell">
      <h2><Terminal /> 模拟终端 <small>读取当前状态</small></h2>
      <div class="chips">
        <button v-for="cmd in commands.slice(0, -1)" @click="run(cmd)">
          {{ cmd }}
        </button>
      </div>
      <form @submit.prevent="run(input)">
        <span>$</span
        ><input
          aria-label="模拟命令"
          autocomplete="off"
          v-model="input"
        /><button>运行</button>
      </form>
      <pre aria-live="polite"
        >{{ ran ? "$ " + ran + "\n" : ""
        }}{{ output || "选择命令或输入 help，仅在浏览器内模拟。" }}</pre>
    </section>
  </div>
</template>
<style scoped>
.diag {
  padding-bottom: 10px;
}
.toolbar,
.bottomrow,
.chips,
form {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.toolbar {
  margin-bottom: 16px;
}
.toolbar select,
.bottomrow button,
.shell small {
  margin-left: auto;
}
.toolbar > svg,
.bottomrow > svg {
  color: #058577;
}
.water button,
.ruler {
  display: grid;
  grid-template-columns: 160px 1fr 52px;
  align-items: center;
  gap: 14px;
  width: 100%;
  text-align: left;
  border: 0;
  padding: 7px 12px;
}
.water button {
  border-top: 1px solid #edf2f8;
  border-radius: 0;
  --bar: #0ca791;
}
.water button.chosen {
  background: #eff7ff;
  box-shadow: inset 3px 0 #2578d9;
}
.water button.fault {
  --bar: #ed724b;
}
.water button.fault small {
  color: #bf4926;
}
.water button small {
  display: block;
}
.water b,
.ruler > small:last-child {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.track {
  position: relative;
  display: block;
  height: 38px;
  background: repeating-linear-gradient(
    90deg,
    #dfe8ee 0 1px,
    transparent 1px 25%
  );
  border-right: 1px solid #dfe8ee;
}
.track i {
  position: absolute;
  top: 12px;
  height: 13px;
  background: var(--bar);
  border-radius: 4px;
}
.ruler div {
  display: flex;
  justify-content: space-between;
}
.bottomrow {
  padding: 12px 0 2px;
}
.evidence {
  display: grid;
  grid-template-columns: 2fr 3fr;
  gap: 16px;
  min-width: 0;
}
pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font:
    12px/1.6 Consolas,
    monospace;
  padding: 12px;
  border-radius: 6px;
  background: #f2f6fa;
}
.evidence p {
  margin: 8px 0;
  overflow-wrap: anywhere;
}
.shell {
  background: #10263e;
  color: white;
}
.shell h2 {
  justify-content: flex-start;
}
.shell small {
  color: #98b2c9;
}
.shell pre {
  background: none;
  color: #9ce5d8;
  margin: 10px 0 0;
  padding: 0;
}
.shell button {
  color: #d4e7fa;
  border-color: #37536c;
  background: #1a3856;
  font:
    12px Consolas,
    monospace;
  padding: 7px;
}
.shell button:hover {
  background: #245076;
}
.shell form {
  background: #091c30;
  padding: 6px 10px;
  color: #62e2c2;
  margin-top: 16px;
  border-radius: 8px;
}
.shell input {
  min-width: 0;
  flex: 1;
  background: none;
  border: 0;
  font-family: Consolas, monospace;
  color: white;
}
@media (max-width: 850px) {
  .evidence {
    grid-template-columns: 100%;
  }
  .water button,
  .ruler {
    grid-template-columns: 106px 1fr 30px;
    gap: 5px;
    padding: 6px;
  }
  .water small {
    font-size: 10px;
  }
  .toolbar select {
    margin: 0;
    max-width: 100%;
  }
  .toolbar strong {
    flex: 1;
  }
  .toolbar {
    gap: 6px;
  }
  .toolbar select {
    order: 3;
    width: 100%;
  }
  .bottomrow {
    gap: 5px;
  }
  .bottomrow small {
    display: none;
  }
}
</style>
