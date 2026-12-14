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
