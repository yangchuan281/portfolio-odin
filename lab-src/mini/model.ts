export const phases = ["待接单", "处理中", "待复检", "待关闭", "已关闭"];
export function initIT() {
  return {
    selected: 42,
    minute: 0,
    threshold: 14,
    assets: ["api", "docs", "login", "static"].map((host, i) => ({
      host: host + ".example.com",
      days: [3, 7, 12, 28][i],
      team: ["平台组", "知识库组", "身份服务组", "前端组"][i],
      port: 443,
    })),
    tickets: [] as Ticket[],
  };
}
export type Ticket = {
  id: number;
  asset: number;
  step: number;
  owner: string;
  due: number;
  deadline: number;
  events: { time: number; msg: string }[];
};
export type IT = ReturnType<typeof initIT>;
export function scan(s: IT) {
  let count = 0;
  s.assets.forEach((asset, i) => {
    if (
      asset.days > s.threshold ||
      s.tickets.some((t) => t.asset === i && t.step !== 4)
    )
      return;
    const deadline = asset.days <= 3 ? 30 : 60;
    s.tickets.push({
      id: 42 + s.tickets.length,
      asset: i,
      step: 0,
      owner: "",
      due: s.minute + deadline,
      deadline,
      events: [
        {
          time: s.minute,
          msg: "巡检发现证书剩余 " + asset.days + " 天，自动建单",
        },
      ],
    });
    count++;
  });
  return count;
}
export function next(s: IT, t: Ticket, owner: string) {
  const a = s.assets[t.asset];
  if (t.step === 4 || !owner.trim()) return;
  if (t.step === 0) t.owner = owner;
  if (t.step === 1) a.days = 90;
  if (t.step === 2 && a.days <= s.threshold) return;
  const msg = [
    t.owner + " 已接单",
    "安装新证书，有效期 90 天",
    "复检通过，证书告警已恢复",
    "工单已关闭",
  ][t.step];
  t.events.unshift({ time: s.minute, msg });
  t.step++;
}
export function remaining(s: IT, t: Ticket) {
  return t.due - (t.step === 4 ? t.events[0].time : s.minute);
}
export function clock(m: number) {
  return (
    "D" +
    (1 + Math.floor((540 + m) / 1440)) +
    " " +
    String((9 + Math.floor(m / 60)) % 24).padStart(2, "0") +
    ":" +
    String(m % 60).padStart(2, "0")
  );
}
export const statuses = [
  "自助服务",
  "排队中",
  "服务中",
  "待确认",
  "待评分",
  "已结束",
];
export type Role = "员工" | "客服" | "助手";
export type Message = { by: Role; text: string };
export const topics = [
  {
    name: "徐晴",
    team: "设计部",
    topic: "打印机离线",
    question: "三楼打印机一直显示离线，怎么恢复？",
    tip: "请检查打印队列，取消暂停后再试打一页。",
    answer: "已重新连接三楼打印机，请再试打一页。",
  },
  {
    name: "陈越",
    team: "研发部",
    topic: "账号锁定",
    question: "账号被锁了，需要人工协助。",
    tip: "账号解锁需要人工核验。请转人工，不要在会话中提供密码或验证码。",
    answer: "模拟身份核验已完成，账号已解锁，请重新登录。",
  },
  {
    name: "林可",
    team: "市场部",
    topic: "会议室投屏",
    question: "会议室投屏时找不到设备。",
    tip: "请确认电脑和投屏设备连接了同一会议室网络。",
    answer: "已重启模拟投屏服务，请重新选择会议室设备。",
  },
];
export function initChat() {
  return {
    idx: 0,
    agent: false,
    serial: 0,
    rooms: topics.map((t) => ({
      phase: 0,
      queue: 0,
      rating: 0,
      messages: [
        { by: "员工", text: t.question },
        { by: "助手", text: t.tip },
      ] as Message[],
    })),
  };
}
export type Chat = ReturnType<typeof initChat>;
export function waiting(s: Chat) {
  return s.rooms.filter((r) => r.phase === 1).sort((a, b) => a.queue - b.queue);
}
export function action(s: Chat, i: number, event: string, n = 0) {
  const r = s.rooms[i];
  let text = "";
  if (event === "转人工" && r.phase === 0) {
    r.phase = 1;
    r.queue = ++s.serial;
    text = "已进入人工队列，请切换到客服视角接单。";
  } else if (event === "自助解决" && r.phase === 0 && i !== 1) {
    r.phase = 4;
    text = "问题已自助解决，请评价本次服务。";
  } else if (event === "接单" && waiting(s)[0] === r) {
    r.phase = 2;
    text = "客服小周已接入，会话记录已同步。";
  } else if (
    event === "提交解决方案" &&
    r.phase === 2 &&
    r.messages.at(-1)?.by === "客服"
  ) {
    r.phase = 3;
    text = "客服已提交解决方案，请切换到员工视角确认。";
  } else if (event === "仍未解决" && r.phase === 3) {
    r.phase = 2;
    text = "员工反馈问题仍未解决，已返回原客服。";
    r.messages.push({ by: "员工", text: "还是没有解决，请再帮我看看。" });
  } else if (event === "确认解决" && r.phase === 3) {
    r.phase = 4;
    text = "服务已完成，请为本次服务评分。";
  } else if (
    event === "评分" &&
    r.phase === 4 &&
    Number.isInteger(n) &&
    n >= 1 &&
    n <= 5
  ) {
    r.phase = 5;
    r.rating = n;
    text = "收到 " + n + " 星评价，谢谢你的反馈。";
  }
  if (text) r.messages.push({ by: "助手", text });
}
export function send(s: Chat, i: number, by: "员工" | "客服", text: string) {
  const room = s.rooms[i];
  if (room.phase !== 2 || !text.trim()) return;
  room.messages.push({ by, text: text.trim().slice(0, 240) });
  if (room.messages.length > 80) room.messages.splice(2, 1);
}
