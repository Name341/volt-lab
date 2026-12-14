'use strict';
const progressKey='volt-lab.journey.1.'+location.pathname;
function cachePrefs(){
  try{localStorage.setItem(progressKey+'.prefs',JSON.stringify(fieldPrefs))}catch{}
}
try{Object.assign(fieldPrefs,JSON.parse(localStorage.getItem(progressKey+'.prefs')))}catch{}
const tripDB=new Promise(resolve=>{
  try{
    const req=indexedDB.open('VoltLab-Journeys',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('progress');
    req.onsuccess=()=>resolve(req.result);
    req.onerror=req.onblocked=()=>resolve(null)
  }catch{resolve(null)}
});
fieldModules.push(api=>{
  const {s,ctx,player,car,wild}=api;
  let ready=false,db,next=0;
  function record(){
    return {s,updated:Date.now(),prefs:fieldPrefs,ammo:ctx.ammo,seen:ctx.seenKit,car:[car.x,car.z,ctx.heading],scores:ctx.trophies,
      horde:api.foes.horde.length?api.foes.horde.map(({x,z,hp,fall,turn,side,pitch,spin})=>({x,z,hp,fall,turn,side,pitch,spin})):api.savedHorde,
      animals:wild.all.map(a=>[a.x,a.z,a.yaw,a.life,a.fall,!!a.infected]),kit:ctx.equipped}
  }
  function save(){
    if(!ready)return;
    const value=record();cachePrefs();
    // A small synchronous journal also covers an immediate tab close.
    try{localStorage.setItem(progressKey,JSON.stringify(value))}catch{}
    try{db?.transaction('progress','readwrite').objectStore('progress').put(value,progressKey)}catch{}
  }
  api.save=save;
  api.ready=tripDB.then(async database=>{
    db=database;
    let data;
    if(db)try{
      data=await new Promise((resolve,reject)=>{
        const req=db.transaction('progress').objectStore('progress').get(progressKey);
        req.onsuccess=()=>resolve(req.result);req.onerror=reject
      })
    }catch{}
    try{
      const cached=JSON.parse(localStorage.getItem(progressKey));
      if(cached&&(!data||cached.updated>data.updated))data=cached
    }catch{}
    if(data?.s&&data.animals?.length===wild.all.length){
      Object.assign(s,data.s);if(s.hp<=0){s.hp=100;s.virus=0}
      try{if(!localStorage.getItem(progressKey+'.prefs'))Object.assign(fieldPrefs,data.prefs)}catch{Object.assign(fieldPrefs,data.prefs)}
      api.rebuild();api.calculate();
      for(const [to,from] of [[ctx.ammo,data.ammo],[ctx.seenKit,data.seen],[ctx.trophies,data.scores]])from.forEach((v,i)=>to[i]=v);
      if(api.foes.horde.length)data.horde?.forEach((a,i)=>Object.assign(api.foes.horde[i],a));
      else api.savedHorde=data.horde;
      data.animals.forEach(([x,z,yaw,life,fall,infected],i)=>{
        Object.assign(wild.all[i],{x,z,yaw,life,fall,infected})
      });
      if(data.car.every(Number.isFinite)&&Math.hypot(data.car[0]-player.x,data.car[1]-player.z)>3)ctx.moveCar(...data.car);
      ctx.equip(data.kit)
    }
  }).catch(()=>ctx.say('Не удалось прочитать сохранение')).finally(()=>{ready=true});
  api.hooks.push((dt,t)=>{if(t>next){next=t+3;save()}});
  modal.addEventListener('close',save);
  window.addEventListener('pagehide',save);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)save()})
});
// Analogue direction pad. Its pointer capture is independent of the look finger.
function driveStick(){
  const pad=$('.pad'),stick=document.createElement('button');
  stick.id='stick';stick.setAttribute('aria-label','Джойстик движения');stick.innerHTML='<i></i>';
  pad.append(stick);
  const nub=stick.firstChild;
  function reset(){
    for(const dir of ['w','a','s','d','shift'])editor.movement.delete(dir);
    nub.style.transform=''
  }
  function point(e){
    if(!stick.hasPointerCapture(e.pointerId))return;
    const box=stick.getBoundingClientRect(),r=box.width/2;
    const dx=e.clientX-box.x-r,dy=e.clientY-box.y-r,len=Math.hypot(dx,dy),scale=Math.min(1,r*.61/Math.max(1,len));
    reset();
    nub.style.transform='translate('+dx*scale+'px,'+dy*scale+'px)';
    if(len<r*.14)return;
    if(Math.abs(dx)>len*.38)editor.movement.add(dx>0?'d':'a');
    if(Math.abs(dy)>len*.38)editor.movement.add(dy>0?'s':'w');
    if(len>r*.92)editor.movement.add('shift')
  }
  stick.onpointerdown=e=>{e.preventDefault();stick.setPointerCapture(e.pointerId);point(e)};
  stick.onpointermove=point;stick.onlostpointercapture=stick.onpointercancel=stick.onpointerup=reset
}
