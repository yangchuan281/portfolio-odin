(() => {
  'use strict';
  const sim=window.createLab(), {s}=sim;
  const t=(cn,en)=>document.documentElement.lang.startsWith('zh')?cn:en;
  const causes={
    image:['新版镜像不存在，副本拉取失败。回滚到上一版。','Missing image. Restore the previous revision.'],
    network:['跨云隧道中断，另一端的副本无法接收请求。恢复链路。','Tunnel down. Restore the link to the other node.'],
    load:['请求超过可用容量。每个副本每秒可处理 40 次请求，扩到 6 个即可。','Capacity exceeded. Six replicas at 40 requests/s cover this load.'],
    crash:['api-1 因瞬时内存峰值退出。重建这个模拟副本。','A memory spike stopped api-1. Recreate that replica.']
  };
  let timer,history=[],output=[],selected='api-1',cursor=0;
  window.mountSandbox=host=>{
    clearInterval(timer);
    host.classList.add('ops-sim');
    const $=q=>host.querySelector(q);
    const el=(tag,text,cls)=>{
      const node=document.createElement(tag);
      node.textContent=text;
      if(cls)node.className=cls;
      return node;
    };
    const action=(cmd,label)=>'<button type="button" data-run="'+cmd+'">'+label+'</button>';
    host.innerHTML=`
      <header class="sim-top">
        <div><small>OPSPILOT　/　SANDBOX</small><h2>${t('跨云运维控制台','Cross-cloud console')}</h2></div>
        <div class="sim-buttons"><button class="primary challenge"></button><button class="reset">${t('重置','Reset')}</button></div>
      </header>
      <div class="sim-note"></div><div class="sim-report" hidden></div>
      <div class="sim-metrics"></div>
      <div class="sim-main">
        <section class="sim-map">
          <h3>${t('服务拓扑','Service topology')} <small>ingress → api</small></h3>
          <div class="sim-network"><div class="sim-gateway"></div><div class="sim-links"><i></i><b>WireGuard</b><i></i></div>
          <div class="sim-hosts"></div></div>
          <div class="sim-inspect"><code></code><div class="sim-buttons"><button class="logs">${t('查日志','Logs')}</button><button class="move">${t('迁移','Move')}</button><button class="restart">${t('重建副本','Recreate')}</button></div></div>
        </section>
        <section class="sim-controls"><h3>${t('发布与调度','Deployment')} <small class="revision"></small></h3>
          <div class="sim-buttons deploy">${action('deploy v2',t('发布 v2','Deploy v2'))}${action('kubectl rollout undo deployment/api',t('回滚','Roll back'))}</div>
          <div class="sim-buttons scale"><span>${t('副本数','Replicas')}</span><button aria-label="${t('缩容','Scale down')}">−</button><b></b><button aria-label="${t('扩容','Scale up')}">+</button></div>
          <h3>${t('故障注入','Fault injection')}</h3>
          <div class="sim-buttons faults">${action('deploy broken',t('错误镜像','Bad image'))}${action('inject crash',t('副本崩溃','Crash api-1'))}<button class="tunnel"></button><button class="load"></button></div>
          <small>${t('每个副本容量 40 请求/秒，模型按可达容量计算 502 比例。','Each routable replica serves 40 req/s. Excess requests return 502.')}</small>
        </section>
        <section class="sim-trend">
          <h3>${t('负载趋势','Load history')} <small>CPU · <em>HTTP 502</em></small></h3>
          <svg viewBox="0 0 440 100" preserveAspectRatio="none" aria-label="CPU / HTTP 502" role="img">
            <path d="M0 2H440M0 50H440M0 98H440" stroke="var(--line-strong)" stroke-dasharray="4 5"/>
            <polyline class="cpu"></polyline><polyline class="errors"></polyline>
          </svg>
          <small>${t('最近 45 次采样 · 纵轴 0–100%','Last 45 samples · scale 0–100%')}</small>
        </section>
        <section class="sim-stream"><h3>${t('实时事件','Event stream')} <button class="filter"></button></h3><div class="events"></div></section>
      </div>
      <section class="sim-shell">
        <h3>${t('虚拟终端','Virtual terminal')} <small>↑ ↓　Tab　help</small></h3>
        <div class="sim-buttons">${['kubectl get pods','kubectl top nodes','curl /health','ls /var/log','help','clear'].map(x=>action(x,x)).join('')}</div>
        <pre aria-live="polite"></pre>
        <form><label for="sim-command"></label><input id="sim-command" autocomplete="off" spellcheck="false" autocapitalize="none" maxlength="120" placeholder="kubectl logs api-1"><button>${t('执行','Run')} ↵</button></form>
        <small>${t('仅解析内置命令。Tab 补全，↑ ↓ 查看历史，支持 ls、cd、cat 和模拟容器操作。','Built-in commands only. Tab completes, arrows recall. Try ls, cd, cat or the container commands.')}</small>
      </section>
      <a class="sim-case" href="/projects/ops-pilot.html">${t('阅读项目案例 ↗','Read the case study ↗')}</a>`;
    const input=$('input'),term=$('pre');
    let ticks=0,onlyErrors=false,lastMap='',reported=null,roundSeen=false;
    function terminal(){
      term.textContent=output.join('\n')||t('输入 help 查看支持的命令。','Enter help to list commands.');
      term.scrollTop=term.scrollHeight;
      $('form label').textContent='visitor:'+s.dir+' $';
    }
    function execute(text){
      const cmd=text.trim();
      if(!cmd)return;
      const before=s.dir;
      const reply=sim.run(cmd);
      if(['Reconciliation in progress','Recovery mode · help','Target node unreachable'].includes(reply))sim.log(reply,'error');
      if(cmd==='clear')output=[];
      else output=[...output.slice(-18),'visitor:'+before+' $ '+cmd,reply];
      history=[...history.slice(-49),cmd];cursor=history.length;
      terminal();paint();
    }
    function report(){
      const box=$('.sim-report'),r=s.report;
      box.hidden=!r;
      if(!r||r===reported)return;
      reported=r;
      const steps=el('details','');
      steps.append(el('summary',t('查看操作记录','Action history')+' · '+r.total+(r.total>150?t(' · 最近 150 条',' · last 150'):'')));
      r.actions.forEach(a=>steps.append(el('code',a.at+'  '+a.cmd)));
      box.replaceChildren(el('strong',(r.stopped?t('已结束挑战','Stopped'):r.ok?t('故障已恢复','Recovered'):t('挑战超时','Timed out'))+' · '+r.elapsed+' s'),
        el('p',t(...causes[r.cause])),el('code',r.fix),steps);
    }
    function paint(){
      const m=sim.inspect(),active=!!s.round;
      const secs=active?Math.max(0,300-Math.floor((sim.now()-s.round.start)/1000)):0;
      $('.challenge').textContent=active?t('结束并复盘','End & review'):t('挑战 502 · 5 分钟','502 challenge · 5 min');
      $('.sim-note').textContent=active?String(Math.floor(secs/60)).padStart(2,'0')+':'+String(secs%60).padStart(2,'0')+'　'+t('排查 502，恢复所有副本并消除告警。先查终端和拓扑。','Resolve 502, restore all replicas and clear alerts. Check nodes and logs.'):
        t('浏览器本地模拟 · 点击副本查看状态。所有操作只影响本页。','Local simulation · Select a replica to inspect it. No servers are contacted.');
      $('.sim-note').classList.toggle('urgent',active);
      $('.sim-metrics').replaceChildren(...[
        [t('可达副本','Routable'),m.ready+' / '+s.count,m.ready<s.count],
        [t('请求量','Traffic'),s.load+' req/s',false],['CPU',m.cpu+'%',m.cpu>=95],
        ['HTTP 502',m.error+'%',m.error>0],['P95',m.latency===null?'—':m.latency+' ms',m.error>0]
      ].map(([name,value,bad])=>{const a=el('div','');a.append(el('small',name),el('strong',value,bad?'urgent':''));return a}));
      $('.sim-gateway').textContent='Ingress  /  '+(m.error?'502':'200')+'  ·  '+s.version;
      $('.sim-network').classList.toggle('cut',!s.link);
      $('.sim-links b').textContent='WireGuard '+(s.link?'↔':'×');
      if(!m.pods.some(p=>p.name===selected))selected='api-1';
      const key=JSON.stringify([m.pods,selected]);
      if(lastMap!==key){
        lastMap=key;
        const focused=document.activeElement?.dataset.pod;
        $('.sim-hosts').replaceChildren(...sim.nodes.map((name,i)=>{
          const node=el('div','');
          node.append(el('b',i?t('腾讯云','Tencent'):t('阿里云','Aliyun')),el('small',name+'-0'+(i+1)));
          const pods=el('div','','replicas');
          m.pods.filter(p=>p.node===i).forEach(p=>{
            const b=el('button',p.name,p.routed?'up':'down');
            b.dataset.pod=p.name;
            b.setAttribute('aria-pressed',String(p.name===selected));
            b.title=p.status;
            b.onclick=()=>{selected=p.name;paint()};
            pods.append(b);
          });
          node.append(pods);return node;
        }));
        if(focused)$('[data-pod="'+focused+'"]')?.focus({preventScroll:true});
      }
      const pod=m.pods.find(p=>p.name===selected);
      $('.sim-inspect code').textContent=selected+' · '+pod.status+(!pod.routed&&pod.status==='Running'?' · offline':'');
      $('.move').disabled=active||(!pod.node&&!s.link)||!!s.busyUntil;
      $('.revision').textContent='api:'+s.version;
      $('.scale b').textContent=s.count;
      $('.scale button:first-of-type').disabled=s.count<=1;
      $('.scale button:last-of-type').disabled=s.count>=8;
      $('.deploy button').disabled=active||s.version==='v2';
      $('.deploy button:last-child').disabled=!s.previous;
      $('.tunnel').textContent=s.link?t('断开隧道','Disconnect'):t('恢复隧道','Reconnect');
      $('.load').textContent=s.load>150?t('恢复流量','Normal load'):t('流量突增','Surge');
      $('.faults').querySelectorAll('button').forEach(b=>b.disabled=active&&!(b.matches('.tunnel')&&!s.link));
      for(const k of ['cpu','error']){
        const values=s.samples.map(a=>a[k]);
        if(values.length===1)values.unshift(values[0]);
        $(k==='cpu'?'.cpu':'.errors').setAttribute('points',values.map((v,i)=>[440*i/(values.length-1),98-v*.96].join(',')).join(' '));
      }
      $('.filter').textContent=onlyErrors?t('显示全部','Show all'):t('只看告警','Alerts only');
      const rows=m.alerts.map(a=>el('div','!  '+a,'urgent'));
      if(!onlyErrors)for(const e of s.events.slice(0,16))rows.push(el('div',e.at+'  '+e.message,e.kind==='error'?'urgent':''));
      $('.events').replaceChildren(...(rows.length?rows:[el('div',t('无活动告警','No active alerts'))]));
      report();
      if(roundSeen&&!active&&s.report)$('.sim-report').scrollIntoView({block:'nearest'});
      roundSeen=active;
    }
    host.querySelectorAll('[data-run]').forEach(b=>b.onclick=()=>execute(b.dataset.run));
    $('.logs').onclick=()=>{execute('kubectl logs '+selected);term.scrollIntoView({block:'center'})};
    $('.move').onclick=()=>execute('move '+selected);
    $('.restart').onclick=()=>execute('kubectl delete pod '+selected);
    $('.tunnel').onclick=()=>execute(s.link?'link down':'link up');
    $('.load').onclick=()=>execute(s.load>150?'load normal':'inject load');
    $('.filter').onclick=()=>{onlyErrors=!onlyErrors;paint()};
    $('.scale').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>execute('kubectl scale deployment/api --replicas='+(s.count+(i?1:-1))));
    function fresh(challenge){
      history=[];output=[];cursor=0;selected='api-1';input.value='';onlyErrors=false;
      if(challenge)sim.launch();else sim.reset();
      paint();terminal();
    }
    $('.challenge').onclick=()=>{if(s.round){sim.end();paint()}else fresh(true)};
    $('.reset').onclick=()=>fresh(false);
    $('form').onsubmit=e=>{e.preventDefault();execute(input.value);input.value='';input.focus()};
    input.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==='Tab'&&!e.shiftKey&&input.value){
        const options=sim.commands.filter(x=>x.startsWith(input.value));
        if(options.length&&options[0]!==input.value){
          e.preventDefault();
          if(options.length===1)input.value=options[0];
          else{input.value=options[0];output=[...output.slice(-18),options.join('    ')];terminal()}
        }
      }else if(['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault();cursor=Math.max(0,Math.min(history.length,cursor+(e.key==='ArrowUp'?-1:1)));
        input.value=history[cursor]||'';
      }
    };
    sim.tick();terminal();paint();
    timer=setInterval(()=>{
      if(!host.isConnected){clearInterval(timer);return}
      const m=sim.tick();
      if(!document.hidden){
        if(!s.round&&++ticks%5===0)sim.log('GET /api · '+(m.error?'502':'200')+' · '+s.load+' req/s');
        paint();
      }
    },1000);
  };
  const standalone=document.querySelector('[data-sandbox]');
  if(standalone){
    const mount=()=>window.mountSandbox(standalone);
    mount();
    new MutationObserver(mount).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  }
})();
