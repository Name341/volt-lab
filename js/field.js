'use strict';
// A separate scene layer keeps the excursion independent of the circuit.
function fieldAudio(){
  let ctx,bus,engine,engineHiss,motor,enabled=true;
  function start(){
    if(!enabled)return;
    try{
      if(!ctx){
        ctx=new (window.AudioContext||window.webkitAudioContext)();
        bus=ctx.createGain();bus.gain.value=.42;bus.connect(ctx.destination);
        motor=ctx.createGain();motor.gain.value=0;motor.connect(bus);
        const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=310;filter.connect(motor);
        engine=ctx.createOscillator();engine.type='sawtooth';engine.frequency.value=47;
        engine.connect(filter);engine.start();
        engineHiss=ctx.createOscillator();engineHiss.type='triangle';engineHiss.frequency.value=89;
        engineHiss.connect(filter);engineHiss.start()
      }
      if(ctx.state==='suspended')ctx.resume().catch(()=>{})
    }catch{enabled=false}
  }
  function tone(f,f2,sec,gain,wave='sine',delay=0){
    if(!enabled||!ctx)return;
    const osc=ctx.createOscillator(),vol=ctx.createGain(),t=ctx.currentTime+delay;
    osc.type=wave;osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(f2,t+sec);
    vol.gain.setValueAtTime(.001,t);vol.gain.exponentialRampToValueAtTime(gain,t+.015);
    vol.gain.exponentialRampToValueAtTime(.001,t+sec);
    osc.connect(vol);vol.connect(bus);osc.start(t);osc.stop(t+sec+.01)
  }
  const effects=[];
  function report(id){
    if(!enabled||!ctx)return;
    if(!effects[id]){
      const rate=ctx.sampleRate,buff=ctx.createBuffer(1,Math.floor(rate*1.17),rate);
      const data=buff.getChannelData(0),random=fieldSeed(2428+id);
      let bass=0,mid=0;
      for(let i=0;i<data.length;i++){
        const t=i/rate,n=random()*2-1;
        bass+=.039*(n-bass);mid+=.32*(n-mid);
        const crack=n*.73*Math.exp(-t*88)+mid*.84*Math.exp(-t*23);
        const rumble=bass*1.57*Math.exp(-t*(id?13:9));
        const reflection=t>.135?data[i-Math.ceil(rate*.135)]*.17:0;
        data[i]=Math.tanh(crack+rumble+reflection+bass*.24*Math.exp(-t*3.86))
      }
      effects[id]=buff
    }
    const s=ctx.createBufferSource();s.buffer=effects[id];s.playbackRate.value=(id?1.08:.88)+Math.random()*.04;
    s.connect(bus);s.start();
    tone(id?135:96,43,.239,.36,'sine')
  }
  function sound(id){
    start();
    if(id==='horn'){tone(320,304,.72,.24,'square');tone(405,398,.72,.18,'triangle')}
    else if(id==='collect'){tone(702,921,.16,.29);tone(998,1345,.33,.23,'sine',.102)}
    else if(id==='start'){tone(37,111,.5,.27,'sawtooth')}
    else if(id==='kit'){tone(430,601,.21,.23);tone(830,980,.26,.18,'sine',.115)}
    else if(id>=2){tone(190+id*71,66,.31,.2,'triangle');tone(870+id*81,232,.16,.12,'sine')}
    else report(id)
  }
  function rev(speed,active,t){
    if(!ctx||!motor)return;
    motor.gain.setTargetAtTime(enabled&&active?.17+Math.min(.11,Math.abs(speed)*.01):0,ctx.currentTime,.053);
    const f=41+Math.abs(speed)*5.5+Math.sin(17*t)*1.6;
    engine.frequency.setTargetAtTime(f,ctx.currentTime,.044);
    engineHiss.frequency.setTargetAtTime(2.07*f,ctx.currentTime,.044)
  }
  function spatial(pan,d,alarm){
    if(!enabled||!ctx||!ctx.createStereoPanner)return;
    const source=ctx.createOscillator(),pos=ctx.createStereoPanner(),gain=ctx.createGain(),t=ctx.currentTime;
    source.type=alarm?'sawtooth':'sine';source.frequency.value=alarm?94:1260;
    source.frequency.exponentialRampToValueAtTime(alarm?53:1920,t+.21);
    gain.gain.value=.0001;gain.gain.exponentialRampToValueAtTime(.26/(1+d*.17),t+.04);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.4);
    pos.pan.value=Math.max(-1,Math.min(1,pan));source.connect(gain);gain.connect(pos);pos.connect(bus);
    source.start(t);source.stop(t+.42)
  }
  return {start,sound,rev,spatial,get enabled(){return enabled},toggle(){enabled=!enabled;if(enabled)start();if(bus)bus.gain.value=enabled?.42:0}}
}
function createField({scene,camera,canvas,nature,movement,eye}){
  const root=group(scene,0,-7.65,0);root.scale.setScalar(10);root.visible=false;
  const sound=fieldAudio(),wild=animalSimulation(),van=fieldVan(root,nature),bench=kitBench(root,nature);
  const valley=makeValley(root,scene,nature);
  const animalLayer=group(root),car=van.root.position,player={x:0,z:0,speed:0},clamp=T.MathUtils.clamp;
  const rand=fieldSeed(9252),distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const garage=vec(),trophies=Array(6).fill(0),ammo=huntingKits.map(()=>0),seenKit=huntingKits.map(()=>false);

  let time=0,turn=0,speed=0,driving=false,cab=false,heading=.83,pan=0,pitch=0;
  let angle=0,tilt=0,night=false,equipped=-1,stowed=-1,cool=0,call=0,hudAt=0,sayUntil=0;
  let flash=0,stepTime=0,active=false,boot=false,restoredCar=false;
  const set=(selector,text)=>{const el=$(selector);if(el.textContent!==text)el.textContent=text};
  function say(message,delay=2.2){
    set('#fieldAlert',message);$('#fieldAlert').hidden=false;sayUntil=time+delay
  }
  // The mesh shares one skin per animal. Repeated species reuse the geometry.
  const shapes=new Map();
  for(const a of wild.all){
    const g=group(animalLayer),m=wildlifeModel(a.kind),k=a.spec.height*(.94+.12*rand());
    if(shapes.has(a.kind)){m.figure.geometry.dispose();m.figure.geometry=shapes.get(a.kind)}
    else shapes.set(a.kind,m.figure.geometry);
    g.add(m.figure);m.figure.scale.setScalar(k);
    const sh=fieldShadow(g,k*3.35,k*1.36);sh.position.y=.017;
    Object.assign(a,{g,k,pose:m.pose})
  }
  const hand=group(camera),items=huntingKits.map((_,i)=>fieldProp(hand,i,nature));
  scene.add(camera);hand.visible=false;
  const flare=new T.Sprite(new T.SpriteMaterial({
    map:radial([[0,'#fffde6ff'],[.11,'#ffec93ee'],[.4,'#ff902272'],[1,'#ff9b2800']]),
    transparent:true,blending:T.AdditiveBlending,depthWrite:false
  }));
  flare.position.set(0,.026,-.695);flare.visible=false;hand.add(flare);
  const smoke=new T.Sprite(new T.SpriteMaterial({
    map:radial([[0,'#eee8dfcd'],[.45,'#e5e2dc77'],[1,'#c7c7c500']]),
    transparent:true,opacity:.35,depthWrite:false
  }));
  smoke.visible=false;hand.add(smoke);
  const lootPin=$('#lootPin');
  let closestLoot=null;
  const [chestTag,vanTag]=[$('#benchPin'),$('#vanPin')];
  let labR=1.28,vanObstacles=[],fixed=[];
  function carFits(x,z,yaw,extra=0){
    if(Math.hypot(x,z)>165)return false;
    const sn=Math.sin(yaw),cs=Math.cos(yaw);
    const radius=(ex.s.auto===6?1.39:ex.s.auto===4?1.17:1.12)+extra;
    if(valley.touchesTree(x,z,sn,cs,radius,2.34+extra))return false;
    for(let i=-2;i<=2;i++){
      const u=x+sn*i*.68,v=z+cs*i*.68;
      if(valley.blocked(u,v,radius,true)||ex.wall(u,v,radius))return false;
      for(const f of fixed)if((f.x-u)**2+(f.z-v)**2<(radius+f.r)**2)return false
    }
    return true
  }
  function freeCar(manual=false){
    if(!manual&&carFits(car.x,car.z,heading))return true;
    // Prefer a nearby spot with space to drive away in either direction.
    for(const margin of [.55,0])for(let ring=manual?4:1;ring<=24;ring++){
      const radius=ring*.5;
      for(let i=0;i<16;i++){
        const angle=heading+pi*i/8;
        const x=car.x+radius*Math.sin(angle),z=car.z+radius*Math.cos(angle);
        if(!driving&&Math.hypot(x-player.x,z-player.z)<3)continue;
        if(!carFits(x,z,heading,margin))continue;
        car.set(x,0,z);momentum=heading;speed=turn=0;
        van.root.rotation.y=heading;carBounds();movement.clear();
        say('Машина на свободном месте');return true
      }
    }
    return false
  }
  function park(){
    car.copy(garage);heading=momentum=1.68;turn=speed=0;van.root.rotation.y=heading;carBounds();freeCar()
  }
  function carBounds(){
    vanObstacles=[-1.11,0,1.11].map(d=>({x:car.x+Math.sin(heading)*d,z:car.z+Math.cos(heading)*d,r:1.13}))
  }
  function setCamp(){
    ex.resetBoards();
    const [w,d]=nature.bounds.map(x=>x/10);
    labR=Math.hypot(w,d);
    bench.position.set(w+1.275,0,Math.max(0,d-.61));
    garage.set(-w-2.85,0,-d-2.39);
    fixed=[{x:0,z:0,r:labR+.02},{x:bench.position.x,z:bench.position.z,r:1.03}];
    if((!boot&&!restoredCar)||distance(car,{x:.75,z:d+(canvas.clientWidth<canvas.clientHeight?4.7:2.99)})<2.8||distance(car,fixed[0])<labR+2.6)park();
    else if(!freeCar())park();
    boot=true;
    player.x=.75;player.z=d+(canvas.clientWidth<canvas.clientHeight?4.7:2.99);player.speed=0;
    angle=canvas.clientWidth<canvas.clientHeight?.088:.153;tilt=canvas.clientWidth<canvas.clientHeight?-.062:-.068;
    pan=0;pitch=0
  }
  function enter(){
    ex.seat=false;active=true;root.visible=true;driving=false;
    if(!boot)nature.timeOfDay(hourSetting);
    setCamp();ex.calculate();sound.start();updateHud();van.update(0,0,time,0,night,false,false,false);$('#fieldAlert').hidden=true;
    for(const a of wild.all)pose(a);
    nature.contactMap(player,van.root,bench.position,wild.all);
    camera.far=4200;scene.updateMatrixWorld(true)
  }
  function leave(){
    ex.save?.();ex.hide?.();
    active=root.visible=hand.visible=driving=flare.visible=smoke.visible=false;camera.far=600;speed=turn=flash=0;
    valley.leave();sound.rev(0,false,0);nature.roam(false);movement.clear();document.body.classList.remove('inVan','hasKit')
  }
  function present(){
    const w=canvas.clientWidth,h=canvas.clientHeight,aspect=w/h;
    const fov=driving?(cab?79:aspect<1?79:61):aspect<1?79:62;
    if(driving){
      const theta=heading+pan;
      if(ex.seat){
        ex.turret.rotation.y=pan;eye.set(car.x*10+Math.sin(theta)*16,25,car.z*10+Math.cos(theta)*16);camera.rotation.set(pitch,theta+pi,0,'YXZ')
      }else if(cab){
        eye.set((car.x+.89*Math.sin(heading)+.393*Math.cos(heading))*10,9.52+(ex.bump||0)*10,(car.z+.89*Math.cos(heading)-.393*Math.sin(heading))*10);
        camera.rotation.set(-.135+pitch,theta+pi,0,'YXZ')
      }else{
        const pull=(aspect<1?7.53:6.25)+Math.abs(speed)*.047;
        eye.set((car.x-pull*Math.sin(theta))*10,27.7+pitch*24+(ex.bump||0)*7,(car.z-pull*Math.cos(theta))*10);
        camera.rotation.set(-.301-pitch*.28,theta+pi,0,'YXZ')
      }
    }else{
      eye.set(player.x*10,7.77+ex.jump*10+(ex.ride?1.8:Math.sin(stepTime)*.19*Math.min(1,player.speed)),player.z*10);
      camera.rotation.set(tilt,angle,ex.lean||0,'YXZ')
    }
    camera.fov=fov;camera.aspect=aspect;camera.clearViewOffset();camera.position.copy(eye);
    ex.swayCamera(camera);
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    nature.roam(true,eye);
    if(hand.visible){
      const k=Math.min(1,aspect*1.15),sway=player.speed?Math.sin(stepTime):Math.sin(time*1.79)*.27;
      const kick=Math.pow(flash,6);
      hand.position.set(Math.min(2.16,1.91*aspect)+sway*.051,aspect<1?-1.94:-1.67+sway*.048,-4.26+kick*.41);
      hand.scale.setScalar(5.58*k);
      hand.rotation.set((aspect<1?.397:.194)+kick*.129,.29+kick*.016,-.026+.009*sway);
      flare.visible=flash>.82;
      flare.scale.setScalar(.25+.16*kick);
      smoke.visible=flash>0&&flash<.97;
      smoke.scale.setScalar(.11+(1-flash)*.31);
      smoke.position.set((1-flash)*.12,.036+(1-flash)*.23,-.76-(1-flash)*.15);
      smoke.material.opacity=.29*flash;
      ex.animateHand(hand);hand.updateMatrixWorld(true)
    }
    if(ex.seat)$('#reticle').hidden=false;
    else if(driving)$('#reticle').hidden=true;
    if(!driving){
      pin(chestTag,bench.position,1.39,'Снаряжение',aspect);
      pin(vanTag,car,2.67,vehicles[ex.s.auto],aspect);
      const looking=aim(0,0,.009);
      $('#wildLook').hidden=!looking;
      if(looking)set('#wildLook',looking.spec.name+' · '+Math.round(distance(looking,player))+' м'+(looking.flight?' · Тревога':''))
    }
    showLoot(w,h)
  }
  const projected=vec(),axis=vec();
  function showLoot(W,H){
    let best=Infinity;
    closestLoot=null;
    for(const a of wild.all){
      if(a.life!=='down')continue;
      const d=distance(player,a);
      if(d<best){best=d;closestLoot=a}
    }
    if(!closestLoot||driving){lootPin.hidden=true;return}
    const a=closestLoot,near=best<=2.8;
    projected.set(a.x*10,Math.max(.9,a.k*2.35)-7.65,a.z*10).project(camera);
    const x=(projected.x+1)*W/2,y=(1-projected.y)*H/2;
    const inView=projected.z<1&&projected.z>-1&&x>0&&x<W&&y>35&&y<H-56;
    lootPin.hidden=false;lootPin.classList.toggle('ready',near);
    lootPin.classList.toggle('offscreen',!inView);
    lootPin.disabled=!near;
    const msg=near?'Забрать · '+a.spec.name:a.spec.name+' · '+Math.ceil(best)+' м';
    set('#lootText',msg);
    const pad=lootPin.offsetWidth*.5+9;
    lootPin.style.left=(near||!inView?W/2:clamp(x,pad,W-pad))+'px';
    const centered=inView&&Math.abs(x-W/2)<pad+20;
    if(near||centered&&Math.abs(y-H/2)<102)$('#wildLook').hidden=true;
    const below=inView&&!near&&y+93<H-67&&(y<142||centered&&y>H/2-66);
    lootPin.classList.toggle('below',below);
    const gap=40+Math.min(36,a.k*H*.19/best);
    const labelY=below?Math.max(y+gap,centered&&y>H/2-66?H/2+57:0):y-gap;
    lootPin.style.top=(near?H*.65:!inView?Math.max(104,H-158):clamp(labelY,82,H-94))+'px'
  }
  function takeTrophy(){
    if(driving||!closestLoot||!wild.collect(closestLoot,player))return;
    const a=closestLoot;
    trophies[a.kind]++;a.g.visible=false;lootPin.hidden=true;closestLoot=null;
    const completed=trophies.every(Boolean)&&trophies[a.kind]===1;
    sound.sound('collect');
    say(completed?'Собраны трофеи всех шести видов!':a.spec.name+' · Трофей в журнале');
    updateHud()
  }
  function pin(button,p,up,name,aspect){
    const d=distance(player,p),W=canvas.clientWidth,H=canvas.clientHeight;
    projected.set(p.x*10,up*10-7.65,p.z*10).project(camera);
    const x=(projected.x+1)*W/2,y=(1-projected.y)*H/2;
    const show=d<11&&projected.z<1&&projected.z>-1&&Math.abs(projected.x)<(aspect<1?1.95:1.22)&&y>0&&y<H*.86;
    button.hidden=!show;
    if(!show)return;
    const bias=button===chestTag?1:-1;
    const vw=button.offsetWidth*.5+10;
    button.style.left=clamp(x,vw,W-vw)+'px';
    button.style.top=clamp(y+(aspect<1?bias*7:0),69,H-115)+'px';
    const txt=name+' · '+Math.max(1,Math.round(d))+' м';
    if(button.lastChild.textContent!==txt)button.lastChild.textContent=txt
  }
  function look(dx,dy){
    if(driving){pan-=dx*.006;if(cab&&!ex.seat)pan=clamp(pan,-1.03,1.03);pitch=clamp(pitch+dy*(cab||ex.seat?-.004:.004),-.45,.47)}
    else{angle-=dx*.0046;tilt=clamp(tilt-dy*.0046,-1.47,1.36)}
  }
  function walk(dt){
    const ax=+movement.has('d')-movement.has('a'),az=+movement.has('s')-movement.has('w');
    angle+=(+movement.has('left')-movement.has('right'))*dt*1.81;
    tilt=clamp(tilt+(+movement.has('up')-movement.has('down'))*dt*1.39,-1.47,1.36);
    player.speed=ax||az?ex.ride?ex.ride.speed:movement.has('shift')&&!ex.exhausted&&ex.s.energy>1?5.3:2.55:0;
    const step=dt*player.speed/Math.max(1,Math.hypot(ax,az));
    const dx=(ax*Math.cos(angle)+az*Math.sin(angle))*step,dz=(-ax*Math.sin(angle)+az*Math.cos(angle))*step;
    const [w,d]=nature.bounds.map(v=>v*.1);
    function free(x,z){
      const next={x,z};
      if(Math.abs(x)<w+.23&&Math.abs(z)<d+.23)return false;
      if(Math.abs(x-bench.position.x)<1.132&&Math.abs(z-bench.position.z)<.733)return false;
      return Math.hypot(x,z)<168&&!ex.wall(x,z,.21)&&!valley.blocked(x,z,.26)&&!vanObstacles.some(o=>distance(next,o)<1.41)
    }
    if(free(player.x+dx,player.z))player.x+=dx;
    if(free(player.x,player.z+dz))player.z+=dz;
    stepTime+=step*4.3
  }
  let momentum=0;
  function drive(dt){
    if(!carFits(car.x,car.z,heading)){if(!freeCar())park();return true}
    const cfg=ex.s,road=valley.surface(car.x,car.z),grip=(road===1?1.18:road===2?.82:.66)*(valley.rainy?.72:1)*(cfg.wheel===2&&!road?1.23:cfg.wheel===0&&road===1?1.12:1);
    const go=+movement.has('w')-movement.has('s'),steer=+movement.has('a')-movement.has('d');
    const brake=movement.has('space')||go*speed<0;
    const power=(.76+.12*cfg.motor)*[1,1.08,1.23,1,.84,.9,.72][cfg.auto]*(cfg.cage?.91:1)*(1-cfg.damage*.006)*(ex.boost||1);
    const goal=!cfg.fuel||ex.seat||movement.has('space')?0:go>0?14.1*power:go<0?-5.25:0;
    ex.slide=movement.has('space')&&Math.abs(speed)>3&&Math.abs(steer)>.01;
    const accel=ex.seat?100:brake?ex.slide?3.7:13.5:go?5.1*power*grip:3.85;
    speed+=clamp(goal-speed,-accel*dt,accel*dt);
    turn+=(steer*.58-turn)*Math.min(1,dt*6.4);
    if(ex.seat){speed=0;turn=0}
    if(Math.abs(speed)<.42)momentum=heading;
    const yaw=speed*dt*Math.tan(turn)*(ex.slide?1.85:1)/(2.41+Math.abs(speed)*.27);
    momentum+=fieldAngle(heading+yaw-momentum)*Math.min(1,dt*grip*(ex.slide?1.24:9.5-cfg.balance));
    const steps=Math.max(1,Math.ceil(Math.abs(speed*dt)/.18));
    let contact=false;
    for(let i=0;i<steps&&speed!==0;i++){
      const dx=Math.sin(momentum)*speed*dt/steps,dz=Math.cos(momentum)*speed*dt/steps;
      const x=car.x+dx,z=car.z+dz,next=heading+yaw/steps;
      if(carFits(x,z,next)){car.x=x;car.z=z;heading=next;continue}
      // A turn can swing the rear into a trunk even when reversing straight is safe.
      if(next!==heading&&carFits(x,z,heading)){car.x=x;car.z=z;momentum=heading;continue}
      const slideX=Math.abs(dx)>.12*Math.abs(speed*dt/steps)&&carFits(x,car.z,heading);
      const slideZ=Math.abs(dz)>.12*Math.abs(speed*dt/steps)&&carFits(car.x,z,heading);
      if(slideX||slideZ){
        if(slideX&&(!slideZ||Math.abs(dx)>Math.abs(dz)))car.x=x;
        else car.z=z;
        if(carFits(car.x,car.z,next))heading=next;
        contact=true;continue
      }
      if(Math.abs(speed)>3)cfg.damage=Math.min(100,cfg.damage+Math.abs(speed)*(cfg.cage?.5:1));
      speed=turn=0;momentum=heading;
      if(time>sayUntil)say('Препятствие · Назад или карта → Вытолкнуть машину',2)
    }
    if(contact)speed*=Math.exp(-dt*3);
    carBounds();
    van.root.rotation.y=heading;
    call-=dt;
    if(call<=0){ex.foes.noise(car.x,car.z,12+Math.abs(speed)*2);wild.sound(car.x,car.z,'engine',8.5+Math.abs(speed)*1.39);call=.4}
    return brake
  }
  function pose(a){
    a.g.visible=a.life!=='collected';
    if(!a.g.visible)return;
    const away=distance(driving?car:player,a);
    a.g.visible=away<[52,76,108,165][fieldPrefs.quality];
    if(!a.g.visible)return;
    a.g.position.set(a.x,0,a.z);a.g.rotation.y=-a.yaw;
    if(away<32||a.life!=='roaming'||time>=(a.nextPose||0)){a.pose(a,time+a.seed);a.nextPose=time+.11}
  }
  function step(dt,paused){
    if(!active)return;
    sound.rev(speed,driving&&!paused,time);
    if(paused)return;
    time+=dt;cool=Math.max(0,cool-dt);flash=Math.max(0,flash-dt*2.35);
    const braking=driving?drive(dt):walk(dt);
    valley.update(dt,time,driving?car:player);
    ex.tick(dt,time);
    night=valley.dark;
    van.update(speed,turn,time,dt,night,driving,braking,driving&&cab&&!ex.seat);
    ex.chassis(dt);
    wild.step(dt,driving?{x:car.x,z:car.z,speed:Math.abs(speed)}:player,[...fixed,...vanObstacles,...valley.obstacles]);
    for(const a of wild.all)pose(a);
    if(time>sayUntil&&!$('#fieldAlert').hidden)$('#fieldAlert').hidden=true;
    if(time>hudAt){hudAt=time+.074;nature.contactMap(driving?car:player,van.root,bench.position,wild.all,fieldPrefs.outbreak?ex.foes.horde:[]);drawMap($('#radar'))}
  }

  function updateHud(){
    document.body.classList.toggle('inVan',driving);
    $('#cab').setAttribute('aria-pressed',String(driving&&cab));
    document.body.classList.toggle('hasKit',!driving&&equipped>=0);
    for(const id of ['#parkVan','#horn','#cab','#speedDial'])$(id).hidden=!driving;
    for(const id of ['#kitState','#huntShot','#reticle'])$(id).hidden=driving||equipped<0;
    lootPin.hidden=chestTag.hidden=vanTag.hidden=$('#wildLook').hidden=true;
    hand.visible=!driving&&equipped>=0;
    items.forEach((v,i)=>v.visible=i===equipped);
    bench.userData.items.forEach((item,i)=>item.visible=i!==stowed);
    if(!driving&&equipped<0&&stowed>=0){
      $('#kitState').hidden=false;set('#kitState','Взять · '+huntingKits[stowed].name);$('#kitState').title='Достать ружьё'
    }
    if(equipped>=0){
      const k=huntingKits[equipped];
      $('#kitState').innerHTML='<i style="background:#'+k.color.toString(16)+'"></i>'+k.name+(k.melee?'':'<b>'+ammo[equipped]+' / '+k.limit+'</b>');
      $('#kitState').title='Убрать из рук'
    }
    set('#walkHint',driving?'WASD · Езда　 Пробел · Тормоз　 C · Камера':equipped>=0?'ЛКМ · Действие　 R · Забрать　 Q · Убрать':'WASD · Ходьба　 Shift · Бег　 Мышь · Обзор');
    set('#safariCount',trophies.filter(Boolean).length+' / 6');
    drawMap($('#radar'))
  }
  function kitMenu(){
    if(driving)return;
    if(distance(player,bench.position)>11){say('Подойдите к столу снаряжения · '+Math.round(distance(player,bench.position))+' м');return}
    const cards=huntingKits.map((k,i)=>k.melee?'':'<button data-kit="'+i+'"><i style="--cell:#'+k.color.toString(16)+'"></i><span>'+k.name+'<small>'+k.detail+'</small><small>Патроны · '+(seenKit[i]?ammo[i]:k.limit)+' / '+k.limit+'</small></span><b>'+(equipped===i?'В руках':'Взять')+'</b></button>').join('');
    showDialog('Охотничий лагерь','<div class="fieldChoices">'+cards+'<button id="supply">'+icon('TableProperties')+'Пополнить патроны</button></div><p>После попадания зверь падает. Подойдите к нему и заберите трофей. В журнале отмечаются все шесть видов.</p>');
    all('[data-kit]').forEach(b=>b.onclick=()=>{
      const i=+b.dataset.kit;
      if(!seenKit[i]){ammo[i]=huntingKits[i].limit;seenKit[i]=true}
      stowed=equipped=i;cool=0;sound.sound('kit');modal.close();updateHud();
      say(huntingKits[i].name+' · Патроны '+ammo[i]+' / '+huntingKits[i].limit,1.45)
    });
    $('#supply').onclick=()=>{
      for(const [i,k] of huntingKits.entries())if(!k.melee)ammo[i]=k.limit;
      sound.sound('kit');updateHud();
      all('[data-kit]').forEach(el=>{const i=+el.dataset.kit;el.querySelector('small:last-child').textContent='Патроны · '+ammo[i]+' / '+huntingKits[i].limit});
      $('#supply').textContent='Боезапас пополнен';$('#supply').disabled=true
    }
  }
  function board(){
    if(ex.s.locked&&!driving){say("Двери заперты · J или вкладка «Электрика»");return}
    if(!driving&&distance(car,player)>11){say('Подойдите к УАЗу · '+Math.round(distance(car,player))+' м');return}
    if(driving){
      const places=[1,-1].flatMap(s=>[.73,0,-1.2].map(d=>({
        x:car.x+Math.cos(heading)*s*1.83+Math.sin(heading)*d,
        z:car.z-Math.sin(heading)*s*1.83+Math.cos(heading)*d
      })));
      const choice=places.find(p=>fixed.every(b=>distance(b,p)>b.r+.42)&&Math.hypot(p.x,p.z)<168&&!ex.wall(p.x,p.z,.28)&&!valley.blocked(p.x,p.z,.26));
      if(!choice){say('Нет места для выхода');return}
      Object.assign(player,choice,{speed:0});
      angle=heading+pi;tilt=-.115;
      driving=false;speed=turn=0;sound.rev(0,false,time)
    }else{
      if(ex.ride)ex.ride.use();
      driving=true;cab=false;pan=pitch=0;
      sound.sound('start');wild.sound(car.x,car.z,'engine',16);call=.55;
      speed=turn=0;set('#speedDial','0 км/ч')
    }
    flash=0;movement.clear();updateHud();$('#fieldAlert').hidden=true
  }
  function horn(){
    if(!driving)return;
    ex.foes.noise(car.x,car.z,54);sound.sound('horn');const n=wild.sound(car.x,car.z,'horn',34);
    say(n?'Звери услышали гудок · '+n:'Гудок',1.33)
  }
  function switchCam(){if(driving){cab=!cab;pitch=pan=0;$('#cab').setAttribute('aria-pressed',String(cab))}}
  function stow(){
    if(driving)return;
    if(stowed<0){kitMenu();return}
    equipped=equipped<0?stowed:-1;updateHud()
  }
  function sight(x,y){
    return axis.set(x,y,.5).unproject(camera).sub(eye).normalize()
  }
  function aim(x,y,arc){
    const dir=sight(x,y);
    let winner=null,best=equipped<0?50:(huntingKits[equipped].reach??2.7);
    for(const a of wild.all){
      if(a.life!=='roaming')continue;
      const v=vec(a.x-player.x,.78*a.k-(eye.y+7.65)/10,a.z-player.z),d=v.dot(dir);
      if(d<.32||d>=best)continue;
      const miss=v.addScaledVector(dir,-d).length();
      if(miss>Math.max(.25,a.k*.58)+d*arc)continue;
      const blocked=vanObstacles.some(o=>{
        const ox=o.x-player.x,oz=o.z-player.z,dist=dir.x*ox+dir.z*oz;
        return dist>0&&dist<d&&Math.abs(ox*dir.z-oz*dir.x)<o.r&&dir.y*dist<.62
      });
      if(!blocked){
        const y0=(eye.y+7.65)/10;
        // Ignore game objects behind the tables.
        const between=(x,z,w,h,top)=>{
          if(dir.y>=-.0001)return false;
          const at=(top-y0)/dir.y;
          return at>0&&at<d&&Math.abs(player.x+dir.x*at-x)<w&&Math.abs(player.z+dir.z*at-z)<h
        };
        const [w,h]=nature.bounds;
        if(between(0,0,w/10,h/10,.76)||between(bench.position.x,bench.position.z,.89,.46,.88))continue;
        if(valley.clear(player,a,ex.wall)){winner=a;best=d}
      }
    }
    return winner
  }
  function fire(x=0,y=0){
    if(!active||modal.open||driving||equipped<0||cool>0)return;
    if(huntingKits[equipped].melee){ex.swing(x,y);return}
    if(!ammo[equipped]){say('Патроны закончились · Вернитесь в лагерь');return}
    const kit=huntingKits[equipped],a=aim(x,y,.009);
    sound.sound(equipped);
    ammo[equipped]--;cool=kit.delay;flash=1;
    const enemy=ex.pickTarget(sight(x,y),a?Math.min(distance(player,a),kit.reach):kit.reach);
    if(enemy)ex.hitTarget(enemy,2);
    ex.foes.noise(player.x,player.z,kit.noise);
    const dropped=!enemy&&wild.down(a);
    wild.sound(player.x,player.z,'shot',kit.noise);
    if(dropped)say(a.spec.name+' · Попадание',1.25);
    updateHud()
  }
  function tap(x,y){
    if(driving){if(ex.seat)ex.pulse();else if(ex.s.auto===3||ex.s.auto===6||ex.s.roof)ex.keys.KeyT();return}
    const X=x/canvas.clientWidth*2-1,Y=1-y/canvas.clientHeight*2;
    const dir=sight(X,Y),from=vec(player.x,1.542,player.z);
    const touch=(p,y,r)=>{
      const v=vec(p.x,y,p.z).sub(from),d=v.dot(dir);
      return d>0&&d<11&&v.addScaledVector(dir,-d).length()<r
    };
    if(touch(bench.position,.89,.76)){kitMenu();return}
    if(touch(car,1.21,1.82)){board();return}
    if(equipped>=0)fire(X,Y);
    else{
      const a=aim(X,Y,.025);
      if(a)say(a.spec.name+' · '+Math.round(distance(player,a))+' м')
    }
  }
  function drawMap(el,large=false){
    const c=el.getContext('2d'),size=el.width;
    const p=driving?car:player;
    const scale=large?size/366:size/61,mid=size*.5;
    const sx=x=>mid+(x-(large?0:p.x))*scale,sz=z=>mid+(z-(large?0:p.z))*scale;
    c.clearRect(0,0,size,size);
    const circle=(x,y,r,fill,line)=>{
      c.beginPath();c.arc(x,y,r,0,pi*2);if(fill){c.fillStyle=fill;c.fill()}
      if(line){c.strokeStyle=line;c.lineWidth=2;c.stroke()}
    };
    c.fillStyle='#182e2c';c.fillRect(0,0,size,size);
    const rng=fieldSeed(411);
    for(let i=0;i<165;i++)circle(sx(rng()*200-100),sz(rng()*200-100),scale*(1+rng()*6),'#829a6919');
    c.strokeStyle='#cbe1b91f';c.lineWidth=1.5;
    for(let i=-165;i<=165;i+=large?15:10){
      c.beginPath();c.moveTo(sx(i),0);c.lineTo(sx(i),size);c.moveTo(0,sz(i));c.lineTo(size,sz(i));c.stroke()
    }
    circle(sx(0),sz(33),36*scale,null,'#c7af788c');
    valley.map(c,sx,sz,scale,large);
    for(const paint of ex.maps)paint(c,sx,sz,scale,large);
    circle(sx(0),sz(0),168*scale,null,'#d7e08b82');
    if(!large)circle(mid,mid,mid*.63,null,'#e1ead52b');
    for(const a of wild.all){
      if(a.life==='collected')continue;
      const x=sx(a.x),y=sz(a.z);
      if(a.life==='down'||a.life==='falling'){
        c.save();c.translate(x,y);c.rotate(pi/4);
        const d=large?15:8;c.fillStyle='#ffcb6e';c.fillRect(-d,-d,2*d,2*d);
        c.strokeStyle='#442b13';c.strokeRect(-d,-d,2*d,2*d);
        c.restore();continue
      }
      circle(x,y,large?11:5.7,a.flight?'#ffa34c':'#f6deb0','#40301a');
      if(large){c.font='bold 19px Arial';c.fillStyle='#192e2a';c.textAlign='center';c.fillText(a.kind+1,x,y+6)}
    }
    for(const [l,color] of [[bench.position,'#76eddf'],[car,'#ffb451']]){
      c.fillStyle=color;c.fillRect(sx(l.x)-7,sz(l.z)-7,14,14)
    }
    c.save();c.translate(sx(p.x),sz(p.z));c.rotate(driving?pi-heading-pan:-angle);
    c.beginPath();c.moveTo(0,-18);c.lineTo(13,13);c.lineTo(0,7);c.lineTo(-13,13);c.closePath();
    c.fillStyle='#fff';c.fill();c.strokeStyle='#113139';c.lineWidth=2;c.stroke();c.restore();
    c.fillStyle='#ffffff';c.font='bold 24px Arial';c.textAlign='center';c.fillText('С',mid,30)
  }
  function journal(){
    const list=species.map((s,i)=>{
      const range=Math.round(Math.min(...wild.all.filter(a=>a.kind===i&&a.life==='roaming').map(a=>distance(driving?car:player,a))));
      return '<div><strong>'+(i+1)+'. '+s.name+'</strong><b>'+(Number.isFinite(range)?range+' м':'—')+' · '+trophies[i]+' ✓</b><small>'+s.habit+'</small></div>'
    }).join('');
    showDialog('Карта и журнал трофеев','<div class="fieldBook"><div><canvas id="bigMap" width="640" height="640"></canvas><div class="mapKey">■ Стол　 <b>■ Авто　◆ Добыча</b>　● Звери<br>Фиолетовый ромб — препарат · Зелёный квадрат — припасы · Красная точка — заражённый</div><button id="freeVan">Вытолкнуть машину</button><button id="recallVan" class="active">Вернуть машину к столу</button><button id="newHunt">Начать новую охоту</button></div><section>'+list+'</section></div>');
    drawMap($('#bigMap'),true);
    $('#newHunt').onclick=()=>{
      showDialog('Начать новую охоту?', '<p>Звери вернутся на поле, а счётчик трофеев обнулится. Электрическая цепь сохранится.</p><div class="actions"><button id="keepHunt">Отмена</button><button id="resetHunt" class="primary">Начать</button></div>');
      $('#keepHunt').onclick=journal;
      $('#resetHunt').onclick=()=>{
        wild.reset();trophies.fill(0);closestLoot=null;cool=flash=0;
        for(const [i,k] of huntingKits.entries())if(!k.melee)ammo[i]=k.limit;
        for(const a of wild.all)pose(a);
        modal.close();updateHud();say('Новая охота · В поле 19 животных')
      }
    };
    $('#freeVan').onclick=()=>{
      if(!freeCar(true)){say('Нет места рядом · Верните машину к столу');modal.close();return}
      ex.save?.();modal.close()
    };
    $('#recallVan').onclick=()=>{park();if(driving){pan=pitch=0;cab=false}if(distance(player,car)<3)setCamp();modal.close();say('Машина у лаборатории')}
  }
  function key(e){
    if(e.code==='ShiftLeft'||e.code==='ShiftRight'){movement.add('shift');return}
    if(e.code==='Space'&&driving){if(ex.seat)ex.pulse();else movement.add('space');return}
    if(e.repeat)return;
    if(ex.keys[e.code]){ex.keys[e.code]();return}
    const actions={KeyE:()=>ex.use()||kitMenu(),KeyR:takeTrophy,KeyF:board,KeyC:switchCam,KeyH:horn,KeyQ:stow,KeyM:journal,Space:ex.leap};
    actions[e.code]?.()
  }
  function release(e){
    if(e.code.startsWith('Shift'))movement.delete('shift');
    if(e.code==='Space')movement.delete('space')
  }
  const ex=expedition({garagePoint:garage,get home(){return {x:.75,z:nature.bounds[1]/10+(canvas.clientWidth<canvas.clientHeight?4.7:2.99)}},root,scene,camera,hand,bench,van,nature,player,car,movement,valley,say,wild,sound,ammo,trophies,seenKit,items3d:items,updateHud,kitMenu,board,park,fire,aim,sight,
    get driving(){return driving},get cab(){return cab},get heading(){return heading},get speed(){return speed},get angle(){return angle},get equipped(){return equipped},
    equip(i){stowed=equipped=i;cool=0;updateHud()},
    moveCar(x,z,yaw){restoredCar=true;car.set(x,0,z);heading=momentum=yaw;van.root.rotation.y=yaw;carBounds();if(boot&&!freeCar())park()},
    respawn(){driving=false;speed=0;setCamp();updateHud()}
  });
  lootPin.onclick=takeTrophy;
  chestTag.onclick=kitMenu;vanTag.onclick=board;$('#parkVan').onclick=board;
  $('#huntShot').onclick=()=>fire();$('#kitState').onclick=stow;
  $('#safariBook').onclick=$('#smallMap').onclick=journal;
  $('#horn').onclick=horn;$('#cab').onclick=switchCam;
  $('#fieldSettings').onclick=()=>$('#settings').click();
  $('#safariAudio').onclick=()=>{sound.toggle();$('#safariAudio').setAttribute('aria-pressed',String(sound.enabled))};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)sound.rev(0,false,time)});
  return {ex,enter,leave,present,step,look,key,release,tap,get driving(){return driving},get speed(){return speed},
    get animals(){return wild.all},get scores(){return trophies},get ammo(){return ammo},get equipped(){return equipped},player,car}
}
