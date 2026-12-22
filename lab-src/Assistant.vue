<script setup lang="ts">
import { ref, computed, watch, nextTick } from "vue";
import { Bot, Send, ArrowUpRight, Trash2 } from "lucide-vue-next";
import { type State, alerts, metrics } from "./engine.ts";
import { reply, plan } from "./assistant.ts";
const props = defineProps<{ s: State; values: number[]; titles: string[] }>();
const emit = defineEmits<{
  go: [number];
  diagnose: [number, string];
  confirm: [string, string, () => void];
}>();
const query = ref(""),
  thread = ref<HTMLElement>();
const active = computed(() => alerts(props.s));
const repair = computed(() => plan(props.s, props.s.chat.at(-1)?.issue || ""));
function ask(q: string) {
  if (!q.trim()) return;
  reply(props.s, q.trim(), props.values);
  query.value = "";
}
function confirm() {
  const job = repair.value;
  if (job)
    emit(
      "confirm",
      "确认模拟修复",
      job.label + "。仅更改本次实验，操作将记入审计。",
      () => {
        job.execute();
        reply(
          props.s,
          "重新检查当前故障",
          metrics(props.s, Math.floor(Date.now() / 2000)),
        );
      },
    );
}
watch(
  () => props.s.chat.at(-1),
  async () => {
    await nextTick();
    if (thread.value) thread.value.scrollTop = thread.value.scrollHeight;
  },
  { immediate: true },
);
</script>
<template>
  <section class="assistant">
    <h2>
      <Bot />OpsPilot 助手 <small>本地规则模拟 · 最近 30 轮</small
      ><button @click="s.chat = []" aria-label="清空对话"><Trash2 /></button>
    </h2>
    <div class="thread" ref="thread" aria-live="polite">
      <div class="response" v-if="!s.chat.length">
        当前有
        {{
          active.length
        }}
        项活跃告警。你可以询问故障原因、查看构建结果，或生成实验总结。
        <div class="chips">
          <button v-for="a in active" @click="ask(a[0] + ' 怎么修复？')">
            {{ a[0] }}
          </button>
        </div>
      </div>
      <template v-for="(m, i) in s.chat"
        ><div class="user">{{ m.q }}</div>
        <div class="response">
          <small
            >OpsPilot · {{ new Date(m.ts).toLocaleTimeString("zh-CN") }}</small
          >
          <div>{{ m.text }}</div>
          <div class="chips">
            <button @click="emit('go', m.page)">
              {{ titles[m.page] }} <ArrowUpRight />
            </button>
            <button
              v-if="m.trace && s.traces.some((t) => t.id === m.trace)"
              @click="emit('diagnose', m.trace, m.issue || '')"
            >
              证据 #{{ m.trace }}
            </button>
            <button
              class="primary"
              v-if="i === s.chat.length - 1 && repair"
              @click="confirm"
            >
              模拟修复
            </button>
          </div>
        </div>
      </template>
    </div>
    <div class="chips">
      <button
        v-for="q in [
          '故障原因',
          '内存使用率',
          '容器状态',
          '跨云网络',
          '构建结果',
          '发布流量',
          '实验总结',
        ]"
        @click="ask(q)"
      >
        {{ q }}
      </button>
    </div>
    <form @submit.prevent="ask(query)">
      <input
        v-model="query"
        aria-label="运维问题"
        maxlength="200"
        placeholder="比如：为什么出现 502？"
      /><button class="primary" :disabled="!query.trim()"><Send />发送</button>
    </form>
  </section>
</template>
<style scoped>
h2 {
  justify-content: flex-start;
}
h2 button {
  margin-left: auto;
}
.thread {
  height: clamp(260px, 48vh, 680px);
  overflow: auto;
  border-block: 1px solid #e2e9ef;
  padding: 16px 0;
}
.response,
.user {
  max-width: 90%;
  background: #f0f5fa;
  padding: 15px;
  border-radius: 0 14px 14px 14px;
  line-height: 1.8;
  width: fit-content;
  overflow-wrap: anywhere;
}
.user {
  margin: 14px 0 14px auto;
  background: #0b766e;
  color: white;
  border-radius: 14px 0 14px 14px;
}
.chips,
form {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}
.chips:empty {
  display: none;
}
.chips button {
  padding: 5px 10px;
  font-size: 12px;
}
input {
  flex: 1;
  min-width: 0;
  padding: 12px;
}
</style>
