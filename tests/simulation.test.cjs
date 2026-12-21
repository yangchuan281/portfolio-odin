const test=require('node:test');
const assert=require('node:assert/strict');
const create=require('../assets/js/simulation.js');
const solutions={image:'kubectl rollout undo deployment/api',network:'link up',load:'kubectl scale deployment/api --replicas=6',crash:'docker restart api-1'};
for(const [cause,fix] of Object.entries(solutions)){
  test('resolves '+cause,()=>{
    let time=0;
    const sim=create(()=>time);
    sim.launch(cause);
    assert.ok(sim.inspect().error>0);
    sim.run('kubectl get pods');
    sim.run('deploy v2');
    assert.ok(sim.s.round);
    time=12000;
    sim.run(fix);
    time+=2000;
    sim.tick();
    assert.equal(sim.s.round,null);
    assert.equal(sim.s.report.ok,true);
    assert.equal(sim.s.report.total,3);
    assert.equal(sim.s.report.cause,cause);
    assert.equal(sim.inspect().error,0);
  });
}
test('enforces deadline, restart and command boundaries',()=>{
  let now=0;
  const sim=create(()=>now);
  sim.launch('network');
  now=300000;
  sim.run('link up');
  assert.equal(sim.s.report.ok,false);
  assert.equal(sim.s.report.elapsed,300);
  assert.equal(sim.s.link,false);
  sim.reset();
  assert.equal(sim.s.link,true);
  assert.equal(sim.s.report,null);
  sim.run('cd /var/log');
  assert.match(sim.run('cat api.log'),/Ingress/);
  assert.equal(sim.run('cat /etc/passwd'),'File not found');
  sim.run('kubectl scale deployment/api --replicas=100');
  assert.equal(sim.s.count,4);
  sim.run('inject crash');
  assert.match(sim.run('kubectl logs api-1'),/OOMKilled/);
  sim.run('kubectl delete pod api-2');
  now+=2000;
  sim.tick();
  assert.equal(sim.s.crash,true);
});
test('manual recovery retains other faults and last good revision',()=>{
  let now=0;
  const sim=create(()=>now);
  sim.run('deploy v2');now+=2000;sim.tick();
  sim.run('link down');
  sim.run('deploy broken');now+=2000;sim.tick();
  sim.run('kubectl rollout undo deployment/api');now+=2000;sim.tick();
  assert.equal(sim.s.version,'v2');
  assert.equal(sim.inspect().ready,2);
  sim.run('link up');
  assert.equal(sim.inspect().ready,4);
});

test('rolling update keeps capacity; moving a replica changes reachable load',()=>{
  let time=0;
  const sim=create(()=>time);
  sim.run('deploy v2');
  assert.equal(sim.inspect().ready,3);
  assert.equal(sim.inspect().error,0);
  time=1600;sim.tick();
  sim.run('link down');
  assert.equal(sim.inspect().error,33);
  sim.run('move api-2');
  time=3200;sim.tick();
  assert.equal(sim.inspect().pods[1].node,0);
  assert.equal(sim.inspect().error,0);
  assert.ok(sim.inspect().alerts.length);
});
