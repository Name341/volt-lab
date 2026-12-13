// Run from the project directory with node tests/physics.cjs
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const api=vm.runInNewContext(['data','physics','diagram'].map(f=>fs.readFileSync(path.join(__dirname,'../js',f+'.js'),'utf8')).join('\n')+'\n;({makePart,examples,nets,diagram,simplify,solve,oscillator,connectionIssues})');
const {makePart,examples,nets,diagram,simplify,solve,oscillator,connectionIssues}=api;
function checkDrawing(edges,compact=false){
  const before=JSON.stringify(edges);
  const svg=diagram(edges,'Тест',compact);
  assert.equal(JSON.stringify(edges),before);
  assert.doesNotMatch(svg,/undefined|NaN|Infinity/);
  const drawn=Array.from(svg.matchAll(/data-part="([^"]+)"/g),m=>m[1]).sort();
  assert.deepEqual(drawn,Array.from(edges,e=>e.id).sort());
  return svg
}
function close(x,y){
  assert.ok(x===y||Math.abs(x-y)<1e-7*Math.max(1,Math.abs(y)),x+' != '+y)
}
const samples=examples();
const currents=[1,1,1.5,187/105,2,0,1];
samples.slice(0,7).forEach((s,i)=>{
  let result=solve(s),red=simplify(s);close(result.current,currents[i]);close(result.resistance,red.req);
  assert.match(diagram(nets(s),s.title),/<svg/);
  for(let step of red.steps)assert.match(diagram(step.edges,s.title),/<svg/);
});
let off=examples()[0];off.parts.find(p=>p.type==='key').closed=false;
close(solve(off).current,0);assert.equal(simplify(off).req,Infinity);
let shorted=examples()[0];shorted.wires.push({a:'E1:0',b:'E1:1'});
assert.ok(solve(shorted).error);close(simplify(shorted).req,0);
shorted.parts[0].r=2;close(solve(shorted).current,6);
let double=examples()[0];double.parts.push(makePart('source','E2',4,4,9));
double.wires.push({a:'E1:0',b:'E2:0'},{a:'E1:1',b:'E2:1'});
assert.ok(solve(double).error);double.parts.at(-1).value=12;
assert.ok(Number.isNaN(solve(double).data.E2.i));close(solve(double).power,12);
let unconnected={parts:[makePart('volt','V1',0,0)],wires:[]};
assert.ok(Number.isNaN(solve(unconnected).data.V1.u));
let seed=71427;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
// Compare independent nodal and star-mesh solutions for 120 connected graphs.
for(let id=0;id<120;id++){
  let n=3+Math.floor(rnd()*8);
  let parts=[makePart('source','E1',0,0,12)],wires=[];
  for(let i=0;i<n;i++)parts.push(makePart('node','X'+i,0,0));
  function link(c,a,b){wires.push({a:c.id+':0',b:'X'+a+':0'},{a:c.id+':1',b:'X'+b+':0'})}
  link(parts[0],0,n-1);
  function resistor(a,b){if(a===b)return;let r=makePart('res','R'+parts.length,0,0,.1+50*rnd());parts.push(r);link(r,a,b)}
  for(let i=1;i<n;i++)resistor(i-1,i);
  for(let i=0;i<n*2;i++)resistor(Math.floor(rnd()*n),Math.floor(rnd()*n));
  let net={parts,wires},s=solve(net),r=simplify(net);close(s.resistance,r.req);close(s.power,12*s.current);
  checkDrawing(nets(net),!!(id%2));for(let step of r.steps)checkDrawing(step.edges,!!(id%2))
}
// Both ends of the second lamp return to the same negative supply node.
// The drawing must keep the original loop, every device and the bypass.
const repro=examples()[0];
repro.parts.push(makePart('bulb','HL2',5,4));
repro.wires.push({id:'W7',a:'E1:1',b:'HL2:0',color:'black'},{id:'W8',a:'K1:0',b:'HL2:1',color:'blue'});
const state=solve(repro);
close(state.current,1);close(state.data.HL2.i,0);close(state.data.HL2.u,0);
close(simplify(repro).req,12);
assert.ok(simplify(repro).steps.some(s=>s.title==='Шунтирование'&&s.text.includes('HL₂')));
assert.equal(connectionIssues(repro).length,1);
assert.equal(connectionIssues(repro)[0].kind,'short');
for(const compact of [false,true]){
  const svg=checkDrawing(nets(repro),compact);
  assert.match(svg,/data-layout="circuit"/);
  assert.match(svg,/data-part="HL2" data-shunted="true"/);
  assert.doesNotMatch(svg,/data-open=|>N[0-9]+</);
  for(const s of simplify(repro).steps)checkDrawing(s.edges,compact)
}
repro.wires[7].a='K1:1';
assert.equal(connectionIssues(repro)[0].kind,'bypass');
close(solve(repro).data.HL2.i,0);
repro.wires[6].a='HL1:0';repro.wires[7].a='HL1:1';
assert.equal(connectionIssues(repro).length,0);
close(solve(repro).current,1.5);close(solve(repro).data.HL2.i,.75);
close(simplify(repro).req,8);
repro.wires.pop();
const loose=checkDrawing(nets(repro),true);
assert.equal(connectionIssues(repro)[0].kind,'open');
assert.equal((loose.match(/data-open=/g)||[]).length,1);
assert.match(loose,/data-layout="circuit"/);
repro.wires.pop();
const detached=checkDrawing(nets(repro));
assert.equal((detached.match(/data-open=/g)||[]).length,2);
assert.match(detached,/data-layout="circuit"/);
assert.match(detached,/data-layout="open"/);
assert.match(checkDrawing(nets(samples[3])),/data-layout="bridge"/);
checkDrawing([]);
// Include loops, detached subnetworks, cut vertices and unfinished connections.
for(let id=0;id<450;id++){
  const n=1+Math.floor(rnd()*16),m=1+Math.floor(rnd()*29);
  const randomNode=()=>'n'+Math.floor(rnd()*n);
  const edges=Array.from({length:m},(_,i)=>({id:i?'R'+i:'E1',type:i?'res':'source',value:5,a:randomNode(),b:randomNode()}));
  checkDrawing(edges,id%2===0)
}
const forward=examples()[6];
const conduct=solve(forward);
close(conduct.data.D1.i,1);close(conduct.data.D1.u,0);
for(const v of Object.values(conduct.wireI))close(v,1);
const parD=examples()[6];
parD.parts.push(makePart('diode','D2',0,0));
parD.wires.push({id:'W5',a:'D1:0',b:'D2:0'},{id:'W6',a:'D1:1',b:'D2:1'});
const shared=solve(parD);
close(shared.current,1);assert.ok(Number.isNaN(shared.data.D2.i));assert.ok(Number.isNaN(shared.data.D1.i));
close(shared.wireI.W1,1);close(shared.wireI.W2,1);
const backwards=examples()[6];
backwards.wires[0].b='D1:1';backwards.wires[1].a='D1:0';
close(solve(backwards).data.D1.u,-9);close(solve(backwards).data.D1.i,0);
close(simplify(backwards).req,Infinity);
for(const v of Object.values(solve(backwards).wireI))close(v,0);
const serial=examples()[6];
serial.parts.push(makePart('diode','D2',0,0));
serial.wires[1].a='D2:1';
serial.wires.push({id:'W5',a:'D1:1',b:'D2:0'});
close(solve(serial).current,1);
serial.wires[1].a='D2:0';serial.wires.at(-1).b='D2:1';
close(solve(serial).current,0);
const sf=solve(samples[0]).wireI;
close(sf.W2,1/3);close(sf.W3,-1/3);close(sf.W1,1);
const parallel=examples()[0];
parallel.parts.push(makePart('diode','D1',0,0));
parallel.wires[1].b='D1:1';
parallel.wires.push({id:'W7',a:'D1:0',b:'R2:0'});
close(solve(parallel).current,12/14);close(solve(parallel).wireI.W7,0);close(simplify(parallel).req,14);
const loop=examples()[0];
loop.wires.push({id:'W7',a:'E1:0',b:'R2:0'});
const li=solve(loop).wireI;assert.ok(Number.isNaN(li.W7));close(li.W4,1);
const short=examples()[6];short.wires.push({id:'W5',a:'HL1:1',b:'HL1:0'});
assert.ok(solve(short).error);
const lc=examples()[7],coil=lc.parts[0],cap=lc.parts[1];
let exp=oscillator(lc);
close(exp.alpha,5);close(exp.frequency,50.32292055972785);
close(exp.stateAt(0).wc,.0018);close(exp.stateAt(0).wl,0);
for(let k=0;k<200;k++){
  const t=k*exp.period/32,dt=1e-8,start=exp.stateAt(t),end=exp.stateAt(t+dt);
  const mid=exp.sample(t+dt/2);
  close((start.wc+start.wl-end.wc-end.wl)/dt,mid.power);
  close(mid.data.L1.i,-mid.data.C1.i);close(mid.data.L1.i,mid.wireI.W1)
}
coil.r=0;exp=oscillator(lc);close(exp.period,2*Math.PI*Math.sqrt(.1*.0001));
close(exp.stateAt(exp.period/4).u,0);close(exp.stateAt(exp.period/4).i,6*Math.sqrt(.0001/.1));
close(exp.stateAt(exp.period/2).u,-6);
close(exp.stateAt(exp.period*999.25).wl,.0018);
coil.r=2*Math.sqrt(.1/.0001);exp=oscillator(lc);
assert.equal(exp.period,null);close(exp.stateAt(1/exp.alpha).u,12/Math.E);
coil.r=100;exp=oscillator(lc);assert.equal(exp.period,null);
assert.ok(exp.stateAt(.02).u>0&&exp.stateAt(.02).u<1);
lc.parts[2].closed=false;assert.ok(oscillator(lc).reason);lc.parts[2].closed=true;
// Make the switch into a 9 V battery with r = 3 ohm in series.
coil.r=2;cap.u0=0;
lc.parts[2]=Object.assign(makePart('source','K1',0,0,9),{r:3});
exp=oscillator(lc);close(exp.equivalentR,5);close(exp.alpha,25);
close(Math.abs(exp.stateAt(3).u),9);
for(const s of simplify(lc).steps)diagram(s.edges,'RLC');
const rl={parts:[makePart('source','E1',0,0,12),makePart('coil','L1',0,2,100)],wires:[{id:'W1',a:'E1:0',b:'L1:0'},{id:'W2',a:'E1:1',b:'L1:1'}]};
rl.parts[0].r=2;rl.parts[1].r=4;
close(solve(rl).current,2);close(solve(rl).u,8);close(simplify(rl).req,4);
rl.parts[1].r=0;close(solve(rl).current,6);rl.parts[0].r=0;assert.ok(solve(rl).error);
const shunt=examples()[7];shunt.parts[0].r=0;
shunt.parts.push(makePart('res','R1',0,0,100));
shunt.wires.push({id:'W4',a:'C1:0',b:'R1:0'},{id:'W5',a:'C1:1',b:'R1:1'});
close(oscillator(shunt).alpha,50);
console.log('OK: 8 examples, shunted lamp and open terminals, 450 random diagrams, 120 random networks, diode and wire currents, LC/RLC, energy, damping, internal resistance');
