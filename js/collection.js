'use strict';
huntingKits.push(
 {name:'Полюс',color:0x42b1b2,limit:10,delay:.66,reach:42,noise:28,detail:'Импульсный проектор'},
 {name:'Заря',color:0xe98752,limit:8,delay:.81,reach:35,noise:36,detail:'Световой излучатель'},
 {name:'Перчатки',color:0x8c5534,melee:true},
 {name:'Клинок',color:0x5091e5,melee:true},
 {name:'Орбита',color:0x9fe5ff,limit:19,delay:.35,reach:27,noise:21,detail:'Кольцевой излучатель'},
 {name:'Аметист',color:0xc795fc,limit:6,delay:1,reach:65,noise:42,detail:'Призменный проектор'},
 {name:'Рой',color:0xbce74e,limit:24,delay:.24,reach:21,noise:17,detail:'Каскадная сфера'},
 {name:'Затмение',color:0xff5366,limit:12,delay:.5,reach:48,noise:30,detail:'Дуговой резонатор'}
);
function inspectFinish(model,id,progress){
  const pulse=Math.sin(pi*progress),turn=progress*progress*(3-2*progress);
  model.rotation.z=.45;
  model.rotation.x=model.rotation.y=0;
  if(id===3){
    model.rotation.z+=2*pi*turn;
    model.rotation.x=.52*pulse*Math.sin(2*pi*progress)
  }else if(id===4){
    model.rotation.y=1.42*pulse;
    model.rotation.z+=1.25*pulse*Math.cos(pi*progress);
    model.rotation.x=-.58*pulse
  }
}
function fieldProp(parent,i,nature){
  if(i<2)return huntingProp(parent,i,nature);
  const g=group(parent),dark=material(0x232e36,.32,.49),c=huntingKits[i].color,bright=material(c,.42,.29,{emissive:c,emissiveIntensity:.47});
  if(i===4){
    for(let k of [-1,1]){
      const fist=group(g,k===1?-.7:.015,-.015,k===1?-.04:0);
      fBox(fist,dark,0,-.025,.14,.132,.13,.31,.053);
      fBox(fist,bright,0,.01,-.062,.17,.17,.19,.058);
      for(let j=0;j<4;j++)fBox(fist,dark,j*.039-.057,.059,-.142,.044,.08,.063,.021)
    }
  }else if(i===5){
    const blade=new T.MeshPhysicalMaterial({clearcoat:.65,iridescence:.6,color:0x5091e5,metalness:.57,roughness:.22,emissive:0x5091e5,emissiveIntensity:.2});
    const grip=group(g);grip.rotation.z=.45;
    fBox(grip,dark,0,0,0,.064,.082,.304,.019);
    fBox(grip,blade,0,0,-.144,.05,.19,.028,.012);
    const variants=[];
    for(const points of [[[0,-.05],[.3,-.05],[.47,.05],[0,.05]],[[0,-.05],[.24,-.049],[.37,.012],[.404,.23],[.3,.09],[0,.05]],[[0,-.05],[.16,-.05],[.21,-.12],[.48,0],[.21,.12],[.16,.05],[0,.05]]]){
      const path=new T.Shape(points.map(p=>new T.Vector2(...p)));path.closePath();
      const m=mesh(grip,new T.ExtrudeGeometry(path,{depth:.012,bevelSize:.008,bevelThickness:.004,bevelSegments:2}),blade,-.006,0,-.159);
      m.rotation.y=half;m.visible=!variants.length;variants.push(m)
    }
    const butterfly=group(grip),crescent=group(grip);
    variants.push(butterfly,crescent);
    butterfly.visible=crescent.visible=false;
    const wing=new T.Shape();
    wing.moveTo(0,-.045);wing.lineTo(.32,-.045);wing.lineTo(.48,.015);
    wing.lineTo(.28,.055);wing.lineTo(.08,.034);wing.lineTo(0,.055);wing.closePath();
    const arc=new T.Shape();
    arc.moveTo(0,-.055);arc.quadraticCurveTo(.22,-.08,.32,-.245);
    arc.bezierCurveTo(.33,-.055,.23,.09,0,.058);arc.closePath();
    for(const [model,shape] of [[butterfly,wing],[crescent,arc]]){
      const art=mesh(model,new T.ExtrudeGeometry(shape,{depth:.012,bevelSize:.006,bevelThickness:.004}),blade,-.006,0,-.159);
      art.rotation.y=half
    }
    for(const side of [-1,1]){
      fBox(butterfly,blade,0,side*.046,0,.074,.035,.31,.012);
      for(let j=-2;j<=2;j++)fBox(butterfly,dark,0,side*.046,j*.05,.078,.018,.028,.007)
    }
    mesh(crescent,new T.TorusGeometry(.065,.017,10,40),blade,0,.014,.206).rotation.y=half;
    for(let j=-2;j<=2;j++)fBox(crescent,blade,0,0,j*.052,.07,.092,.019,.008).rotation.x=.32;
    g.userData={blade,variants}
  }else if(i>5){
    const shell=material([0xdce9e9,0x423753,0x51632e,0x632231][i-6],.66,.26);
    const rotor=group(g,0,.03,-.31);
    g.userData.rotor=true;
    fBox(g,dark,0,-.038,.02,.15,.17,.36,.045);
    for(const k of [-1,1]){
      fBox(g,shell,k*.078,0,-.04,.05,.18,.39,.023);
      for(let j=0;j<6;j++)fBox(g,bright,k*.104,.027,-.13+.036*j,.006,.057,.013).rotation.x=.29;
    }
    const num=[2,3,6,4][i-6];
    for(let j=0;j<num;j++){
      const fin=group(rotor);fin.rotation.z=2*pi*j/num;
      const r=[.151,.097,.128,.16][i-6];
      fBox(fin,shell,r,0,0,.045,.066,.17,.021).rotation.y=.26;
      mesh(fin,new T.TorusGeometry(r,.012,8,24,pi*1.65/num),bright,0,0,-.073)
    }
    mesh(rotor,[()=>new T.IcosahedronGeometry(.088,1),()=>new T.OctahedronGeometry(.08),()=>new T.DodecahedronGeometry(.07),()=>new T.TorusKnotGeometry(.065,.022,64,8)][i-6](),bright,0,0,0).scale.z=i===7?2.4:1
  }else{
    fBox(g,dark,0,0,.05,.131,.15,.46,.046);
    for(let j=0;j<5;j++)ring(g,bright,0,.012,-.12-j*.075,.107-j*.009,.011).rotation.x=0;
    for(const k of [-1,1])fBox(g,bright,k*.081,.01,-.124,.033,.036,.52,.011);
    const jewel=mesh(g,new T.OctahedronGeometry(.081),bright,0,0,-.39);jewel.scale.z=i===3?2.36:1.02;
    fieldBatch(g)
  }
  g.traverse(o=>{o.castShadow=false;o.receiveShadow=false});return g
}
fieldModules.push(api=>{
  const {s,ctx,player,keys,items3d,say,button,handlers,dist,wild}=api;
  const order=[4,5,0,1,2,3,6,7,8,9],combos=new WeakMap();
  let swing=0,inspect=0,swap=0,prev=-1,guard=0,dodge=0,dx=0,dz=0,side=1,lastBlade=-1;
  function choose(i){
    if(ctx.driving){say('Сначала выйдите из машины');return}
    if(!huntingKits[i].melee&&!ctx.seenKit[i]){say('Возьмите снаряжение в лагере');return}
    ctx.equip(i);modal.close();say(huntingKits[i].name)
  }
  order.forEach((v,i)=>keys['Digit'+((i+1)%10)]=()=>choose(v));
  keys.KeyG=()=>{inspect=1.6};
  keys.KeyB=()=>{if(s.energy>8&&huntingKits[ctx.equipped]?.melee&&!ctx.driving)guard=1.25};
  keys.KeyX=()=>{
    if(s.energy<15||ctx.driving||dodge>0)return;
    const sign=ctx.movement.has('a')?-1:1;
    const x=player.x+Math.cos(ctx.angle)*sign*1.1,z=player.z-Math.sin(ctx.angle)*sign*1.1;
    if(ctx.valley.blocked(x,z,.25)||api.wall(x,z,.25)||Math.hypot(x,z)>167||Math.hypot(x,z)<2||dist({x,z},ctx.car)<2.6)return;
    dx=(x-player.x)/.22;dz=(z-player.z)/.22;dodge=.55;s.energy-=15
  };
  handlers.slot=choose;
  api.pages[2]=()=>'<h3>Быстрые слоты</h3><div class="cards">'+order.map((v,i)=>button('slot-'+v,((i+1)%10)+' · '+huntingKits[v].name+(!huntingKits[v].melee?' · '+(ctx.seenKit[v]?ctx.ammo[v]:'лагерь'):''),!huntingKits[v].melee&&!ctx.seenKit[v])).join('')+'</div><p>ЛКМ — действие. B — блок, X — уклонение, G — осмотр, Q — убрать. В лагере доступны восемь моделей и пополнение запаса.</p>';
  $('#touchTools').insertAdjacentHTML('beforeend','<button id="blockBtn">Блок</button><button id="dashBtn">Рывок</button>');
  $('#blockBtn').onclick=keys.KeyB;$('#dashBtn').onclick=keys.KeyX;
  api.swing=(x,y)=>{
    if(swing>0||s.energy<11)return;
    side=-side;swing=.42;s.energy-=11;ctx.sound.sound('kit');
    const foe=api.pickTarget(ctx.sight(x,y),2.7),dmg=ctx.equipped===4?1:2;
    if(foe){api.hitTarget(foe,dmg);return}
    const a=ctx.aim(x,y,.055);
    if(!a||dist(player,a)>2.7)return;
    const n=(combos.get(a)||0)+dmg;
    combos.set(a,n);if(n>=[2,2,2,4,1,1][a.kind]){wild.down(a);say(a.spec.name+' · Добыча');return}
    wild.sound(player.x,player.z,'steps',4);say(a.spec.name+' · Контакт')
  };
  api.animateHand=hand=>{
    const f=Math.sin(swing/.42*pi),inspectWave=Math.sin(inspect/1.6*pi);
    hand.position.y+=f*.63+inspectWave*.66+guard*.27-swap*1.86;
    hand.position.z-=f*(ctx.equipped===4?.42:1.11);
    if(ctx.equipped===4)items3d[4].children.forEach((g,i)=>{
      const jab=(i?1:-1)===side?f:0;
      g.position.z=(i?-.04:0)-jab*.29;g.position.y=-.015+guard*.084+jab*.08;
      g.rotation.x=guard*.76
    });
    if(ctx.equipped===5){
      inspectFinish(items3d[5].children[0],s.blade,1-inspect/1.6);
      const lift=Math.sin(swap*pi/.55);
      if(!s.blade)hand.rotation.x+=lift*.9-inspectWave*.45;
      if(s.blade===1)hand.rotation.z+=swap/.55*2*pi+inspectWave*1.8;
      if(s.blade===2){hand.rotation.y+=lift*2.7+inspectWave*3.1;hand.position.y+=lift*.85}
    }
    hand.rotation.z+=inspectWave*.56+f*.42;hand.rotation.y+=inspectWave*.95+f*.24
  };
  api.hooks.push((dt,t)=>{
    const kit=items3d[ctx.equipped];
    if(kit?.userData.rotor)kit.children[0].rotation.z+=dt*(ctx.equipped-5)*.8;
    if(ctx.equipped!==prev||lastBlade!==s.blade){lastBlade=s.blade;guard=0;swap=.55;prev=ctx.equipped}
    swing=Math.max(0,swing-dt);inspect=Math.max(0,inspect-dt);swap=Math.max(0,swap-dt*2.7);
    if(ctx.driving){guard=dodge=0}
    let step=Math.min(dt,dodge-.33);
    while(step>0){
      const h=Math.min(.016,step),x=player.x+h*dx,z=player.z+h*dz;
      if(ctx.valley.blocked(x,z,.26)||api.wall(x,z,.25)||Math.hypot(x,z)>167||Math.hypot(x,z)<2||dist({x,z},ctx.car)<2.6||dist({x,z},ctx.bench.position)<1.36)break;
      player.x=x;player.z=z;step-=h
    }
    api.lean=.091*Math.sin(dodge/.55*pi)*Math.sign(dx*Math.cos(ctx.angle)-dz*Math.sin(ctx.angle));
    guard=Math.max(0,guard-dt);dodge=Math.max(0,dodge-dt);api.guard=(guard>0&&s.energy>0)||dodge>.22;
    $('#blockBtn').hidden=$('#dashBtn').hidden=ctx.driving||!huntingKits[ctx.equipped]?.melee
  })
});

fieldModules.push(api=>{
  const {s,items3d,button,handlers,ctx}=api;
  const skins=['Голубая сталь','Северное сияние','Расплавленная магма','Галактика','Чёрный карбон','Голограмма','Золотой дракон','Кровавая луна','Шахматы','Сакура','Цифровой лес','Коралловый риф','Неоновая сеть','Затмение'];
  const colors=['#8bbee1','#2addbd','#ff7928','#8963eb','#536674','#fe57c2','#ffc544','#ff4256','#e8efff','#ffaccf','#97ce69','#ff7967','#46faff','#ffce68'];
  const names=['Грань','Волна','Комета','Бабочка','Керамбит'],rarity=['Стандарт','Редкий','Редкий','Эпический','Стандарт','Эпический','Легендарный','Легендарный','Стандарт','Стандарт','Редкий','Редкий','Эпический','Легендарный'];
  Object.assign(s,{unlocked:[0,8,9],skin:0,blade:0});
  const knife=items3d[5],{blade,variants}=knife.userData;
  let preview,spin=0,roll=0,scene,camera,copy,frame,prize=-1;
  const tiers=['#91a6b6','#5099f5','#5099f5','#ac61dc','#91a6b6','#ac61dc','#d89b2a','#d89b2a','#91a6b6','#91a6b6','#5099f5','#5099f5','#ac61dc','#d89b2a'];
  const textures=[];
  function finish(id){
    const map=sheet(512,256,(c,w,h)=>{
      const rnd=fieldSeed(51+id),gr=c.createLinearGradient(0,0,w,h);
      gr.addColorStop(0,'#777');gr.addColorStop(.52,'#fff');gr.addColorStop(1,'#85858c');c.fillStyle=gr;c.fillRect(0,0,w,h);
      if(id===8||id===10){
        for(let y=0;y<h;y+=16)for(let x=0;x<w;x+=16){
          c.fillStyle=id===8?((x+y)%32?'#101422':'#ffffff65'):['#142719','#354c25','#ffffff22','#121d1677'][Math.floor(rnd()*4)];
          c.fillRect(x,y,16,16)
        }
      }else if(id===9){
        c.fillStyle='#451839';c.fillRect(0,0,w,h);
        for(let i=0;i<48;i++){
          c.save();c.translate(rnd()*w,rnd()*h);c.rotate(rnd()*pi);
          c.fillStyle=i%3?'#fff':'#ce638d';
          for(let j=0;j<5;j++){
            c.rotate(2*pi/5);c.beginPath();c.ellipse(0,9,5,8,0,0,2*pi);c.fill()
          }
          c.restore()
        }
      }else if(id===11){
        c.strokeStyle='#571b36';c.lineWidth=4;
        for(let y=0;y<=h+32;y+=32)for(let x=0;x<=w;x+=64){
          for(let r=8;r<=32;r+=8){
            c.beginPath();c.arc(x+y%64,y,r,pi,2*pi);c.stroke()
          }
        }
      }else if(id===12){
        c.fillStyle='#06102a';c.fillRect(0,0,w,h);
        c.strokeStyle='white';c.shadowColor='#00ffff';c.shadowBlur=8;c.lineWidth=3;
        for(let x=-h;x<=w+h;x+=64){
          c.beginPath();c.moveTo(x-h,h);c.lineTo(x,0);c.lineTo(x+h,h);c.stroke()
        }
      }else if(id===13){
        for(let x=64;x<w;x+=128)for(let y=64;y<h;y+=128){
          const halo=c.createRadialGradient(x,y,30,x,y,64);
          halo.addColorStop(0,'#fff');halo.addColorStop(1,'#100921');
          c.fillStyle=halo;c.fillRect(x-64,y-64,128,128);
          c.fillStyle='#100921';c.beginPath();c.arc(x+4,y,31,0,2*pi);c.fill()
        }
      }else if(id===4||id===6){
        for(let y=0;y<280;y+=14)for(let x=-14;x<530;x+=24){
          c.strokeStyle='#251806aa';c.lineWidth=4;c.beginPath();c.arc(x+(y%28?12:0),y,12,0,pi);c.stroke()
        }
      }else if(id===3||id===7){
        c.fillStyle='#17152999';c.fillRect(0,0,w,h);c.fillStyle='white';
        for(let i=0;i<640;i++)c.fillRect(rnd()*w,rnd()*h,rnd()*4,rnd()*4);
        if(id===7){c.beginPath();c.arc(292,128,45,0,pi*2);c.fill()}
      }else for(let j=-64;j<h+74;j+=6){
        c.beginPath();c.lineWidth=id===2?6:3;c.strokeStyle=rnd()>.45?'#ffffffaa':'#11122788';
        for(let x=0;x<=w;x+=4)c.lineTo(x,j+(id===2?rnd()*12:0)+(id===0?0:24)*Math.sin(x*.024+j*.037)+(id===5?x*.18:0));c.stroke()
      }
    });
    map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(2,3);map.offset.y=.5;return map
  }
  function paint(t){
    const map=textures[s.skin]??=finish(s.skin);
    if(blade.map!==map){blade.map=blade.emissiveMap=map;blade.iridescence=[1,3,5,12,13].includes(s.skin)?.92:.08;blade.needsUpdate=true}
    if([1,2,5,12].includes(s.skin))map.offset.x=t*.07;
    variants.forEach((v,i)=>v.visible=i===s.blade);
    blade.color.set(colors[s.skin]);
    if([1,2,3,5,7].includes(s.skin))blade.color.offsetHSL(.073*Math.sin(t*2),0,.1*Math.cos(t*2));
    blade.emissive.copy(blade.color);blade.emissiveIntensity=.24+.13*Math.cos(t*2)
  }
  api.hooks.push((dt,t)=>paint(t));
  handlers.skin=i=>{if(s.unlocked.includes(i))s.skin=i};
  let started=-Infinity;
  handlers.inspect=()=>{started=performance.now();return false};
  handlers.blade=i=>{s.blade=i;started=performance.now()};
  handlers.buy=()=>{if(s.coins<30)return 'Нужно 30 монет';s.coins-=30;s.cases++};
  handlers.case=()=>{
    if(!s.cases)return;
    const pool=[1,1,1,2,2,2,3,3,4,4,4,5,5,6,7,10,10,10,11,11,11,12,12,13];
    const i=pool[Math.floor(Math.random()*pool.length)];s.cases--;prize=i;
    const duplicate=s.unlocked.includes(i);
    if(duplicate)s.coins+=15;else{s.unlocked.push(i);s.skin=i}
    api.save?.();
    const rail=$('#roll');$('#unbox').hidden=true;
    rail.innerHTML='<div>'+Array.from({length:18},(_,j)=>{
      const k=j===17?i:pool[Math.floor(Math.random()*pool.length)];
      return '<b style="border-color:'+tiers[k]+'">'+skins[k]+'</b>'
    }).join('')+'</div>';
    const track=rail.firstChild;
    track.animate([{transform:'translateX(0)'},{transform:'translateX(-2550px)'}],{duration:1950,easing:'cubic-bezier(.15,.55,.16,1)',fill:'forwards'});
    let n=0;const timer=setInterval(()=>{
      if(!rail.isConnected||!modal.open){clearInterval(timer);return}
      if(++n===15){clearInterval(timer);ctx.sound.sound('collect');api.open(3);$('#packMsg').textContent=skins[i]+(duplicate?' · Повтор, +15 монет':' · Добавлено в коллекцию')}
      else ctx.sound.sound('kit')
    },135);return false
  };
  api.pages[3]=()=>'<div class="wallet">Кейсы　'+s.cases+'　 Монеты　'+s.coins+'</div><div id="preview"></div><div class="cards">'+names.map((n,i)=>button('blade-'+i,(i===s.blade?'✓ ':'')+n)).join('')+'</div><div id="roll"></div><div class="stock" id="unbox">'+button('case','Открыть кейс',!s.cases)+button('buy','Кейс · 30 монет',s.coins<30)+(s.blade>=3?button('inspect','Осмотр'):'')+button('slot-5','Взять клинок')+'</div><div class="cards">'+skins.map((n,i)=>'<button data-do="skin-'+i+'" style="border-bottom:4px solid '+tiers[i]+'" '+(s.unlocked.includes(i)?'':'disabled')+'>'+(s.skin===i?'✓ ':'')+n+'<small>'+rarity[i]+'</small></button>').join('')+'</div>';
  api.mounted=id=>{
    if(id!==3&&id!==4)return;
    if(!preview){
      preview=new T.WebGLRenderer({antialias:true,alpha:true});preview.setSize(600,214);
      scene=new T.Scene();camera=new T.PerspectiveCamera(26,600/214,.01,8);camera.position.z=1.2;
      scene.add(new T.HemisphereLight(0xfffaff,0x597282,2.4));
      const light=new T.DirectionalLight(0xffeee0,3);light.position.set(1,2,3);scene.add(light);
      copy=knife.clone();scene.add(copy);copy.visible=true;
      const view=preview.domElement;let x,y;
      view.style.touchAction='none';
      view.onpointerdown=e=>{view.setPointerCapture(e.pointerId);x=e.clientX;y=e.clientY};
      view.onpointermove=e=>{if(view.hasPointerCapture(e.pointerId)){spin+=(e.clientX-x)*.017;roll+=(e.clientY-y)*.017;x=e.clientX;y=e.clientY}};
      view.ondblclick=()=>{spin=roll=0}
    }
    const car=id===4;
    let vehicle;
    if(car){
      vehicle=new T.Group();scene.add(vehicle);vehicle.scale.setScalar(.134);
    }
    copy.visible=!car;
    let lastTune='';
    const p=$('#preview');p.append(preview.domElement);spin=roll=0;
    function draw(t){
      if(!p.isConnected||!modal.open){if(vehicle)scene.remove(vehicle);return}
      if(car){
        const tune=Array.from(document.querySelectorAll('[data-tune]'),el=>el.type==='checkbox'?el.checked:el.value).join(',');
        if(lastTune!==tune){
          lastTune=tune;ctx.van.update(0,0,0,0,false,false,false,false);api.chassis(0,true);
          vehicle.clear();
          function replicate(parent,obj){
            if(!obj.visible||obj.isLight||obj.isSprite||obj.material?.isShaderMaterial)return;
            const item=obj.isMesh?new T.Mesh(obj.geometry,obj.material):new T.Group();
            item.position.copy(obj.position);item.quaternion.copy(obj.quaternion);item.scale.copy(obj.scale);
            parent.add(item);obj.children.forEach(o=>replicate(item,o))
          }
          ctx.van.root.children.forEach(o=>replicate(vehicle,o))
        }
        vehicle.position.y=-.163;vehicle.rotation.set(.22+T.MathUtils.clamp(roll,-.4,.4),1.04+spin+.14*Math.sin(t*.001),0)
      }else{
      paint(t/1000);copy.children[0].children.slice(-variants.length).forEach((v,i)=>v.visible=i===s.blade);
      inspectFinish(copy.children[0],s.blade,Math.max(0,Math.min(1,(t-started)/1600)));
      copy.position.x=-.19;copy.rotation.set(roll,-1.27+.26*Math.sin(t*.001)+spin,.1,'ZYX');
      }
      preview.render(scene,camera);frame=requestAnimationFrame(draw)
    }
    draw(performance.now())
  }
});

fieldModules.push(api=>{
  const {root,bench,player,hooks,dist,actions,ctx,s,say}=api;
  const visitors=[],boards=[];
  api.pickTarget=(dir,range)=>{
    let best=api.foes.pick(dir,range);
    if(best)range=Math.min(range,dist(player,best));
    for(const npc of visitors){
      if(!npc.hp||!npc.g.visible)continue;
      const dx=npc.x-player.x,dz=npc.z-player.z;
      const along=(dx*dir.x+dz*dir.z)/Math.max(.001,dir.x**2+dir.z**2);
      const height=1.54+api.jump+(api.ride ? .18 : 0)+along*dir.y;
      if(along<=0||along>range||height<0||height>1.91)continue;
      if(Math.hypot(dx-along*dir.x,dz-along*dir.z)>.33||!ctx.valley.clear(player,npc,api.wall))continue;
      best=npc;range=along
    }
    return best
  };
  api.hitTarget=(target,amount)=>{
    if(!visitors.includes(target))return api.foes.strike(target,amount);
    target.hp=Math.max(0,target.hp-amount*20);
    target.recoil=.32;
    if(!target.hp)target.rest=30;
    say(target.name+' · '+target.hp+'/100 · '+(target.hp?'Осторожнее!':'Нужна аптечка'))
  };
  function board(side,name,color,speed){
    const g=group(root),shell=material(color,.4,.27),tire=material(0x15202b),wheels=[];
    const led=material(color,0,.2,{emissive:color,emissiveIntensity:2});
    fBox(g,shell,0,.119,0,.75,.098,.26,.045);
    for(const k of [-1,1]){
      fBox(g,tire,k*.197,.174,0,.235,.032,.22,.014);
      fBox(g,led,k*.197,.125,.129,.19,.031,.016,.006);
      const wheel=group(g,k*.382,.154,0);
      mesh(wheel,new T.CylinderGeometry(.153,.153,.104,24),tire,0,0,0).rotation.z=half;
      mesh(wheel,new T.TorusGeometry(.098,.014,8,24),led,k*.055,0,0).rotation.y=half;
      fBox(wheel,shell,k*.055,0,0,.023,.16,.036,.01);
      wheels.push(wheel)
    }
    fieldShadow(g,1.3,.58);
    const ride={g,speed,get x(){return g.position.x},get z(){return g.position.z},
      get label(){return api.ride===ride?'Сойти · '+name:'Гироскутер «'+name+'»'},
      use(){
        if(api.ride===ride){g.position.set(player.x,0,player.z);api.ride=null;say('Гироскутер припаркован');return}
        api.ride=ride;say(name+' · '+speed+' м/с · E — сойти')
      }};
    boards.push(ride);actions.push(ride);
    hooks.push((dt,t)=>{
      if(ride.park){
        g.position.set(bench.position.x+side*.82,0,bench.position.z+3.45);
        g.rotation.y=0;ride.park=false
      }
      if(api.ride!==ride)return;
      g.position.set(player.x,api.jump,player.z);
      g.rotation.y=ctx.angle;
      for(const wheel of wheels)wheel.rotation.x-=dt*player.speed/.153
    })
  }
  board(-1,'Мята',0x1de4bb,7);
  board(1,'Искра',0xff7041,9);
  api.resetBoards=()=>{api.ride=null;for(const b of boards)b.park=true};
  api.resetBoards();
  const denim=material(0x254368),white=material(0xfff7dc);
  function visitor(side,tone,hairColor,accent){
    const skin=material(tone),hair=material(hairColor),top=material(accent);
    const person=group(root),body=group(person),arm=group(person,.23,1.39,0);
    fBox(body,skin,0,1.15,0,.32,.49,.21,.08);
    fBox(body,top,0,1.34,0,.39,.25,.25,.075);
    fBox(body,white,0,1.235,0,.37,.032,.24,.015);
    fBox(body,denim,0,.955,0,.41,.19,.26,.06);
    fBox(body,skin,0,1.49,0,.14,.18,.14,.05);
    fBox(body,skin,0,1.65,0,.27,.31,.26,.095);
    fBox(body,hair,0,1.77,-.022,.31,.14,.31,.065);
    fBox(body,hair,0,1.59,-.116,.31,side>0?.43:.24,.14,.066);
    if(side<0)fBox(body,hair,0,1.844,-.106,.17,.16,.17,.078);
    fBox(body,white,0,1.586,.13,.07,.015,.013,.006);
    fBox(body,skin,-.237,1.132,0,.098,.61,.12,.046).rotation.z=-.09;
    fBox(arm,skin,0,-.15,0,.1,.33,.12,.048);
    fBox(arm,skin,0,-.429,.04,.092,.29,.102,.044).rotation.x=-.27;
    for(const k of [-1,1]){
      fBox(body,skin,k*.106,.475,0,.152,.87,.17,.068);
      fBox(body,denim,k*.106,.848,0,.2,.17,.24,.044);
      fBox(body,white,k*.106,.069,.042,.17,.125,.26,.046);
      fBox(body,hair,k*.059,1.668,.128,.029,.037,.016,.008);
      fBox(body,top,k*.147,1.613,0,.031,.062,.032,.014)
    }
    fieldBatch(body);fieldBatch(arm);fieldShadow(person,1.15,.78);
    const name=side<0?'Лера':'Майя';
    const lines=side<0?['Мята едет плавнее. Попробуешь?','Ищи гироскутеры с подсветкой рядом со столом!']:
      ['Искра быстрее Мяты на два метра в секунду.','Чтобы сойти, нажми кнопку действия ещё раз.'];
    let wave=0,line=0;
    const npc={name,g:person,hp:100,rest:0,recoil:0,
      get x(){return person.position.x},get z(){return person.position.z},
      get label(){return (npc.hp<100?'Помочь · 1 аптечка · ':'Говорить · ')+name+' · '+npc.hp+'/100'},
      use(){
        if(npc.hp<100){
          if(!s.med){say('Нужна аптечка');return}
          s.med--;npc.hp=100;npc.rest=npc.recoil=0;say(name+' · Спасибо за помощь!');return
        }
        say(name+' · '+lines[line++%lines.length],3)
      }};
    visitors.push(npc);actions.push(npc);
    hooks.push((dt,t)=>{
      const p=bench.position;
      person.position.set(p.x+side*.84,0,p.z+1.65);
      const d=dist(person.position,player);
      person.visible=d<40;
      if(npc.rest>0&&(npc.rest=Math.max(0,npc.rest-dt))===0)npc.hp=100;
      npc.recoil=Math.max(0,npc.recoil-dt);
      if(!person.visible)return;
      person.scale.y=npc.hp?1:.52;
      person.rotation.x=-.26*Math.sin(pi*npc.recoil/.32);
      const phase=t*3+side;
      wave+=((npc.hp===100&&d<3.6?1:0)-wave)*(1-Math.exp(-5*dt));
      person.rotation.y=d<5?Math.atan2(player.x-person.position.x,player.z-person.position.z):-side*.84;
      arm.rotation.z=.14+wave*(2.25+.3*Math.sin(phase*2));
      arm.rotation.x=-.1-.25*wave;
      body.rotation.z=.014*Math.sin(phase)
    })
  }
  visitor(-1,0x985938,0x301c1b,0x19bbb7);
  visitor(1,0xe5a77e,0x94442b,0xff674f)
});
