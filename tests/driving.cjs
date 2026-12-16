'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync(__dirname+'/../js/'+name+'.js','utf8');
const field=read('field'),valley=read('valley');
const trees=[{x:0,z:6}],movement=new Set(),car={set(x,y,z){Object.assign(this,{x,y,z})}};
const ex={s:{fuel:100,motor:2,wheel:1,damage:0,balance:2},wall:()=>false,foes:{noise(){}}};
const sim=vm.runInNewContext([
 valley.slice(valley.indexOf('  function touchesTree'),valley.indexOf('  function blocked')),
 'const valley={touchesTree,blocked:()=>false,surface:()=>1},fixed=[],pi=Math.PI,van={root:{rotation:{}}},wild={sound(){}};',
 'let heading=0,turn=0,speed=0,call=0,time=1,sayUntil=0,driving=true,vanObstacles;',
 'const clamp=(v,l,h)=>Math.max(l,Math.min(v,h)),say=()=>{},fieldAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));',
 field.slice(field.indexOf('  function carFits'),field.indexOf('  function setCamp')),
 field.slice(field.indexOf('  let momentum'),field.indexOf('  function pose')),
 '({drive,freeCar,carFits,valid:()=>carFits(car.x,car.z,heading),reset(){heading=momentum=speed=turn=0}})'
].join('\n'),{trees,car,movement,ex});
function run(key,n){
 movement.clear();movement.add(key);
 for(let i=0;i<n;i++){sim.drive(.05);assert(sim.valid())}
}
for(let i=0;i<7;i++){
 ex.s.auto=i;car.set(0,0,0);sim.reset();
 run('w',50);assert(car.z>3&&car.z<3.46);
 run('s',30);assert(car.z<2);
 car.set(0,0,6);run('w',1);assert(sim.valid());
 const {x,z}=car;assert(sim.freeCar(true));assert(Math.hypot(car.x-x,car.z-z)>1.99);
 assert(!sim.carFits(1,3.8,0));assert(!sim.carFits(2.2,5,Math.PI/2))
}
console.log('OK: 7 vehicles, tree corners, reversing, overlapping spawn and manual recovery');
