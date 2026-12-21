// One isolated simulation per tab. All commands operate on these in-memory objects.
(function (root) {
  'use strict';
  const faults = ['image','network','load','crash'];
  const fixes = {
    image:'kubectl rollout undo deployment/api',
    network:'link up',
    load:'kubectl scale deployment/api --replicas=6',
    crash:'kubectl delete pod api-1'
  };
  const nodes = ['aliyun','tencent'];
  const commands = ['help','clear','pwd','ls','cd /var/log','cat /var/log/api.log','cat /etc/version',
    'kubectl get pods','kubectl get nodes','kubectl get events','kubectl describe pod api-1',
    'kubectl logs api-1','kubectl top nodes','kubectl get deployment','kubectl rollout status deployment/api',
    'kubectl rollout undo deployment/api','kubectl scale deployment/api --replicas=6',
    'kubectl delete pod api-1','docker ps','docker logs api-1','docker restart api-1',
    'move api-1','load normal','deploy v1','curl /health','link up','link down','deploy v2','deploy broken','inject load','inject crash'];
  function create(clock=Date.now) {
    const s={};
    const stamp=()=>new Date(clock()).toTimeString().slice(0,8);
    function log(message,kind='info'){
      s.events.unshift({at:stamp(),message,kind});
      if(s.events.length>100)s.events.pop();
    }
    function reset(){
      Object.assign(s,{version:'v1',previous:null,count:4,link:true,crash:false,load:120,
        events:[],samples:[],round:null,report:null,dir:'/',audit:[],busyUntil:0,pending:[],placement:{},rolling:false});
      log('Deployment/api v1 · 4 replicas · rolling update complete');
      log('Ingress online · GET /health 200');
      sample();
    }
    function inspect(){
      const pods=Array.from({length:s.count},(_,i)=>{
        const node=s.placement[i+1]??i%2;
        const restarting=clock()<s.busyUntil&&(s.rolling?Math.floor((1-(s.busyUntil-clock())/1500)*s.count)===i:s.pending.includes(i+1));
        const status=s.version==='broken'?'ImagePullBackOff':s.crash&&i===0?'CrashLoopBackOff':
          restarting?'Starting':'Running';
        const routed=status==='Running'&&(!node||s.link);
        return {name:'api-'+(i+1),node,status,routed};
      });
      const ready=pods.filter(p=>p.routed).length;
      const capacity=ready*40;
      const error=Math.max(0,Math.round((s.load-capacity)*100/s.load));
      const cpu=ready?Math.min(100,Math.round(100*s.load/capacity)):0;
      const latency=ready?Math.round(25+cpu*.8+error*12):null;
      const alerts=[];
      if(error)alerts.push('HTTP 502 · '+error+'%');
      if(!s.link)alerts.push('WireGuard · offline');
      if(s.version==='broken')alerts.push('ImagePullBackOff');
      if(s.crash)alerts.push('CrashLoopBackOff · api-1');
      if(cpu>=95)alerts.push('CPU ≥ 95%');
      return {pods,ready,error,cpu,latency,alerts,capacity};
    }
    function sample(){
      const m=inspect();
      s.samples.push({cpu:Math.min(100,Math.max(0,m.cpu+(m.cpu>0&&m.cpu<95?Math.round(4*Math.sin(clock()/1550)):0))),error:m.error});
      if(s.samples.length>45)s.samples.shift();
    }
    function finish(ok,stopped=false){
      const r=s.round;
      s.report={...r,ok,stopped,elapsed:Math.min(300,Math.floor((clock()-r.start)/1000)),actions:s.audit.slice(),fix:fixes[r.cause]};
      s.round=null;
      log(ok?'Incident resolved · health checks passed':stopped?'Exercise stopped':'Incident deadline exceeded',ok?'ok':'error');
    }
    function tick(){
      if(s.busyUntil&&clock()>=s.busyUntil){s.busyUntil=0;log('Reconciliation complete','ok')}
      const m=inspect();
      if(s.round){
        if(clock()-s.round.start>=300000)finish(false);
        else if(!m.alerts.length&&!s.busyUntil&&m.ready===s.count)finish(true);
      }
      sample();
      return m;
    }
    function launch(cause=faults[Math.floor(Math.random()*faults.length)]){
      reset();
      // Keep the traffic failure visible even when a single replica fails.
      if(cause==='crash')s.load=135;
      if(cause==='image'){s.previous='v1';s.version='broken'}
      if(cause==='network')s.link=false;
      if(cause==='load')s.load=210;
      if(cause==='crash')s.crash=true;
      s.round={start:clock(),cause,total:0};
      log('Ingress · upstream unavailable · HTTP 502','error');
      sample();
    }
    function resolve(path){
      const parts=[];
      for(const part of (path.startsWith('/')?path:s.dir+'/'+path).split('/')){
        if(part==='..')parts.pop();
        else if(part&&part!=='.')parts.push(part);
      }
      return '/'+parts.join('/');
    }
    function run(raw){
      const cmd=raw.trim().replace(/\s+/g,' ');
      const m=inspect();
      if(s.round&&clock()-s.round.start>=300000){finish(false);return 'Deadline exceeded'}
      if(!cmd)return '';
      if(s.busyUntil&&clock()>=s.busyUntil)s.busyUntil=0;
      const events=s.events.map(e=>e.at+'  '+e.message).join('\n');
      const files={'/etc/version':s.version,'/var/log/api.log':events};
      const dirs={'/':['etc','var'],'/var':['log'],'/var/log':['api.log'],'/etc':['version']};
      const list=m.pods.map(p=>[p.name,nodes[p.node],p.status,p.routed?'yes':'no'].join('   ')).join('\n');
      const help=commands.join('\n');
      if(cmd==='help')return help;
      if(cmd==='clear')return '';
      if(s.round){s.round.total++;s.audit.push({at:stamp(),cmd:cmd.slice(0,100)});if(s.audit.length>150)s.audit.shift()}
      const [verb,arg]=cmd.split(' ');
      if(verb==='pwd')return s.dir;
      if(verb==='ls'||verb==='cd'||verb==='cat'){
        const path=resolve(arg|| (verb==='cd'?'/':s.dir));
        if(verb==='cat')return files[path]??'File not found';
        if(!dirs[path])return 'Directory not found';
        if(verb==='cd'){s.dir=path;return path}
        return dirs[path].join('   ');
      }
      if(cmd==='kubectl get events')return events;
      if(cmd==='kubectl get pods'||cmd==='docker ps')return 'NAME    NODE      STATUS      ROUTABLE\n'+list;
      if(cmd==='kubectl get nodes'||cmd==='kubectl top nodes'){
        return nodes.map((n,i)=>n+'   '+(i&&!s.link?'Unreachable':'Ready')+'   CPU '+(m.pods.some(p=>p.node===i&&p.routed)?m.cpu:0)+'%').join('\n');
      }
      if(cmd==='kubectl get deployment'||cmd==='kubectl rollout status deployment/api')return 'api '+s.version+'   routable '+m.ready+'/'+s.count;
      if(cmd==='curl /health')return (m.error?'502 upstream unavailable':'200 OK')+' · error rate '+m.error+'%';
      const pod=/^(kubectl logs|kubectl describe pod|kubectl delete pod|docker logs|docker restart) (api-\d+)$/.exec(cmd);
      function change(message,delay=false){
        if(delay){
          s.rolling=delay==='rolling';
          s.pending=typeof delay==='number'?[delay]:Array.from({length:s.count},(_,i)=>i+1).filter(n=>pod?n===Number(pod[2].slice(4)):cmd.includes('scale ')?n>m.pods.length:true);
          s.busyUntil=clock()+1500;
        }
        log(message,'action');
        const now=tick();
        if(now.error)log('GET /api · HTTP 502 · '+now.error+'%','error');
        return message;
      }
      if(s.busyUntil&&!(pod&&/logs|describe/.test(pod[1])))return 'Reconciliation in progress';
      if(pod){
        const p=m.pods.find(p=>p.name===pod[2]);
        if(!p)return 'Pod not found';
        if(/delete|restart/.test(pod[1])){
          if(p.name==='api-1')s.crash=false;
          return change(p.name+' · replica recreation requested',true);
        }
        const reason=p.status==='ImagePullBackOff'?'manifest unknown · api:broken':
          p.status==='CrashLoopBackOff'?'OOMKilled · exit 137 · transient memory spike':
          p.status==='Starting'?'Starting':!p.routed?'wg0 handshake timeout':
          m.cpu>=95?'request queue saturated':'GET /health 200';
        return [p.name,nodes[p.node],p.status,reason].join(' · ');
      }
      const scale=/^kubectl scale deployment\/api --replicas=([1-8])$/.exec(cmd);
      if(scale){
        s.count=Number(scale[1]);
        for(const id of Object.keys(s.placement))if(Number(id)>s.count)delete s.placement[id];
        return change('Deployment/api scaled to '+s.count,true);
      }
      if(cmd==='kubectl rollout undo deployment/api'){
        if(!s.previous)return 'No previous revision';
        s.version=s.previous;s.previous=null;
        return change('Rollback → '+s.version,true);
      }
      if(cmd==='link up'){s.link=true;return change('wg0 · tunnel restored')}
      if(s.round)return 'Recovery mode · help';
      if(/^move api-[1-8]$/.test(cmd)){
        const id=Number(arg.slice(4));
        if(id>s.count)return 'Pod not found';
        const target=1-m.pods[id-1].node;
        if(target&&!s.link)return 'Target node unreachable';
        s.placement[id]=target;
        return change(arg+' → '+nodes[target],id);
      }
      if(['deploy v1','deploy v2','deploy broken'].includes(cmd)){
        if(s.version===arg)return 'Revision already active';
        if(s.version!=='broken')s.previous=s.version;
        s.version=arg;
        return change('Deploy api:'+arg,arg==='broken'?true:'rolling');
      }
      if(cmd==='link down'){s.link=false;return change('wg0 · tunnel disconnected')}
      if(cmd==='inject load'||cmd==='load normal'){
        s.load=cmd==='inject load'?210:120;
        return change('Ingress · '+s.load+' requests/s');
      }
      if(cmd==='inject crash'){s.crash=true;return change('api-1 · OOMKilled · exit 137')}
      return 'Unknown command · help';
    }
    reset();
    return {s,inspect,tick,run,launch,reset,end:()=>{if(s.round)finish(false,true)},commands,nodes,log,now:clock};
  }
  if(typeof module!=='undefined')module.exports=create;
  else root.createLab=create;
})(globalThis);
