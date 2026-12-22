<script setup lang="ts">
import { ref, computed, watch, toRef } from "vue";
import {
  Radar,
  Clock3,
  ShieldCheck,
  ArrowRight,
  Check,
  History,
} from "lucide-vue-next";
import {
  initIT,
  scan,
  next,
  remaining,
  clock,
  phases,
  type IT,
} from "./model.ts";
const props = defineProps<{ storage: string }>();
const emit = defineEmits<{ unavailable: [] }>();
function initial() {
  try {
    const data = localStorage.getItem(props.storage);
    if (data) return JSON.parse(data) as IT;
  } catch {
    emit("unavailable");
  }
  const s = initIT();
  scan(s);
  return s;
}
const state = ref(initial()),
  selected = toRef(state.value, "selected", 42),
  owner = ref("林工"),
  notice = ref("选择工单开始处理，或调整阈值后重新巡检。"),
  filter = ref("全部");
const s = computed(() => state.value);
watch(
  state,
  () => {
    try {
      localStorage.setItem(props.storage, JSON.stringify(s.value));
    } catch {
      emit("unavailable");
    }
  },
  { deep: true },
);
const list = computed(() =>
  s.value.tickets.filter(
    (t) =>
      filter.value === "全部" ||
      (filter.value === "已关闭" ? t.step === 4 : t.step < 4),
  ),
);
const current = computed(
  () => list.value.find((t) => t.id === selected.value) || list.value[0],
);
const live = computed(() => s.value.tickets.filter((t) => t.step < 4));
const asset = computed(() => s.value.assets[current.value.asset]);
function inspect() {
  const n = scan(s.value);
  notice.value = n
    ? "发现 " + n + " 个新风险，已自动生成工单。"
    : "无新增风险，已关联的证书不会重复建单。";
  if (n) {
    filter.value = "全部";
    selected.value = s.value.tickets.at(-1)!.id;
  }
}
function progress() {
  const t = current.value;
  next(s.value, t, owner.value);
  notice.value = "#" + t.id + " · " + t.events[0].msg;
}
</script>
<template>
  <div class="stats">
    <div
      v-for="[name, value] in [
        ['证书资产', s.assets.length],
        ['未恢复告警', s.tickets.filter((t) => t.step < 3).length],
        ['未关闭工单', live.length],
        ['处理超时', live.filter((t) => remaining(s, t) < 0).length],
      ]"
    >
      <small>{{ name }}</small><strong>{{ value }}</strong>
    </div>
  </div>
  <section class="tools">
    <b><Radar />证书巡检</b
    ><label
      >到期阈值
      <select aria-label="到期阈值" v-model="s.threshold">
        <option v-for="d in [3, 7, 14, 30]" :value="d">{{ d }} 天</option>
      </select></label
    ><button @click="inspect">运行巡检</button>
    <b class="push"><Clock3 />{{ clock(s.minute) }}</b
    ><button
      @click="
        s.minute += 15;
        notice = '模拟时钟已前进 15 分钟，工单时限同步更新。';
      "
    >
      +15 分钟
    </button>
    <p role="status">{{ notice }}</p>
  </section>
  <div class="split">
    <section class="queue">
      <h2>
        工单队列
        <select aria-label="工单筛选" v-model="filter">
          <option v-for="f in ['全部', '未关闭', '已关闭']">{{ f }}</option>
        </select>
      </h2>
      <button
        class="item"
        v-for="t in list"
        :class="{ picked: t === current }"
        @click="selected = t.id"
      >
        <span
          ><small>#0{{ t.id }} · {{ s.assets[t.asset].team }}</small
          ><b>{{ s.assets[t.asset].host }}</b></span
        >
        <span
          ><em :class="{ ok: t.step === 4 }">{{ phases[t.step] }}</em
          ><small :class="{ danger: remaining(s, t) < 0 }">{{
            t.step === 4
              ? remaining(s, t) < 0
                ? "超时关闭"
                : "按时关闭"
              : remaining(s, t) < 0
                ? "超时 " + -remaining(s, t) + " 分钟"
                : "剩余 " + remaining(s, t) + " 分钟"
          }}</small></span
        >
      </button>
      <p v-if="!list.length">当前筛选下暂无工单。</p>
    </section>
    <section v-if="current" class="detail">
      <h2>
        <ShieldCheck />证书到期处理
        <small class="push">INC-0{{ current.id }}</small>
      </h2>
      <h3>{{ asset.host }}:{{ asset.port }}</h3>
      <p>
        {{ asset.team }}　·　证书剩余 {{ asset.days }} 天　·　SLA
        {{ current.deadline }} 分钟
      </p>
      <div class="steps">
        <span v-for="(phase, i) in phases" :class="{ done: current.step >= i }"
          ><i
            ><Check v-if="current.step > i" /><template v-else>{{
              i + 1
            }}</template></i
          >{{ phase }}</span
        >
      </div>
      <div class="action">
        <div>
          <b>{{
            [
              "选择工程师接单",
              "证书即将到期，请续期",
              "新证书已安装，等待复检",
              "告警已恢复，可关闭工单",
              "工单已关闭",
            ][current.step]
          }}</b>
          <p v-if="current.owner">处理人 · {{ current.owner }}</p>
        </div>
        <select v-if="!current.step" v-model="owner" aria-label="处理人">
          <option>林工</option>
          <option>陈工</option>
        </select>
        <button v-if="current.step < 4" class="primary" @click="progress">
          {{ ["接单", "续期证书", "执行复检", "关闭工单"][current.step]
          }}<ArrowRight />
        </button>
      </div>
      <h4><History />处理记录</h4>
      <div v-for="e in current.events" class="record">
        <small>{{ clock(e.time) }}</small>{{ e.msg }}
      </div>
    </section>
    <section v-else class="detail">选择其他筛选条件查看工单。</section>
  </div>
</template>
