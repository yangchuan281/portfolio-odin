<script setup lang="ts">
import { ref, defineAsyncComponent } from "vue";
import {
  ArrowLeft,
  ArrowUpRight,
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
    desc: "追踪跨云请求，模拟灰度发布和故障恢复。",
    tags: ["监控大屏", "故障挑战", "智能助手"],
  },
  {
    name: "ITSM Platform",
    label: "服务工单",
    href: "/lab/itsm/",
    icon: TicketCheck,
    desc: "从一张即将过期的证书开始，接单、续期、复检，再关单。",
    tags: ["资产巡检", "SLA", "工单流转"],
  },
  {
    name: "WeCom Desk",
    label: "企业微信客服",
    href: "/lab/wecom-desk/",
    icon: MessagesSquare,
    desc: "在员工和客服之间切换，体验从自助问答到服务评价的过程。",
    tags: ["知识库", "人工队列", "满意度"],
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
        <a class="brand" :href="page ? '/lab/' : '/'"
          ><Box />绣虎 <span>/</span> 实验室</a
        >
        <nav>
          <a v-for="l in labs" :href="l.href" :class="{ active: l === page }">{{
            l.name
          }}</a>
        </nav>
        <a href="/demo/" class="back"><ArrowLeft />演示中心</a>
      </div>
    </header>
    <main class="wrap">
      <template v-if="!page">
        <div class="intro">
          <small>XIUHU　 /　 PLAYGROUND</small>
          <h1>项目实验室</h1>
          <p>选择一个工作台，自由操作模拟数据。无需登录，可以随时重置。</p>
        </div>
        <div class="cards">
          <a v-for="(l, i) in labs" :href="l.href" :class="'theme' + i">
            <div class="illustration">
              <small>0{{ i + 1 }}　 /　 {{ l.label }}</small
              ><component :is="l.icon" />
              <div class="rings"></div>
            </div>
            <article>
              <h2>{{ l.name }}<ArrowUpRight /></h2>
              <p>{{ l.desc }}</p>
              <div class="tags">
                <span v-for="tag in l.tags">{{ tag }}</span>
              </div>
            </article></a
          >
        </div>
      </template>
      <template v-else>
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
      </template>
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
