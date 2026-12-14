'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const api=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/wildlife.js'),'utf8')+'\n;({animalSimulation,species})');
const {animalSimulation,species}=api;
const distant={x:120,z:120,speed:0};
const ids=['deer','roe','wolf','bear','fox','hare'];
assert.deepEqual(Array.from(species,s=>s.id),ids);
for(const event of ['engine','horn','pulse']){
  const sim=animalSimulation();
  assert.equal(sim.all.length,19);
  assert.equal(sim.sound(-200,188,event,30),0);
  assert.ok(sim.all.every(a=>a.heard===null));
  // Isolate each individual so herd reactions cannot mask a deaf animal.
  for(let i=0;i<sim.all.length;i++){
    const t=animalSimulation(),a=t.all[i];
    t.all.splice(0,t.all.length,a);
    assert.equal(t.sound(a.x+2,a.z,event,8),1);
    assert.equal(a.heard,event);assert.ok(a.alert>0);
    const x=a.x,z=a.z;
    for(let n=0;n<120;n++)t.step(1/60,distant,[]);
    assert.ok(a.v>1&&Math.hypot(a.x-x,a.z-z)>1,a.spec.id+' '+event);
    for(let n=0;n<300;n++)t.step(1/60,distant,[]);
    assert.equal(a.flight,0)
  }
}
{
 const sim=animalSimulation(),stag=sim.all[0];
 sim.sound(stag.x,stag.z,'pulse',.5);
 assert.equal(sim.all[1].heard,'pulse');
 assert.equal(sim.all[3].heard,null);
 assert.equal(sim.all.find(a=>a.kind===3).heard,null)
}
{
  const sim=animalSimulation();
  const obstacle={x:.4,z:-1.3,r:1.75};
  for(let i=0;i<2000;i++){
    if(i%153===0)sim.sound(12*Math.cos(i),12*Math.sin(i),'engine',34);
    sim.step(.05,distant,[obstacle]);
    for(const a of sim.all){
      assert.ok(Number.isFinite(a.phase+a.yaw+a.x+a.z+a.v));
      assert.ok(Math.hypot(a.x,a.z)<84);
      assert.ok(Math.hypot(a.x-obstacle.x,a.z-obstacle.z)>=obstacle.r)
    }
  }
}
console.log('OK: 6 species, 19 individual reactions to motor, horn and pulse, herds, recovery, bounds and obstacles');
