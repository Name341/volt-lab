'use strict';
function sampleSuspension(w,target,dt,stiffness){
  const hz=10+stiffness*4;
  for(let left=Math.min(dt,.16);left>0;left-=1/120){
    const step=Math.min(left,1/120);
    w.v+=step*((target-w.y)*hz*hz-1.42*hz*w.v);
    w.y+=w.v*step
  }
  return w.y
}
const vehicles=['УАЗ','Кросс','Седан','Пикап','Грузовик','Бастион'];
fieldModules.push(api=>{
  const {s,ctx,van,root,car,valley,button,keys,say,handlers}=api;
  Object.assign(s,{auto:0,paint:0,wheel:1,lift:1,spring:2,motor:2,balance:2,cage:false,spikes:false,sticker:false,camo:false,roof:false});
  const dark=material(0x243038,.54,.36),windowMat=material(0x1e3443,.65,.14),silver=material(0xb7bec3,.7,.33),tail=material(0xbf3723),golden=material(0xffbf4b,.38);
  const variants=[van.body];
  for(let i=1;i<6;i++){
    const g=group(van.root),b=(...p)=>fBox(g,...p),truck=i===4,sedan=i===2,pickup=i===3||truck;
    const h=sedan?1.38:truck?2.36:1.88,w=truck?2.16:1.96,c=pickup?.86:0,d=pickup?1.55:sedan?2.22:2.96;
    b(dark,0,.49,0,w,.23,4.2,.06);
    b(van.enamel,0,.83,0,w,.57,4.38,.14);
    b(windowMat,0,(1+h)/2,c,w-.18,h-1,d,.115);
    b(van.enamel,0,h,c,w-.096,.12,d+.09,.052);
    b(dark,0,.82,2.2,1.22,.34,.083,.045);
    for(let n=0;n<5;n++)b(silver,0,.69+n*.064,2.253,1.17,.018,.02);
    for(const k of [-1,1]){
      b(van.lamp,k*.775,.89,2.18,.32,.184,.083,.034);
      b(tail,k*.749,.88,-2.16,.33,.2,.11,.041);
      b(dark,k*w*.49,.56,0,.164,.124,3.8,.028);
      for(const z of [-1,0,1])b(van.enamel,k*(w*.5-.084),(h+1)/2,c+z*d*.47,.11,h-1,.086);
      b(dark,k*w*.51,1.21,c+d*.39,.23,.13,.166,.031);
      if(pickup)b(van.enamel,k*.924,1.24,-1,.094,.36,2.04);
      for(const z of [-1,1])b(dark,k*.93,.81,z*1.19,.175,.1,.97,.04)
    }
    if(truck)for(let j=0;j<4;j++)b(j%2?dark:van.enamel,0,1.2+.33*j,-1.06,2.17,.32,2.12);
    if(i===5)for(let j=0;j<8;j++)b(dark,-.85+.24*j,1.48,1.52,.055,.83,.08);
    fieldBatch(g);variants.push(g);g.visible=false
  }
  const camo=group(van.root);
  const patches=[dark,material(0x887853),material(0x4c6038)];
  const rng=fieldSeed(335);
  for(const k of [-1,1])for(let i=0;i<36;i++){
    const o=mesh(camo,new T.IcosahedronGeometry(1,0),patches[i%3],k*.983,.61+rng()*.4,-1.92+rng()*3.84);
    o.scale.set(.026,.06+rng()*.094,.14+rng()*.26);o.rotation.x=rng()*.85
  }
  fieldBatch(camo);
  const rack=group(van.root),guard=group(rack),teeth=group(rack),mark=group(rack),turret=group(rack),broken=group(rack);
  for(let i=0;i<6;i++){
    fBox(guard,dark,0,.51+i*.12,2.36,2.1,.053,.08);
    const cone=mesh(teeth,new T.ConeGeometry(.115,.36,7),silver,-.89+i*.36,.77,2.5);cone.rotation.x=half;
    fBox(broken,material(0x563624),i%2?1:-1,.68+i*.061,-.88+i*.24,.03,.095,.43,.01).rotation.x=i*.44
  }
  for(const k of [-1,1]){
    fBox(guard,dark,k*.78,.84,2.4,.086,.89,.091);
    fBox(mark,golden,k*.994,.88,0,.02,.165,1.54);
    for(let j=0;j<4;j++)fBox(guard,silver,k*.989,.92,-1.51+j*.82,.045,.36,.66,.012)
  }
  for(const g of [guard,teeth,mark,broken])fieldBatch(g);
  const glow=material(0x35cee9,.31,.3,{emissive:0x15cfe7,emissiveIntensity:1});
  cyl(turret,dark,0,.1,0,.43,.19);
  fBox(turret,dark,0,.37,0,.72,.44,.84,.105);
  for(const k of [-1,1]){
    fBox(turret,silver,.24*k,.4,.6,.19,.19,1.28,.063);
    fBox(turret,glow,.24*k,.4,1.2,.168,.17,.13,.029)
  }
  const tracks=new T.InstancedMesh(new T.PlaneGeometry(.225,1.12),new T.MeshBasicMaterial({color:0x251d17,transparent:true,opacity:.43,depthWrite:false}),160);
  const dust=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xc9ae82,transparent:true,opacity:.29,depthWrite:false}),24);
  root.add(tracks,dust);tracks.count=dust.count=0;tracks.frustumCulled=dust.frustumCulled=false;
  const dummy=new T.Object3D(),particles=[];let tailIndex=0,stamp=0,delay=0;
  const paints=[0x637b5d,0x354f73,0xad462c,0xead8aa,0x32353a,0xd39829];
  const controls=[['auto','Автомобиль',vehicles],['paint','Покраска',['Хаки','Индиго','Кирпич','Слоновая кость','Графит','Охра']],['wheel','Колёса',['Шоссе','Универсальные','Грязевые']],['lift','Клиренс',['Низкий','Штатный','Высокий']],['spring','Подвеска',['Мягкая','Комфорт','Спорт','Жёсткая']],['motor','Мощность',['Эко','Тяга','Стандарт','Спорт']],['balance','Баланс',['Передний','Смещён вперёд','Центр','Смещён назад']],['cage','Броня и решётка'],['spikes','Шипы'],['sticker','Гоночные полосы'],['camo','Камуфляж'],['roof','Импульсная башня']];
  api.pages[4]=()=>'<div class="wallet">Топливо '+Math.round(s.fuel)+'%　Износ '+Math.round(s.damage)+'%　Детали '+s.scrap+'</div><div id="preview"></div><div class="stock">'+button('repair','Ремонт · 2 детали',s.scrap<2||!s.damage)+button('fill','Заправить · 5 монет',s.coins<5||s.fuel>=100)+'</div><div class="tune">'+controls.map(([k,n,options])=>'<label>'+n+(options?'<select data-tune="'+k+'">'+options.map((v,i)=>'<option value="'+i+'" '+(s[k]===i?'selected':'')+'>'+v+'</option>').join('')+'</select>':'<input type="checkbox" data-tune="'+k+'" '+(s[k]?'checked':'')+'>')+'</label>').join('')+'</div><p>Настройки применяются сразу. Удерживайте пробел в повороте для заноса. Клавиша T переключает место водителя и башню, когда она установлена. В режиме башни машина останавливается.</p>';
  const before=api.mounted;api.mounted=id=>{
    before(id);
    if(id===4)all('[data-tune]').forEach(o=>o.onchange=()=>{
      s[o.dataset.tune]=o.type==='checkbox'?o.checked:+o.value;
      if(!s.roof)api.seat=false
    })
  };
  handlers.repair=()=>{s.scrap-=2;s.damage=0};handlers.fill=()=>{s.coins-=5;s.fuel=100};
  $('#touchTools').insertAdjacentHTML('beforeend','<button id="roofBtn" hidden>Башня</button><button id="pulseBtn" hidden>Импульс</button>');
  $('#roofBtn').onclick=keys.KeyT=()=>{if(s.roof&&ctx.driving){api.seat=!api.seat;say(api.seat?'Башня · T к водителю':'Водитель')}};
  $('#pulseBtn').onclick=api.pulse=()=>{
    if(!api.seat||delay>0)return;
    const a=api.foes.pick(ctx.sight(0,0),38,car);
    if(a)api.foes.strike(a,2);
    ctx.sound.sound(1);api.foes.noise(car.x,car.z,60);delay=.32
  };
  const springs=van.wheels.map(({hub,fork})=>{
    const sign=Math.sign(fork.position.x),sport=group(hub),mud=group(hub);
    for(let i=0;i<8;i++){
      const a=i*pi/4;
      fBox(sport,silver,sign*.204,.122*Math.cos(a),.122*Math.sin(a),.035,.176,.038).rotation.x=a;
      fBox(mud,dark,0,.353*Math.cos(a),.353*Math.sin(a),.32,.08,.105).rotation.x=a
    }
    fieldBatch(sport);fieldBatch(mud);
    return {y:0,v:0,sport,mud}
  });
  let priorSpeed=0;
  api.chassis=(dt=0,preview=false)=>{
    const inside=!preview&&ctx.driving&&ctx.cab&&!api.seat;
    let avg=0,roll=0,pitch=0;
    const c=Math.cos(ctx.heading),sn=Math.sin(ctx.heading);
    const acc=dt?T.MathUtils.clamp((ctx.speed-priorSpeed)/dt,-10,10):0;priorSpeed=ctx.speed;
    for(const [i,w] of van.wheels.entries()){
      const {x,z}=w.fork.position,X=car.x+x*c+z*sn,Z=car.z+z*c-x*sn;
      const road=valley.surface(X,Z),amp=road===1?.003:road===2?.028:.052;
      const ground=amp*(Math.sin(X*3+Z)*.65+Math.cos(Z*4-X*1.6)*.35);
      const load=(w.front?1:-1)*((s.balance-2)*.012+acc*.003)/(1+s.spring*.28);
      const y=sampleSuspension(springs[i],ground+load,dt,s.spring);
      avg+=y*.25;roll+=y*Math.sign(x)*.25;pitch-=y*Math.sign(z)*.21;
      springs[i].sport.visible=s.wheel===0;springs[i].mud.visible=s.wheel===2
    }
    api.bump=avg;
    van.body.rotation.z+=roll;van.body.rotation.x+=pitch;
    const dy=avg+(s.lift-1)*.119+(s.wheel-1)*.044;
    van.enamel.color.setHex(paints[s.paint]);
    variants.forEach((g,i)=>{g.visible=!inside&&s.auto===i;if(i===s.auto){
      if(i)g.rotation.copy(van.body.rotation);
      g.position.y=van.body.position.y+dy
    }});
    camo.visible=!inside&&s.camo;camo.position.y=dy;camo.scale.x=s.auto===4?1.105:1;
    rack.visible=!inside;guard.visible=s.cage||s.auto===5;mark.visible=s.sticker;teeth.visible=s.spikes;
    broken.visible=s.damage>19;broken.scale.z=1+s.damage*.011;
    guard.rotation.z=s.damage*.001;guard.position.y=-s.damage*.001;turret.visible=s.roof;
    rack.position.y=dy;turret.position.y=[2.45,1.94,1.45,1.94,2.48,1.94][s.auto];turret.position.z=s.auto===3?.8:0;
    for(const [i,w] of van.wheels.entries()){
      const sc=1+(s.wheel-1)*.115;
      w.fork.scale.setScalar(sc);w.fork.position.y=.383*sc+springs[i].y;
      w.fork.visible=!inside
    }
    api.electrical?.()
  };
  api.turret=turret;
  api.hooks.push((dt,t,p)=>{
    if(!ctx.driving)api.seat=false;
    if(ctx.driving&&s.fuel<100&&Math.hypot(car.x-37,car.z-26)<6&&Math.abs(ctx.speed)<.5)s.fuel=Math.min(100,s.fuel+dt*9);
    $('#roofBtn').hidden=!(s.roof&&ctx.driving);$('#pulseBtn').hidden=!api.seat;
    delay-=dt;glow.emissiveIntensity=delay>.22?6:.66;
    const v=Math.abs(ctx.speed),a=ctx.heading;
    if(ctx.driving){
      s.fuel=Math.max(0,s.fuel-dt*v*.013);
      const rpm=780+Math.round(v*293);
      $('#speedDial').textContent=Math.round(v*3.6)+' км/ч · '+rpm+' об/мин · '+Math.ceil(s.fuel)+'%'+(api.slide?' · Занос':'');
      if(t>stamp&&v>3&&(api.slide||!valley.surface(car.x,car.z))){
        stamp=t+.046;
        for(const k of [-1,1]){
          const x=car.x+k*.91*Math.cos(a)-1.2*Math.sin(a),z=car.z-k*.91*Math.sin(a)-1.2*Math.cos(a);
          dummy.position.set(x,.055,z);dummy.rotation.set(-half,a,0,'YXZ');dummy.scale.setScalar(1);dummy.updateMatrix();
          tracks.setMatrixAt(tailIndex++%160,dummy.matrix);tracks.count=Math.min(160,tailIndex);tracks.instanceMatrix.needsUpdate=true;
          particles.unshift({x,z,age:0})
        }
      }
    }
    particles.length=Math.min(24,particles.length);
    dust.material.color.setHex(valley.rainy?0x62452a:api.slide?0xcbd1d5:0xb99764);
    dust.count=0;
    for(const o of particles)if((o.age+=dt)<.65){
      dummy.position.set(o.x,.25+o.age,o.z);dummy.scale.setScalar(.12+o.age*.65);dummy.updateMatrix();dust.setMatrixAt(dust.count++,dummy.matrix)
    }
    dust.instanceMatrix.needsUpdate=true
  })
});
