'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const lib=name=>fs.readFileSync(path.join(__dirname,'../js/'+name+'.js'),'utf8');
const {examples,solve,labSupply,devices}=vm.runInNewContext('const fieldModules=[];\n'+['data','physics','electric'].map(lib).join('\n')+'\n;({examples,solve,labSupply,devices})');
const m=examples()[0],ids=devices.map(()=>'HL1');
const calc=(run=true,op=solve(m))=>labSupply(m.parts,op,run,ids);
assert.equal(calc().length,10);
for(const slot of calc()){assert.equal(slot.watts,8);assert.equal(slot.ratio,1)}
for(const slot of [...calc(false),...calc(true,{error:'Open'}),...calc(true,{data:{HL1:{p:NaN}}})])assert.equal(slot.ratio,0);
m.parts.find(p=>p.type==='key').closed=false;
assert.ok(calc().every(slot=>slot.watts===0));
assert.equal(calc(true,{data:{HL1:{p:1}}})[0].ratio,0);
assert.equal(calc(true,{data:{HL1:{p:2.5}}})[0].ratio,.5);
assert.ok(labSupply(m.parts,solve(m),true,['E1']).every(slot=>slot.ratio===0));
console.log('OK: 10 equipment slots, power, thresholds, missing devices, open switch, stopped solver');
const spring=vm.runInNewContext('const fieldModules=[];\n'+lib('garage')+'\nsampleSuspension');
const soft={y:0,v:0},firm={y:0,v:0};
spring(soft,.05,.05,0);spring(firm,.05,.05,3);
assert.ok(firm.y>soft.y&&soft.y>0);
for(let i=0;i<240;i++){spring(soft,.05,1/60,0);spring(firm,-.02,1/60,3)}
assert.ok(Math.abs(soft.y-.05)<1e-6&&Math.abs(firm.y+.02)<1e-6);
const saved=structuredClone(examples()[0]);
const independent=structuredClone(saved);
saved.parts.find(p=>p.type==='key').closed=false;
assert.equal(labSupply(saved.parts,solve(saved),true,ids)[9].watts,0);
assert.equal(labSupply(independent.parts,solve(independent),true,ids)[9].watts,8);
console.log('OK: independent suspension response, settling and standalone circuit');
