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
  function sound(id){
    start();
    if(id==='horn'){tone(320,304,.72,.24,'square');tone(405,398,.72,.18,'triangle')}
    else if(id==='hit'){tone(702,921,.16,.29);tone(998,1345,.33,.23,'sine',.102)}
    else if(id==='start'){tone(37,111,.5,.27,'sawtooth')}
    else if(id==='kit'){tone(430,601,.21,.23);tone(830,980,.26,.18,'sine',.115)}
    else if(id===1){tone(181,42,.61,.8,'triangle');tone(822,124,.39,.29)}
    else{tone(1602,213,.19,.38);tone(427,82,.24,.31,'triangle')}
  }
  function rev(speed,active,t){
    if(!ctx||!motor)return;
    motor.gain.setTargetAtTime(enabled&&active?.17+Math.min(.11,Math.abs(speed)*.01):0,ctx.currentTime,.053);
    const f=41+Math.abs(speed)*5.5+Math.sin(17*t)*1.6;
    engine.frequency.setTargetAtTime(f,ctx.currentTime,.044);
    engineHiss.frequency.setTargetAtTime(2.07*f,ctx.currentTime,.044)
  }
  return {start,sound,rev,get enabled(){return enabled},toggle(){enabled=!enabled;if(enabled)start();if(bus)bus.gain.value=enabled?.42:0}}
}
function createField({scene,camera,canvas,nature,movement,eye}){
  const root=group(scene,0,-7.65,0);root.scale.setScalar(10);root.visible=false;
  const sound=fieldAudio(),wild=animalSimulation(),van=fieldVan(root,nature),bench=kitBench(root,nature.topMat);
  const animalLayer=group(root),car=van.root.position,player={x:0,z:0,speed:0},clamp=T.MathUtils.clamp;
  const rand=fieldSeed(9252),distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const garage=vec(),tags=Array(6).fill(0),ammo=[0,0],seenKit=[false,false];

  let time=0,turn=0,speed=0,driving=false,cab=false,heading=.83,pan=0,pitch=0;
  let angle=0,tilt=0,night=false,equipped=-1,stowed=-1,cool=0,call=0,hudAt=0,sayUntil=0;
  let flash=0,hit=false,stepTime=0,active=false,boot=false;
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
  const hand=group(camera),items=[lightTagger(hand,0),lightTagger(hand,1)];
  scene.add(camera);hand.visible=false;
  const pulse=group(root),glow=new T.MeshBasicMaterial({transparent:true,opacity:.8,depthWrite:false,blending:T.AdditiveBlending});
  const ray=new T.Mesh(new T.CylinderGeometry(.019,.007,1,7),glow);
  const halo=new T.Mesh(new T.TorusGeometry(.36,.026,7,32),glow);
  pulse.add(ray,halo);pulse.visible=false;
  const [chestTag,vanTag]=[$('#benchPin'),$('#vanPin')];
  let labR=1.28,vanObstacles=[],fixed=[];
  function park(){
    car.copy(garage);heading=1.68;turn=speed=0;van.root.rotation.y=heading;carBounds()
  }
  function carBounds(){
    vanObstacles=[-1.11,0,1.11].map(d=>({x:car.x+Math.sin(heading)*d,z:car.z+Math.cos(heading)*d,r:1.13}))
  }
  function setCamp(){
    const [w,d]=nature.bounds.map(x=>x/10);
    labR=Math.hypot(w,d);
    bench.position.set(w+1.275,0,Math.max(0,d-.61));
    garage.set(-w-2.85,0,-d-2.39);
    fixed=[{x:0,z:0,r:labR+.02},{x:bench.position.x,z:bench.position.z,r:1.03}];
    if(!boot||distance(car,{x:.75,z:d+(canvas.clientWidth<canvas.clientHeight?4.7:2.99)})<2.8||distance(car,fixed[0])<labR+2.6)park();
    boot=true;
    player.x=.75;player.z=d+(canvas.clientWidth<canvas.clientHeight?4.7:2.99);player.speed=0;
    angle=canvas.clientWidth<canvas.clientHeight?.088:.153;tilt=canvas.clientWidth<canvas.clientHeight?-.062:-.068;
    pan=0;pitch=0
  }
  function enter(){
    active=true;root.visible=true;driving=false;
    if(!boot)nature.timeOfDay(hourSetting);
    setCamp();sound.start();updateHud();van.update(0,0,time,0,night,false,false,false);$('#fieldAlert').hidden=true;
    for(const a of wild.all)pose(a);
    nature.contactMap(player,van.root,bench.position,wild.all);
    camera.far=2400;scene.updateMatrixWorld(true)
  }
  function leave(){
    active=root.visible=hand.visible=driving=pulse.visible=false;camera.far=600;speed=turn=flash=0;
    sound.rev(0,false,0);nature.roam(false);movement.clear();document.body.classList.remove('inVan','hasKit')
  }
  function present(){
    const w=canvas.clientWidth,h=canvas.clientHeight,aspect=w/h;
    const fov=driving?(cab?79:aspect<1?79:61):aspect<1?79:62;
    if(driving){
      const theta=heading+pan;
      if(cab){
        eye.set((car.x+.89*Math.sin(heading)+.393*Math.cos(heading))*10,9.52,(car.z+.89*Math.cos(heading)-.393*Math.sin(heading))*10);
        camera.rotation.set(-.135+pitch,theta+pi,0,'YXZ')
      }else{
        const pull=aspect<1?7.53:6.25;
        eye.set((car.x-pull*Math.sin(theta))*10,27.7+pitch*24,(car.z-pull*Math.cos(theta))*10);
        camera.rotation.set(-.301-pitch*.28,theta+pi,0,'YXZ')
      }
    }else{
      eye.set(player.x*10,7.77+Math.sin(stepTime)*.19*Math.min(1,player.speed),player.z*10);
      camera.rotation.set(tilt,angle,0,'YXZ')
    }
    camera.fov=fov;camera.aspect=aspect;camera.clearViewOffset();camera.position.copy(eye);
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    nature.roam(true,eye);
    if(hand.visible){
      const k=Math.min(1,aspect*.87);
      hand.position.set(Math.min(2.7,1.74*aspect),-1.64-(aspect<1?.67:0)+Math.sin(stepTime)*.067,-3.84+flash*.35);
      hand.scale.setScalar(5.78*k);hand.rotation.set(.053+flash*.29,.22,-.08);
      hand.updateMatrixWorld(true)
    }
    if(!driving){
      pin(chestTag,bench.position,1.39,'Снаряжение',aspect);
      pin(vanTag,car,2.67,'УАЗ',aspect);
      const looking=aim(0,0,.015);
      $('#wildLook').hidden=!looking;
      if(looking)set('#wildLook',looking.spec.name+' · '+Math.round(distance(looking,player))+' м'+(looking.tagged?' ✓':looking.flight?' · Тревога':''))
    }
  }
  const projected=vec(),axis=vec();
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
    if(driving){pan-=dx*.006;if(cab)pan=clamp(pan,-1.03,1.03);pitch=clamp(pitch+dy*(cab?-.004:.004),-.45,.47)}
    else{angle-=dx*.0046;tilt=clamp(tilt-dy*.0046,-1.47,1.36)}
  }
  function walk(dt){
    const ax=+movement.has('d')-movement.has('a'),az=+movement.has('s')-movement.has('w');
    angle+=(+movement.has('left')-movement.has('right'))*dt*1.81;
    tilt=clamp(tilt+(+movement.has('up')-movement.has('down'))*dt*1.39,-1.47,1.36);
    player.speed=ax||az?movement.has('shift')?5.3:2.55:0;
    const step=dt*player.speed/Math.max(1,Math.hypot(ax,az));
    const dx=(ax*Math.cos(angle)+az*Math.sin(angle))*step,dz=(-ax*Math.sin(angle)+az*Math.cos(angle))*step;
    const [w,d]=nature.bounds.map(v=>v*.1);
    function free(x,z){
      const next={x,z};
      if(Math.abs(x)<w+.23&&Math.abs(z)<d+.23)return false;
      if(Math.abs(x-bench.position.x)<1.132&&Math.abs(z-bench.position.z)<.733)return false;
      return Math.hypot(x,z)<90&&!vanObstacles.some(o=>distance(next,o)<1.41)
    }
    if(free(player.x+dx,player.z))player.x+=dx;
    if(free(player.x,player.z+dz))player.z+=dz;
    stepTime+=step*4.3
  }
  function drive(dt){
    const go=+movement.has('w')-movement.has('s'),steer=+movement.has('a')-movement.has('d');
    const brake=movement.has('space')||go*speed<0;
    const goal=movement.has('space')?0:go>0?14.1:go<0?-5.25:0;
    const accel=brake?13.5:go?5.1:3.85;
    speed+=clamp(goal-speed,-accel*dt,accel*dt);
    turn+=(steer*.58-turn)*Math.min(1,dt*6.4);
    if(Math.abs(speed)>1){pan*=Math.exp(-dt*2);pitch*=Math.exp(-dt*1.37)}
    const last=heading,oldX=car.x,oldZ=car.z;
    heading+=speed*dt*Math.tan(turn)/(2.41+Math.abs(speed)*.27);
    car.x+=Math.sin(heading)*speed*dt;car.z+=Math.cos(heading)*speed*dt;carBounds();
    if(Math.hypot(car.x,car.z)>87||vanObstacles.some(o=>fixed.some(f=>distance(o,f)<o.r+f.r))){
      car.x=oldX;car.z=oldZ;heading=last;speed=0;carBounds();
      if(time>sayUntil)say(Math.hypot(car.x,car.z)>85?'Край поля · Развернитесь':'Препятствие · Смените направление',1.8)
    }
    van.root.rotation.y=heading;
    call-=dt;
    if(call<=0){wild.sound(car.x,car.z,'engine',8.5+Math.abs(speed)*1.39);call=.4}
    return brake
  }
  function pose(a){
    a.g.position.set(a.x,0,a.z);a.g.rotation.y=-a.yaw;
    a.pose(a,time+a.seed)
  }
  function step(dt,paused){
    if(!active)return;
    sound.rev(speed,driving&&!paused,time);
    if(paused)return;
    time+=dt;cool=Math.max(0,cool-dt);flash=Math.max(0,flash-dt*4.61);
    const braking=driving?drive(dt):walk(dt);
    night=hourSetting<6.45||hourSetting>17.8;
    van.update(speed,turn,time,dt,night,driving,braking,driving&&cab);
    wild.step(dt,driving?{x:car.x,z:car.z,speed:Math.abs(speed)}:player,[...fixed,...vanObstacles]);
    for(const a of wild.all)pose(a);
    pulse.visible=flash>0;
    if(flash>0){halo.scale.setScalar(.52+(1-flash)*(hit?2:1.16));glow.opacity=flash*.96}
    if(time>sayUntil&&!$('#fieldAlert').hidden)$('#fieldAlert').hidden=true;
    if(time>hudAt){hudAt=time+.074;nature.contactMap(driving?car:player,van.root,bench.position,wild.all);drawMap($('#radar'));if(driving)set('#speedDial',Math.round(Math.abs(speed)*3.6)+' км/ч'+(speed<0?' · R':''))}
  }

  function updateHud(){
    document.body.classList.toggle('inVan',driving);
    $('#cab').setAttribute('aria-pressed',String(driving&&cab));
    document.body.classList.toggle('hasKit',!driving&&equipped>=0);
    for(const id of ['#parkVan','#horn','#cab','#speedDial'])$(id).hidden=!driving;
    for(const id of ['#kitState','#tagPulse','#reticle'])$(id).hidden=driving||equipped<0;
    chestTag.hidden=vanTag.hidden=$('#wildLook').hidden=true;
    hand.visible=!driving&&equipped>=0;
    items.forEach((v,i)=>v.visible=i===equipped);
    bench.userData.items.forEach((item,i)=>item.visible=i!==stowed);
    if(!driving&&equipped<0&&stowed>=0){
      $('#kitState').hidden=false;set('#kitState','Взять · '+pulseKits[stowed].name);$('#kitState').title='Вернуть прибор'
    }
    if(equipped>=0){
      const k=pulseKits[equipped];
      $('#kitState').innerHTML='<i style="background:#'+k.color.toString(16)+'"></i>'+k.name+'<b>'+ammo[equipped]+' / '+k.limit+'</b>';
      $('#kitState').title='Убрать из рук'
    }
    set('#walkHint',driving?'WASD · Езда　 Пробел · Тормоз　 C · Камера':equipped>=0?'ЛКМ или пробел · Импульс　 Q · Убрать':'WASD · Ходьба　 Shift · Бег　 Тяните для обзора');
    set('#safariCount',tags.filter(Boolean).length+' / 6');
    drawMap($('#radar'))
  }
  function kitMenu(){
    if(driving)return;
    if(distance(player,bench.position)>11){say('Подойдите к столу снаряжения · '+Math.round(distance(player,bench.position))+' м');return}
    const cards=pulseKits.map((k,i)=>'<button data-kit="'+i+'"><i style="--cell:#'+k.color.toString(16)+'"></i><span>'+k.name+'<small>'+k.detail+'</small></span><b>'+(equipped===i?'В руках':'Взять')+'</b></button>').join('');
    showDialog('Стол снаряжения','<div class="fieldChoices">'+cards+'<button id="supply">'+icon('Zap')+'Пополнить заряды</button></div><p>В аркадной охоте световая метка засчитывает трофей. Найдите все шесть видов. Звери реагируют даже на промах.</p>');
    all('[data-kit]').forEach((b,i)=>b.onclick=()=>{
      if(!seenKit[i]){ammo[i]=pulseKits[i].limit;seenKit[i]=true}
      stowed=equipped=i;cool=0;sound.sound('kit');modal.close();updateHud();
      say('Коснитесь зверя или нажмите кнопку импульса',2.45)
    });
    $('#supply').onclick=()=>{
      for(const [i,k] of pulseKits.entries())ammo[i]=k.limit;
      sound.sound('kit');updateHud();
      $('#supply').innerHTML='Запас пополнен · 24 / 12';$('#supply').disabled=true
    }
  }
  function board(){
    if(!driving&&distance(car,player)>11){say('Подойдите к УАЗу · '+Math.round(distance(car,player))+' м');return}
    if(driving){
      const places=[1,-1].flatMap(s=>[.73,0,-1.2].map(d=>({
        x:car.x+Math.cos(heading)*s*1.83+Math.sin(heading)*d,
        z:car.z-Math.sin(heading)*s*1.83+Math.cos(heading)*d
      })));
      const choice=places.find(p=>fixed.every(b=>distance(b,p)>b.r+.42)&&Math.hypot(p.x,p.z)<89.94);
      if(!choice){say('Нет места для выхода');return}
      Object.assign(player,choice,{speed:0});
      angle=heading+pi;tilt=-.115;
      driving=false;speed=turn=0;sound.rev(0,false,time)
    }else{
      driving=true;cab=false;pan=pitch=0;
      sound.sound('start');wild.sound(car.x,car.z,'engine',16);call=.55;
      speed=turn=0;set('#speedDial','0 км/ч')
    }
    flash=0;movement.clear();updateHud();$('#fieldAlert').hidden=true
  }
  function horn(){
    if(!driving)return;
    sound.sound('horn');const n=wild.sound(car.x,car.z,'horn',34);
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
    let winner=null,best=equipped<0?50:pulseKits[equipped].reach;
    for(const a of wild.all){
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
        // A table between the camera and a small animal blocks the light.
        const between=(x,z,w,h,top)=>{
          if(dir.y>=-.0001)return false;
          const at=(top-y0)/dir.y;
          return at>0&&at<d&&Math.abs(player.x+dir.x*at-x)<w&&Math.abs(player.z+dir.z*at-z)<h
        };
        const [w,h]=nature.bounds;
        if(between(0,0,w/10,h/10,.76)||between(bench.position.x,bench.position.z,.89,.46,.88))continue;
        winner=a;best=d
      }
    }
    return winner
  }
  function fire(x=0,y=0){
    if(!active||modal.open||driving||equipped<0||cool>0)return;
    if(!ammo[equipped]){say('Заряды закончились · Пополните запас у стола');return}
    const kit=pulseKits[equipped],a=aim(x,y,kit.arc);
    sound.sound(equipped);wild.sound(player.x,player.z,'pulse',kit.noise);
    ammo[equipped]--;cool=kit.delay;hit=!!a;
    const dest=a?vec(a.x,a.k*.77,a.z):vec(player.x,1.54,player.z).addScaledVector(sight(x,y),kit.reach);
    const start=items[equipped].localToWorld(vec(0,0,-.27));root.worldToLocal(start);
    const delta=dest.clone().sub(start);ray.scale.y=delta.length();
    ray.quaternion.setFromUnitVectors(vec(0,1,0),delta.normalize());ray.position.lerpVectors(start,dest,.5);
    halo.position.copy(dest);halo.quaternion.copy(camera.quaternion);
    glow.color.setHex(kit.color);flash=1;
    if(a){
      wild.sound(a.x,a.z,'pulse',7);
      if(!a.tagged){
        a.tagged=16;tags[a.kind]++;
        sound.sound('hit');
        const won=tags.every(Boolean)&&tags[a.kind]===1;
        say(won?'Все шесть видов найдены!':a.spec.name+' · Метка засчитана',2)
      }else say(a.spec.name+' · Уже отмечен',1.2)
    }
    updateHud()
  }
  function tap(x,y){
    if(driving)return;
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
    const scale=large?size/198:size/61,mid=size*.5;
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
    for(let i=-90;i<=90;i+=large?15:10){
      c.beginPath();c.moveTo(sx(i),0);c.lineTo(sx(i),size);c.moveTo(0,sz(i));c.lineTo(size,sz(i));c.stroke()
    }
    circle(sx(0),sz(33),36*scale,null,'#c7af788c');
    circle(sx(0),sz(0),88*scale,null,'#d7e08b82');
    if(!large)circle(mid,mid,mid*.63,null,'#e1ead52b');
    for(const a of wild.all){
      const x=sx(a.x),y=sz(a.z);
      circle(x,y,large?11:5.7,a.tagged?'#82f7dd':a.flight?'#ffa34c':'#f6deb0','#40301a');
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
      const range=Math.round(Math.min(...wild.all.filter(a=>a.kind===i).map(a=>distance(driving?car:player,a))));
      return '<div><strong>'+(i+1)+'. '+s.name+'</strong><b>'+range+' м · '+tags[i]+' ✓</b><small>'+s.habit+'</small></div>'
    }).join('');
    showDialog('Карта поля','<div class="fieldBook"><div><canvas id="bigMap" width="640" height="640"></canvas><div class="mapKey">◆ Стол　 <b>■ УАЗ</b>　 ● Звери</div><button id="recallVan" class="active">Вернуть УАЗ к столу</button></div><section>'+list+'</section></div>');
    drawMap($('#bigMap'),true);
    $('#recallVan').onclick=()=>{park();if(driving){pan=pitch=0;cab=false}if(distance(player,car)<3)setCamp();modal.close();say('УАЗ у лаборатории')}
  }
  function key(e){
    if(e.code==='ShiftLeft'||e.code==='ShiftRight'){movement.add('shift');return}
    if(e.code==='Space'&&driving){movement.add('space');return}
    if(e.repeat)return;
    const actions={KeyE:kitMenu,KeyF:board,KeyC:switchCam,KeyH:horn,KeyQ:stow,KeyM:journal,Space:()=>fire()};
    actions[e.code]?.()
  }
  function release(e){
    if(e.code.startsWith('Shift'))movement.delete('shift');
    if(e.code==='Space')movement.delete('space')
  }
  chestTag.onclick=kitMenu;vanTag.onclick=board;$('#parkVan').onclick=board;
  $('#tagPulse').onclick=()=>fire();$('#kitState').onclick=stow;
  $('#safariBook').onclick=$('#smallMap').onclick=journal;
  $('#horn').onclick=horn;$('#cab').onclick=switchCam;
  $('#fieldSettings').onclick=()=>$('#settings').click();
  $('#safariAudio').onclick=()=>{sound.toggle();$('#safariAudio').setAttribute('aria-pressed',String(sound.enabled))};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)sound.rev(0,false,time)});
  return {enter,leave,present,step,look,key,release,tap,get driving(){return driving},get speed(){return speed},
    get animals(){return wild.all},get scores(){return tags},get ammo(){return ammo},get equipped(){return equipped},player,car}
}
