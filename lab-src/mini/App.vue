<script setup lang="ts">
import { ref, defineAsyncComponent } from "vue";
import {
  ArrowLeft,
  Box,
  TicketCheck,
  MessagesSquare,
  RotateCcw,
  Layers,
  ShieldCheck,
} from "lucide-vue-next";
const labs = [
  {
    name: "OpsPilot",
    label: "跨云运维",
    href: "/lab/opspilot/",
    icon: Layers,
  },
  {
    name: "ITSM Platform",
    label: "服务工单",
    href: "/lab/itsm/",
    icon: TicketCheck,
  },
  {
    name: "WeCom Desk",
    label: "企业微信客服",
    href: "/lab/wecom-desk/",
    icon: MessagesSquare,
  },
];
const index = labs.findIndex((l) => location.pathname.startsWith(l.href));
const page = labs[index];
const IT = defineAsyncComponent(() => import("./IT.vue"));
const Desk = defineAsyncComponent(() => import("./Desk.vue"));
const version = ref(0),
  saved = ref(true);
const key = "xiuhu.services.v1." + index;
function reset() {
  if (!confirm("清空当前实验室的模拟进度并重新开始？")) return;
  try {
    localStorage.removeItem(key);
  } catch {
    saved.value = false;
  }
  version.value++;
}
</script>
<template>
  <div :class="['shell', 'theme' + index]">
    <header>
      <div class="wrap">
        <a class="brand" href="/lab/"><Box />绣虎 <span>/</span> 实验室</a>
        <nav>
          <a v-for="l in labs" :href="l.href" :class="{ active: l === page }">{{
            l.name
          }}</a>
        </nav>
        <a href="/demo/" class="back"><ArrowLeft />演示中心</a>
      </div>
    </header>
    <main class="wrap">
      <div class="title">
        <component :is="page.icon" />
        <h1>{{ page.label }}</h1>
        <em>仿真环境</em><button @click="reset"><RotateCcw />重置</button>
      </div>
      <component
        :is="index === 1 ? IT : Desk"
        :key="version"
        :storage="key"
        @unavailable="saved = false"
      />

      <footer>
        <ShieldCheck />{{
          saved
            ? "数据仅保存在本机浏览器"
            : "浏览器存储不可用，本次操作仅在当前页面保留"
        }}
        · 请勿输入真实敏感信息
      </footer>
    </main>
  </div>
</template>
