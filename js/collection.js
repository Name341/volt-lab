'use strict';
huntingKits.push(
 {name:'Полюс',color:0x42b1b2,limit:10,delay:.66,reach:42,noise:28,detail:'Импульсный проектор'},
 {name:'Заря',color:0xe98752,limit:8,delay:.81,reach:35,noise:36,detail:'Световой излучатель'},
 {name:'Перчатки',color:0x8c5534,melee:true},
 {name:'Клинок',color:0x5091e5,melee:true}
);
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
    const blade=new T.MeshStandardMaterial({color:0x5091e5,metalness:.57,roughness:.22,emissive:0x5091e5,emissiveIntensity:.2});
    const grip=group(g);grip.rotation.z=.45;
    fBox(grip,dark,0,0,0,.064,.082,.304,.019);
    fBox(grip,blade,0,0,-.144,.05,.19,.028,.012);
    const variants=[];
    for(const points of [[[0,-.05],[.3,-.05],[.47,.05],[0,.05]],[[0,-.05],[.24,-.049],[.37,.012],[.404,.23],[.3,.09],[0,.05]],[[0,-.05],[.16,-.05],[.21,-.12],[.48,0],[.21,.12],[.16,.05],[0,.05]]]){
      const path=new T.Shape(points.map(p=>new T.Vector2(...p)));path.closePath();
      const m=mesh(grip,new T.ExtrudeGeometry(path,{depth:.012,bevelSize:.008,bevelThickness:.004,bevelSegments:2}),blade,-.006,0,-.159);
      m.rotation.y=half;m.visible=!variants.length;variants.push(m)
    }
    g.userData={blade,variants}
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
  const order=[4,5,0,1,2,3],combos=new WeakMap();
  let swing=0,inspect=0,swap=0,prev=-1,guard=0,dodge=0;
  function choose(i){
    if(ctx.driving){say('Сначала выйдите из машины');return}
    if(i<4&&!ctx.seenKit[i]){say('Возьмите снаряжение в лагере');return}
    ctx.equip(i);modal.close();say(huntingKits[i].name)
  }
  order.forEach((v,i)=>keys['Digit'+(i+1)]=()=>choose(v));
  keys.KeyG=()=>{inspect=1.6};
  keys.KeyB=()=>{if(s.energy>8)guard=1.25};
  keys.KeyX=()=>{
    if(s.energy<15||ctx.driving||dodge>0)return;
    const sign=ctx.movement.has('a')?-1:1;
    const x=player.x+Math.cos(ctx.angle)*sign*1.1,z=player.z-Math.sin(ctx.angle)*sign*1.1;
    if(ctx.valley.blocked(x,z,.25)||api.wall(x,z,.25)||Math.hypot(x,z)>167||Math.hypot(x,z)<2||dist({x,z},ctx.car)<2.6)return;
    player.x=x;player.z=z;dodge=.55;s.energy-=15
  };
  handlers.slot=choose;
  api.pages[2]=()=>'<h3>Быстрые слоты</h3><div class="cards">'+order.map((v,i)=>button('slot-'+v,(i+1)+' · '+huntingKits[v].name+(v<4?' · '+(ctx.seenKit[v]?ctx.ammo[v]:'лагерь'):''),v<4&&!ctx.seenKit[v])).join('')+'</div><p>ЛКМ — действие. B — блок, X — уклонение, G — осмотр, Q — убрать. В лагере доступны четыре модели и пополнение запаса.</p>';
  $('#touchTools').insertAdjacentHTML('beforeend','<button id="blockBtn">Блок</button><button id="dashBtn">Рывок</button>');
  $('#blockBtn').onclick=keys.KeyB;$('#dashBtn').onclick=keys.KeyX;
  api.swing=(x,y)=>{
    if(swing>0||s.energy<11)return;
    swing=.42;s.energy-=11;ctx.sound.sound('kit');
    const foe=api.foes.pick(ctx.sight(x,y),2.7),dmg=ctx.equipped===4?1:2;
    if(foe){api.foes.strike(foe,dmg);return}
    const a=ctx.aim(x,y,.055);
    if(!a||dist(player,a)>2.7)return;
    const n=(combos.get(a)||0)+dmg;
    combos.set(a,n);if(n>=[2,2,2,4,1,1][a.kind]){wild.down(a);say(a.spec.name+' · Добыча');return}
    wild.sound(player.x,player.z,'steps',4);say(a.spec.name+' · Контакт')
  };
  api.animateHand=hand=>{
    const f=Math.sin(swing/.42*pi),inspectWave=Math.sin(inspect/1.6*pi);
    hand.position.y+=f*.63+inspectWave*.66+guard*.27-swap*1.86;
    hand.position.z-=f*1.11;
    hand.rotation.z+=inspectWave*.56+f*.42;hand.rotation.y+=inspectWave*.95+f*.24
  };
  api.hooks.push((dt,t)=>{
    if(ctx.equipped!==prev){swap=.55;prev=ctx.equipped}
    swing=Math.max(0,swing-dt);inspect=Math.max(0,inspect-dt);swap=Math.max(0,swap-dt*2.7);
    guard=Math.max(0,guard-dt);dodge=Math.max(0,dodge-dt);api.guard=(guard>0&&s.energy>0)||dodge>.22;
    $('#blockBtn').hidden=$('#dashBtn').hidden=ctx.driving||ctx.equipped<4
  })
});

fieldModules.push(api=>{
  const {s,items3d,button,handlers,ctx}=api;
  const skins=['Голубая сталь','Северное сияние','Расплавленная магма','Галактика','Чёрный карбон','Голограмма','Золотой дракон','Кровавая луна'];
  const colors=['#8bbee1','#2addbd','#ff7928','#8963eb','#536674','#fe57c2','#ffc544','#ff4256'];
  const names=['Грань','Волна','Комета'],rarity=['Стандарт','Редкий','Редкий','Эпический','Стандарт','Эпический','Легендарный','Легендарный'];
  Object.assign(s,{unlocked:[0],skin:0,blade:0});
  const knife=items3d[5],{blade,variants}=knife.userData;
  let preview,spin=0,scene,camera,copy,frame,prize=-1;
  function paint(t){
    variants.forEach((v,i)=>v.visible=i===s.blade);
    blade.color.set(colors[s.skin]);
    if([1,2,3,5,7].includes(s.skin))blade.color.offsetHSL(.073*Math.sin(t*2),0,.1*Math.cos(t*2));
    blade.emissive.copy(blade.color);blade.emissiveIntensity=.24+.13*Math.cos(t*2)
  }
  api.hooks.push((dt,t)=>paint(t));
  handlers.skin=i=>{if(s.unlocked.includes(i))s.skin=i};
  handlers.blade=i=>{s.blade=i};
  handlers.buy=()=>{if(s.coins<30)return 'Нужно 30 монет';s.coins-=30;s.cases++};
  handlers.case=()=>{
    if(!s.cases)return;
    const pool=[1,1,1,2,2,2,3,3,4,4,4,5,5,6,7];
    const i=pool[Math.floor(Math.random()*pool.length)];s.cases--;prize=i;
    const duplicate=s.unlocked.includes(i);
    if(duplicate)s.coins+=15;else{s.unlocked.push(i);s.skin=i}
    api.save?.();
    const rail=$('#roll');$('#unbox').hidden=true;
    rail.innerHTML='<div>'+Array.from({length:18},(_,j)=>{
      const k=j===17?i:pool[Math.floor(Math.random()*pool.length)];
      return '<b style="border-color:'+colors[k]+'">'+skins[k]+'</b>'
    }).join('')+'</div>';
    const track=rail.firstChild;
    track.animate([{transform:'translateX(0)'},{transform:'translateX(-2550px)'}],{duration:1950,easing:'cubic-bezier(.15,.55,.16,1)',fill:'forwards'});
    let n=0;const timer=setInterval(()=>{
      if(!rail.isConnected||!modal.open){clearInterval(timer);return}
      if(++n===15){clearInterval(timer);ctx.sound.sound('collect');api.open(3);$('#packMsg').textContent=skins[i]+(duplicate?' · Повтор, +15 монет':' · Добавлено в коллекцию')}
      else ctx.sound.sound('kit')
    },135);return false
  };
  api.pages[3]=()=>'<div class="wallet">Кейсы　'+s.cases+'　 Монеты　'+s.coins+'</div><div id="preview"></div><div class="cards">'+names.map((n,i)=>button('blade-'+i,(i===s.blade?'✓ ':'')+n)).join('')+'</div><div id="roll"></div><div class="stock" id="unbox">'+button('case','Открыть кейс',!s.cases)+button('buy','Кейс · 30 монет',s.coins<30)+button('slot-5','Взять клинок')+'</div><div class="cards">'+skins.map((n,i)=>'<button data-do="skin-'+i+'" style="border-bottom:4px solid '+colors[i]+'" '+(s.unlocked.includes(i)?'':'disabled')+'>'+(s.skin===i?'✓ ':'')+n+'<small>'+rarity[i]+'</small></button>').join('')+'</div>';
  api.mounted=id=>{
    if(id!==3)return;
    if(!preview){
      preview=new T.WebGLRenderer({antialias:true,alpha:true});preview.setSize(600,214);
      scene=new T.Scene();camera=new T.PerspectiveCamera(26,600/214,.01,8);camera.position.z=1.2;
      scene.add(new T.HemisphereLight(0xfffaff,0x597282,2.4));
      const light=new T.DirectionalLight(0xffeee0,3);light.position.set(1,2,3);scene.add(light);
      copy=knife.clone();scene.add(copy);copy.visible=true;
      preview.domElement.onpointermove=e=>{if(e.buttons)spin+=e.movementX*.017}
    }
    const p=$('#preview');p.append(preview.domElement);cancelAnimationFrame(frame);
    function draw(t){
      if(!p.isConnected||!modal.open)return;
      paint(t/1000);copy.children[0].children.slice(-3).forEach((v,i)=>v.visible=i===s.blade);
      copy.position.x=-.19;copy.rotation.set(0,-1.27+.26*Math.sin(t*.001)+spin,.1,'ZYX');
      preview.render(scene,camera);frame=requestAnimationFrame(draw)
    }
    draw(performance.now())
  }
});
