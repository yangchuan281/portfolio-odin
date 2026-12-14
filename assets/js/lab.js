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
  function demo() {
    const host=$('#play');
    if(!host) return;
    const index=Math.max(0,projects.findIndex(k=>location.hash==='#'+k||location.hash==='#'+k+'-arch'));
    let step=0, node=0, rating=5, asset="api.example.com", assignedAt=0;
    const tabs=element('nav',null,'tabs');
    names.forEach((n,i)=>{
      const a=element('a',n); a.href='#'+projects[i];
      if(i===index) a.setAttribute('aria-current','page');
      tabs.append(a);
    });
    const split=element('div',null,'split'), left=element('section',null,'panel'), right=element('section',null,'panel');
    host.replaceChildren(tabs,split); split.append(left,right);
    const stages=[
      [t('稳定版本 v1 正在运行','v1 is serving traffic'),t('已发布故障镜像 v2','Faulty v2 deployed'),t('副本未就绪，重启次数超限','Replicas unready, restart limit exceeded'),t('恢复 v1，健康检查通过','v1 restored, health check passed'),t('审计记录完成 · 原演练耗时 15.8 秒','Audit saved · original drill took 15.8 s')],
      [t('资产 api.example.com · 证书剩余 7 天','api.example.com · 7 days left'),t('有效期低于阈值，自动建单 #042','Expiry alert created ticket #042'),t('工程师已接单，告警仍在持续','Assigned, alert still active'),t('证书已更新，复检正常','Renewed and rechecked'),t('告警解除，工单关闭','Alert cleared, ticket closed')],
      [t('用户提问 · 办公室打印机离线','User reports an offline printer'),t('知识库建议检查打印队列，用户仍需帮助','Queue checked, still offline'),t('转人工，进入服务队列 #086','Queued for human support #086'),t('工程师接单并恢复打印服务','Engineer assigned, printing restored'),t('用户确认解决，工单完成','Resolution confirmed, ticket closed')]
    ][index];
    const actions=[
      [t('发布故障版本','Deploy faulty v2'),t('检查副本','Check replicas'),t('执行回滚','Roll back'),t('查看审计','View audit')],
      [t('检查证书','Check certificate'),t('接单','Assign'),t('模拟续期','Simulate renewal'),t('关闭工单','Close ticket')],
      [t('提交问题','Ask'),t('转人工','Request agent'),t('接单处理','Resolve'),t('确认解决','Confirm')]
    ][index];
    const nodes=[
      [['Alertmanager',t('接入监控告警，保留告警来源。','Receives monitoring alerts.')],['FastAPI',t('记录操作审批、发布状态与审计。','Tracks approvals, releases and audits.')],['Celery',t('后台执行任务，将耗时操作移出请求。','Runs jobs outside the HTTP request.')],['K8s · mock',t('通过模拟驱动重放失败路径，演练结果不代表生产集群性能。','The simulated driver exercises failure paths, not cluster performance.')]],
      [['Collector',t('采集资产事实和证书有效期。','Collects assets and certificate expiry dates.')],['Node.js',t('将检测结果转换为告警和工单。','Turns findings into alerts and tickets.')],['SQLite',t('在单机保存关联记录，便于离线交付。','Keeps linked records in one local database.')]],
      [['WeCom',t('接收用户问题和转人工请求。','Receives requests and handoffs.')],['Express',t('处理排队、接单、会话与评分。','Coordinates queue, chat and ratings.')],['MySQL',t('持久化工单和会话状态。','Stores ticket and session state.')]]
    ][index];
    function run(){
      left.replaceChildren(element('small','SIMULATION / 0'+(step+1)),element('h2',names[index]));
      const info=element('div',null,'runtime');
      if(index===0){
        const failed=step===1||step===2;
        info.append(element('small','api-01 · '+(failed?'v2':'v1')),
          element('strong',failed?'0 / 3':'3 / 3'),element('span',t('就绪副本','ready replicas')));
        for(const id of ['api-01','worker-01','db-01']){
          const line=element('div',id+'   '+(failed&&id==='api-01'?'●  ALERT':'●  OK'));
          info.append(line);
        }
      }else if(index===1){
        if(!step){
          const select=element('select');
          select.setAttribute('aria-label',t('选择资产','Choose asset'));
          ['api.example.com','web.example.com','cdn.example.com'].forEach(host=>select.add(new Option(host,host)));
          select.value=asset;
          select.onchange=()=>{asset=select.value;run()};
          info.append(select);
        }else info.append(element('small',asset+' · #042'));
        const clock=element('strong');
        info.append(clock,element('span',t('剩余处理时间 · 模拟 SLA','Remaining time · simulated SLA')));
        function tick(){
          const n=1800-(assignedAt?Math.floor((Date.now()-assignedAt)/1000):0);
          clock.textContent=step===4?t('已关闭','Closed'):n<0?t('已超时','Overdue'):Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
          setTimeout(()=>{if(clock.isConnected && step!==4)tick()},1000);
        }
        tick();
        stages[0]=stages[0].replace(/[a-z]+[.]example[.]com/,asset);
      }else{
        info.append(element('small','WECOM / #086'),element('strong',step===4?'★'.repeat(rating):['FAQ','BOT','QUEUE','AGENT'][step]));
        if(step===3){
          const select=element('select');
          select.setAttribute('aria-label',t('服务评分','Rating'));
          for(let n=5;n>=1;n--)select.add(new Option('★'.repeat(n),n));
          select.onchange=()=>{rating=Number(select.value)};
          info.append(select);
        }
      }
      left.append(info);
      const ol=element('ol');
      stages.slice(0,step+1).forEach(s=>ol.append(element('li',s,'past')));
      ol.setAttribute('aria-live','polite');
      const row=element('div',null,'row');
      if(step<actions.length) row.append(button(actions[step],()=>{step++;if(index===1&&step===1)assignedAt=Date.now();run()},'go'));
      if(index===1 && step===2) row.append(button(t('尝试关单','Try closing'),e=>{
        e.target.disabled=true;
        ol.append(element('li',t('关单被拒绝，需先解除告警。','Blocked until alert clears.')));
      }));
      row.append(button(t('重新开始','Reset'),()=>{step=0;rating=5;assignedAt=0;run()}));
      left.append(ol,row);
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
    run();arch();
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
