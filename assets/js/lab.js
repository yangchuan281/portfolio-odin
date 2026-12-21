(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const t = (zh,en) => document.documentElement.lang === 'zh' ? zh : en;
  const element = (name, text, cls) => {
    const el = document.createElement(name);
    if (text != null) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const button = (text, fn, cls) => {
    const el = element('button', text, cls);
    el.onclick = fn;
    return el;
  };
  const projects = ['ops-pilot','itsm','wecom-desk'];
  const names = ['OpsPilot','ITSM Platform','WeCom Desk'];
  function search() {
    const open = button('',show,'iconbtn findbtn');
    open.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg>';
    open.title = '搜索 / Search · Ctrl K';
    open.setAttribute('aria-label',open.title);
    $('.nav__right').prepend(open);
    const dialog = element('dialog',null,'finder');
    dialog.setAttribute('aria-label','搜索 / Search');
    const row = element('div',null,'row'), input = element('input'), results = element('div');
    input.type = 'search';
    input.setAttribute('aria-label','搜索 / Search');
    row.append(input,button('Esc',()=>dialog.close()));
    dialog.append(row,results);
    document.body.append(dialog);
    let notes = [], selected = 0;
    function paint() {
      const q = input.value.trim().toLowerCase();
      const items = [
        ['首页 Home','/'],['项目 Projects','/projects.html'],['在线演示 Demo','/demo/'],
        ...names.map((n,i)=>[n+' · '+['运维发布回滚','资产工单','企业微信服务台'][i],'/projects/'+projects[i]+'.html']),
        ['网络自动化 Network','/projects/network-auto.html'],['技术笔记 Notes','/blog/notes/'],
        ['关于我 About','/about/'],['项目简历 Résumé PDF','/assets/xiuhu.pdf'],['联系方式 Contact','/#contact'],
        ['服务状态 Status','/status/'],...notes.map(n=>[n.title,n.url,n.text])
      ].filter(item=>item.join(' ').toLowerCase().includes(q));
      results.replaceChildren();
      if (!items.length) results.append(element('small',t('没有匹配内容','No results')));
      items.forEach(([title,url],i)=>{
        const a = element('a',title);
        a.href=url;
        a.setAttribute('aria-selected',String(i===selected));
        a.onclick=()=>dialog.close();
        results.append(a);
      });
    }
    function show() {
      selected=0;
      input.placeholder=t('搜索项目、文章全文、简历…','Search projects, notes and résumé…');
      input.value='';
      dialog.showModal();
      paint();
      input.focus();
      if (!notes.length) fetch('/blog/notes/index.json').then(r=>r.json()).then(data=>{
        notes=data; paint();
      }).catch(()=>results.append(element('small',t('笔记索引暂不可用','Notes index unavailable'))));
    }
    input.oninput=()=>{selected=0;paint()};
    input.onkeydown=e=>{
      if (e.isComposing) return;
      const len=results.querySelectorAll('a').length;
      if (!len) return;
      if (e.key==='Enter') results.children[selected]?.click();
      if (['ArrowUp','ArrowDown'].includes(e.key)) {
        e.preventDefault();
        selected=(selected+(e.key==='ArrowUp'?-1:1)+len)%len;
        paint();
        results.children[selected].scrollIntoView({block:'nearest'});
      }
    };
    document.addEventListener('keydown',e=>{
      if ((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k') {
        e.preventDefault();
        dialog.open?dialog.close():show();
      }
    });
  }
  if (!$('.nav__right #sbtn') && $('.nav__right')) search();

  // All transitions below are local to this tab. No calls to production APIs.
  const sessions=[];
  const fresh=()=>({log:[],fault:0,percent:0,live:false,asset:0,threshold:0,ticket:0,phase:0,issue:0,rating:0});
  function demo() {
    const host=$('#play');
    if(!host) return;
    const index=Math.max(0,projects.findIndex(k=>location.hash==='#'+k||location.hash==='#'+k+'-arch'));
    let node=0;
    const tabs=element('nav',null,'tabs');
    names.forEach((n,i)=>{
      const a=element('a',n); a.href='#'+projects[i];
      if(i===index) a.setAttribute('aria-current','page');
      tabs.append(a);
    });
    const split=element('div',null,'split'), left=element('section',null,'panel'), right=element('section',null,'panel');
    host.replaceChildren(tabs,split); split.append(left,right);
    const nodes=[
      [['Alertmanager',t('接入监控告警，保留告警来源。','Receives monitoring alerts.')],['FastAPI',t('记录操作审批、发布状态与审计。','Tracks approvals, releases and audits.')],['Celery',t('后台执行任务，将耗时操作移出请求。','Runs jobs outside the HTTP request.')],['K8s · mock',t('通过模拟驱动重放失败路径，演练结果不代表生产集群性能。','The simulated driver exercises failure paths, not cluster performance.')]],
      [['Collector',t('采集资产事实和证书有效期。','Collects assets and certificate expiry dates.')],['Node.js',t('将检测结果转换为告警和工单。','Turns findings into alerts and tickets.')],['SQLite',t('在单机保存关联记录，便于离线交付。','Keeps linked records in one local database.')]],
      [['WeCom',t('接收用户问题和转人工请求。','Receives requests and handoffs.')],['Express',t('处理排队、接单、会话与评分。','Coordinates queue, chat and ratings.')],['MySQL',t('持久化工单和会话状态。','Stores ticket and session state.')]]
    ][index];
    sessions[index]??=fresh();
    const events=element('section',null,'panel event-log');
    events.setAttribute('aria-live','polite');
    left.after(events);
    function draw(){
      const s=sessions[index];
      const title=[t('能把流量交给 v2 吗？','Is v2 safe to promote?'),t('证书到期前处理工单','Resolve a certificate alert'),t('从自助问答到人工服务','Self-service or agent?')][index];
      left.replaceChildren(element('small','SIMULATION / 0'+(index+1)),element('h2',title));
      const info=element('div',null,'runtime'), controls=element('div',null,'sim-settings'), actions=element('div',null,'row');
      function select(key,label,values,locked=false){
        const group=element('label',label),input=element('select');
        values.forEach((v,i)=>input.add(new Option(v,i)));
        input.selectedIndex=s[key];
        input.disabled=locked;
        const pos=controls.children.length;
        input.onchange=()=>{s[key]=input.selectedIndex;draw();left.querySelectorAll('select')[pos]?.focus({preventScroll:true})};
        group.append(input);controls.append(group);
      }
      function line(label,value){const row=element('div');row.append(element('span',label),element('b',value));info.append(row)}
      function act(label,fn,primary=false){
        const b=button(label,()=>{
          const message=fn();
          s.log.unshift(message);
          s.log.length=Math.min(s.log.length,6);
          draw();
          left.querySelector('.row button')?.focus({preventScroll:true});
        },primary?'go':'');
        actions.append(b);
      }
      if(index===0){
        select('fault',t('镜像状态','Image'),[t('启动失败','Crash loop'),t('响应过慢','Slow requests'),t('健康','Healthy')],s.live);
        select('percent',t('灰度比例','Canary share'),['5%','20%','50%'],s.live);
        const pct=s.live?s.share:0;
        info.append(element('strong','v1 '+(100-pct)+'%   /   v2 '+pct+'%'));
        const meter=element('meter');meter.max=100;meter.value=pct;meter.setAttribute('aria-label','v2 %');info.append(meter);
        line(t('新版就绪','v2 ready'),!s.live?'—':s.fault===0?'0 / 3':'3 / 3');
        line(t('新版 P95','v2 P95'),!s.live?'—':['—','1200 ms','86 ms'][s.fault]);
        line(t('放量条件','Required'),'3 / 3 · P95 ≤ 300 ms');
        if(!s.live)act(t('启动灰度','Start canary'),()=>{s.live=true;s.share=[5,20,50][s.percent];return t('已分配灰度流量 ','Canary allocation ')+s.share+'%'},true);
        else{
          if(pct<100)act(t('全量发布','Promote'),()=>{
            if(s.fault!==2)return s.fault===0?t('阻止放量：新版没有就绪副本。请回滚。','Blocked: no ready replicas. Roll back.'):t('阻止放量：P95 超过 300 ms。请回滚。','Blocked: P95 exceeds 300 ms. Roll back.');
            s.share=100;return t('验证通过，所有流量已切至 v2。','Checks passed. v2 serves all traffic.');
          },true);
          act(t('回滚 v1','Roll back to v1'),()=>{s.live=false;return t('已恢复 v1。可更换镜像后重试。','v1 restored. Select a new image to retry.')});
        }
      }else if(index===1){
        select('asset',t('检测对象','Asset'),['api.example.com · 7d','docs.example.com · 28d'],s.ticket>0);
        select('threshold',t('告警阈值','Threshold'),['14 d','30 d','3 d'],s.ticket>0);
        const days=s.renewed?90:[7,28][s.asset], threshold=[14,30,3][s.threshold];
        info.append(element('strong',days+t(' 天剩余',' days left')));
        line(t('告警','Alert'),s.alert?t('未恢复','Active'):s.checked?t('正常','Clear'):'—');
        line(t('工单 #042','Ticket #042'),[t('未创建','None'),t('待接单','Open'),t('处理中','Assigned'),t('已关闭','Closed')][s.ticket]);
        if(s.ticket<3)act(t('检测证书','Check certificate'),()=>{
          s.checked=true;s.alert=days<=threshold;
          if(!s.alert)return t('有效期高于阈值，告警已清除。','Above threshold. Alert clear.');
          if(s.ticket)return t('同一告警已关联 #042，未重复建单。','Deduplicated into #042.');
          s.ticket=1;return t('触发告警，已创建 #042。','Alert opened ticket #042.');
        },!s.ticket||s.renewed);
        if(s.ticket===1)act(t('接单','Assign'),()=>{s.ticket=2;return t('工程师已接单。','Engineer assigned.')},true);
        if(s.ticket===2&&!s.renewed)act(t('续期','Renew'),()=>{s.renewed=true;return t('新证书已安装，请重新检测。','New certificate installed. Recheck it.')},true);
        if(s.ticket&&s.ticket<3)act(t('关闭工单','Close ticket'),()=>{
          if(s.ticket===1)return t('请先接单。','Assign the ticket first.');
          if(s.alert)return t('拒绝关单：告警仍在持续，续期后需复检。','Blocked: renew and recheck first.');
          s.ticket=3;return t('复检通过，工单已关闭。','Recheck passed. Ticket closed.');
        });
      }else{
        select('issue',t('问题类型','Issue'),[t('打印机离线','Printer offline'),t('账号被锁定','Account locked')],s.phase!==0);
        const tip=s.issue?t('账号解锁需要人工核验身份。','An agent must verify your identity.'):t('检查打印队列是否暂停，恢复后试打。','Resume the print queue and print a test page.');
        info.append(element('strong',[t('选择服务','Choose support'),t('知识库','Knowledge base'),t('人工队列 #086','Queue #086'),t('等待确认','Confirm result'),t('服务完成','Closed')][s.phase]));
        if(s.phase===1)info.append(element('p',tip));
        if(s.phase===4)info.append(element('p','★'.repeat(5-s.rating)));
        if(!s.phase)act(t('查询知识库','Search FAQ'),()=>{s.phase=1;return tip},true);
        if(s.phase<2)act(t('转人工','Request agent'),()=>{s.phase=2;return t('已进入人工队列 #086。','Queued as #086.')});
        if(s.phase===2)act(t('接单并处理','Assign and resolve'),()=>{s.phase=3;return s.issue?t('已核验身份并解锁，等待用户确认。','Verified and unlocked. Awaiting confirmation.'):t('已恢复打印服务，等待试打。','Printing restored. Awaiting a test page.')},true);
        if(s.phase===3||(s.phase===1&&!s.issue)){
          select('rating',t('用户评分','Rating'),[5,4,3,2,1].map(n=>'★'.repeat(n)));
          act(t('确认解决','Confirm resolution'),()=>{s.phase=4;return t('用户已确认，评分 ','Confirmed. Rating ')+(5-s.rating)+'/5'},true);
          if(s.phase===3)act(t('仍有问题','Still unresolved'),()=>{s.phase=2;return t('重新打开 #086，保留原记录。','Reopened #086 with its history.')});
        }
      }
      actions.append(button(t('重置','Reset'),()=>{sessions[index]=fresh();draw()}));
      left.append(controls,info,actions);
      events.replaceChildren(element('small',t('操作记录 · 最近 6 条','ACTIVITY / LAST 6')));
      const list=element('ol');
      for(const msg of s.log)list.append(element('li',msg,'past'));
      events.append(s.log.length?list:element('p',t('调整参数后执行操作，结果会显示在这里。','Choose settings and try an action.')));
    }
    function arch(){
      right.replaceChildren(element('small','ARCHITECTURE'),element('h2',t('数据流向','Data flow')));
      const flow=element('div',null,'flow');
      nodes.forEach(([n],i)=>{
        if(i)flow.append('→');
        const b=button(n,()=>{node=i;arch();right.querySelector('[aria-pressed=true]').focus({preventScroll:true})});
        b.setAttribute('aria-pressed',String(i===node));
        flow.append(b);
      });
      const a=element('a',t('查看完整案例 ↗','Read case ↗'));
      a.href='/projects/'+projects[index]+'.html';
      right.append(flow,element('p',nodes[node][1]),a);
    }
    draw();arch();
    if(location.hash.endsWith('-arch')) right.scrollIntoView({block:'center'});
  }
  async function status(){
    const host=$('#health');
    if(!host)return;
    try{
      const response=await fetch('/blog/notes/status.json',{cache:'no-store'});
      if(!response.ok)throw Error();
      const data=await response.json();
      const fresh=Date.now()/1000-data.at<1500;
      host.replaceChildren(element('p',(fresh?t('最近检查','Last check'):t('数据已过期，最后检查','Stale data, last check'))+' · '+new Date(data.at*1000).toLocaleString()));
      [t('作品集','Portfolio'),t('公开笔记','Notes'),t('登录页','Sign in'),t('批注服务','Annotations')].forEach((name,i)=>{
        const box=element('section',null,'panel'),row=element('div',null,'row'),hist=element('div',null,'hist');
        const state=!fresh?t('未知','Unknown'):data.current[i]?t('正常','Up'):t('异常','Down');
        row.append(element('strong',name+' · '+state));
        let good=0,total=0;
        for(let n=89;n>=0;n--){
          const day=new Date((data.at+28800-n*86400)*1000).toISOString().slice(0,10);
          const [ok,count]=data.days[day]?.[i]||[0,0];
          good+=ok;total+=count;
          const mark=element('i',null,count?(ok===count?'good':'warn'):'');
          mark.title=day+' · '+ok+'/'+count;
          hist.append(mark);
        }
        row.append(element('small',total?(good/total*100).toFixed(2)+'% · '+good+'/'+total:'—'));
        box.append(row,hist,element('small',t('近 90 天 · 北京时间 · 通过次数 / 采样次数','90 days · UTC+8 · passed / sampled')));
        host.append(box);
      });
    }catch{host.textContent=t('暂时没有可用的监控数据。','Monitoring data unavailable.')}
  }
  demo();status();
  window.addEventListener('hashchange',demo);
  if($('#health'))setInterval(status,600000);
  new MutationObserver(()=>{demo();status()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
