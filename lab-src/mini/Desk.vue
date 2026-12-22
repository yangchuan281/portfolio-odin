<script setup lang="ts">
import { ref, computed, watch, nextTick, toRef } from "vue";
import {
  Send,
  UserRound,
  Headphones,
  Star,
  MessagesSquare,
} from "lucide-vue-next";
import {
  initChat,
  action,
  send,
  waiting,
  topics,
  statuses,
  type Chat,
} from "./model.ts";
const props = defineProps<{ storage: string }>();
const emit = defineEmits<{ unavailable: [] }>();
function read() {
  try {
    const data = localStorage.getItem(props.storage);
    if (data) return JSON.parse(data) as Chat;
  } catch {
    emit("unavailable");
  }
  return initChat();
}
const chat = ref(read()),
  idx = toRef(chat.value, "idx", 0),
  agent = toRef(chat.value, "agent", false),
  draft = ref(""),
  feed = ref<HTMLElement>();
const room = computed(() => chat.value.rooms[idx.value]),
  topic = computed(() => topics[idx.value]);
const pos = computed(() => waiting(chat.value).indexOf(room.value) + 1);
const role = computed(() => (agent.value ? "客服" : "员工"));
function act(event: string, n = 0) {
  action(chat.value, idx.value, event, n);
}
function submit() {
  send(chat.value, idx.value, role.value, draft.value);
  draft.value = "";
}
watch([idx, agent], () => (draft.value = ""));
watch(
  chat,
  () => {
    try {
      localStorage.setItem(props.storage, JSON.stringify(chat.value));
    } catch {
      emit("unavailable");
    }
  },
  { deep: true },
);
watch(
  () => room.value.messages.at(-1),
  async () => {
    await nextTick();
    if (feed.value) feed.value.scrollTop = feed.value.scrollHeight;
  },
  { immediate: true },
);
</script>
<template>
  <div class="roles">
    <button :class="{ primary: !agent }" @click="agent = false">
      <UserRound />员工视角</button
    ><button :class="{ primary: agent }" @click="agent = true">
      <Headphones />客服视角</button
    ><small class="push"
      >人工排队 {{ waiting(chat).length }}　·　已评价
      {{ chat.rooms.filter((r) => r.rating).length }} / 3</small
    >
  </div>
  <div class="split">
    <section class="queue">
      <h2>服务会话 <MessagesSquare /></h2>
      <button
        class="item"
        v-for="(r, i) in chat.rooms"
        :class="{ picked: i === idx }"
        @click="idx = i"
      >
        <i class="avatar">{{ topics[i].name[0] }}</i><span
          ><b>{{ topics[i].name }}</b
          ><small>{{ topics[i].topic }}</small></span
        ><em :class="{ ok: r.phase === 5 }">{{ statuses[r.phase] }}</em>
      </button>
      <p class="guide">
        选择一位员工体验自助服务，或转人工后切换到客服视角接单。所有对话只在当前浏览器模拟。
      </p>
    </section>
    <section class="conversation">
      <h2>
        {{ topic.topic }}
        <small class="push">{{ topic.name }} · {{ topic.team }}</small>
      </h2>
      <div class="feed" ref="feed" aria-live="polite">
        <div
          v-for="m in room.messages"
          :class="['message', { mine: m.by === role }]"
        >
          <small>{{
            m.by === "员工"
              ? topic.name
              : m.by === "助手"
                ? "服务助手"
                : "小周 · 客服"
          }}</small>
          <div>{{ m.text }}</div>
        </div>
      </div>
      <div class="compose">
        <template v-if="room.phase === 0">
          <button v-if="agent" @click="agent = false">
            切换员工视角发起请求
          </button>
          <template v-else
            ><button v-if="idx !== 1" @click="act('自助解决')">自助解决</button
            ><button class="primary" @click="act('转人工')">
              转人工
            </button></template
          >
        </template>
        <template v-if="room.phase === 1">
          <span>排队第 {{ pos }} 位</span>
          <button v-if="!agent" @click="agent = true">切换到客服</button>
          <button v-else-if="pos === 1" class="primary" @click="act('接单')">
            接单
          </button>
          <button v-else @click="idx = chat.rooms.indexOf(waiting(chat)[0])">
            前往队首会话
          </button>
        </template>
        <template v-if="room.phase === 2">
          <form @submit.prevent="submit">
            <input
              v-model="draft"
              maxlength="240"
              :placeholder="role + '回复 · 仅模拟，请勿填写真实信息'"
              aria-label="会话消息"
            /><button class="primary" :disabled="!draft.trim()">
              <Send />发送
            </button>
          </form>
          <template v-if="agent"
            ><button @click="draft = topic.answer">填入快捷回复</button
            ><button
              :disabled="room.messages.at(-1)?.by !== '客服'"
              @click="act('提交解决方案')"
            >
              提交解决方案
            </button></template
          >
          <button v-else @click="agent = true">切换到客服</button>
        </template>
        <template v-if="room.phase === 3">
          <button v-if="agent" @click="agent = false">切换员工确认</button>
          <template v-else
            ><button @click="act('仍未解决')">仍未解决</button
            ><button class="primary" @click="act('确认解决')">
              确认解决
            </button></template
          >
        </template>
        <template v-if="room.phase === 4"
          ><button v-if="agent" @click="agent = false">切换员工评分</button
          ><template v-else
            ><span>服务评分</span
            ><button
              v-for="n in 5"
              class="star"
              :aria-label="n + ' 星'"
              @click="act('评分', n)"
            >
              <Star />{{ n }}
            </button></template
          ></template
        >
        <b v-if="room.phase === 5" class="rating"
          >{{ "★".repeat(room.rating) }} · {{ room.rating }} 星，服务已结束</b
        >
      </div>
    </section>
  </div>
</template>
