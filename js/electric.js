'use strict';
// A device uses the operating point of one load in the lab. One load can
// power only one device. The device does not inject a second load into MNA.
const devices=[
 ['Фары','Ручной свет · L',5],['Прожектор','Дополнительный свет',7],
 ['Зарядка','Пополняет аккумулятор',4],['Электрозамок','Запирает машину · J',1],
 ['Сигнализация','Предупреждает о заражённых',2],['Автосвет','Фары в темноте',5],
 ['Электромотор','Ускорение до +25%',7],['Вентилятор','Восстанавливает силы в машине',3],
 ['Приборы','Заряд, мощность и износ',1],['Свет базы','Фонарь возле стола',3]
];
function labSupply(parts,result,run,links){
  return devices.map(([, ,rating],i)=>{
    const id=links[i],load=parts.find(c=>c.id===id&&passive(c));
    const reading=load&&run&&!result?.error&&result?.data?.[id];
    const watts=Number.isFinite(reading?.p)?Math.max(0,reading.p):0;
    return {id,watts,ratio:watts<rating*.25?0:Math.min(1,watts/rating)}
  })
}
fieldModules.push(api=>{
  const {s,ctx,van,root,button,keys,say}=api;
  Object.assign(s,{installed:null,links:Array(devices.length).fill(''),charge:75,locked:false,light:true});
  const base=group(root,-2.55,0,1.3),stand=material(0x46534a,.45);
  const lens=new T.MeshStandardMaterial({color:0xffe5ba,emissive:0xffdda2,emissiveIntensity:0});
  fBox(base,stand,0,1.22,0,.081,2.44,.081);
  fBox(base,stand,0,2.45,0,.43,.09,.43);
  fBox(base,lens,0,2.26,0,.31,.29,.31);
  const pool=mesh(base,planeGeometry,new T.MeshBasicMaterial({map:radial([[0,'#ffdea2ff'],[.45,'#ffd978a7'],[1,'#ffbf6100']]),transparent:true,blending:T.AdditiveBlending,depthWrite:false}),0,.18,0);
  pool.rotation.x=-half;pool.scale.set(10,10,1);pool.castShadow=false;
  const lamp=new T.PointLight(0xffcc81,0,100);lamp.position.set(0,2.16,0);base.add(lamp);
  const fan=group(van.root,0,1.8,-2.305);
  for(let i=0;i<3;i++)fBox(fan,stand,0,0,0,.071,.48,.034).rotation.z=i*pi/3;
  const reflector=lens.clone(),rack=group(van.root),beams=[-1,1].map(side=>fogBeam(van.root,ctx.nature,side)),shaft=nightLantern(root,ctx.nature);
  for(const k of [-1,1])fBox(rack,reflector,k*.52,1.12,2.214,.22,.123,.14,.016);
  let link=[],alertAt=0,lastRun,source;
  function calculate(){
    source=result;lastRun=run;
    const circuit=s.installed||model;
    link=labSupply(circuit.parts,s.installed?solve(circuit):result,!!s.installed||run,s.links);
    api.supply=link;
    if(link.some(o=>o.ratio))api.quest('Первое подключение');
    if(link[2].ratio&&link[9].ratio)api.quest('Автономная база');
    if(link[2].ratio&&link[6].ratio)api.quest('Электротранспорт');
    if(!link[3].ratio)s.locked=false
  }
  calculate();api.calculate=calculate;
  keys.KeyJ=()=>{
    if(!link[3].ratio){say('Подключите электрозамок в рюкзаке');return}
    s.locked=!s.locked;say(s.locked?'Двери заперты':'Двери открыты')
  };
  keys.KeyL=()=>{s.light=!s.light;say(s.light?'Свет включён':'Свет выключен')};
  api.handlers.lock=()=>{keys.KeyJ()};api.handlers.lights=()=>{keys.KeyL()};
  api.handlers.install=()=>{
    if(s.installed){
      s.installed=null;s.links.fill('');calculate();return 'Модуль снят. Выберите нагрузки на столе.'
    }
    const test=solve(model);
    if(!run||test.error||!labSupply(model.parts,test,true,s.links).some(v=>v.ratio))return 'Подключите работающую нагрузку постоянного тока';
    s.installed=JSON.parse(snapshot());calculate();api.save?.();return 'Модуль работает независимо от стола'
  };
  api.handlers.lab=()=>{modal.close();walking(false);return false};
  api.handlers.copyLab=()=>{
    const copy=validProject(JSON.stringify(s.installed));
    modal.close();walking(false);applyProject(copy);return false
  };
  api.pages[5]=()=>{
    calculate();
    const available=(s.installed||model).parts.filter(passive);
    return '<div class="wallet">Аккумулятор '+Math.round(s.charge)+'%　'+(s.installed?'Модуль · '+esc(s.installed.title):run&&!result?.error?'Со стола':'Нет питания')+'</div><p>'+(s.installed?'Установлена независимая копия цепи. При снятии модуля назначения сбросятся.':'Запустите цепь на столе. Выберите отдельную нагрузку для каждого прибора. Порог — 25% номинала. Установка сохранит копию цепи постоянного тока и освободит стол.')+'</p><div class="stock">'+button('lab','К столу')+button('install',s.installed?'Снять модуль':'Установить модуль',!s.installed&&(!run||!link.some(o=>o.ratio)))+(s.installed?button('copyLab','Копия на стол · с заменой'):'')+'</div><div class="stock">'+button('lights',s.light?'Погасить фары':'Включить фары')+button('lock',s.locked?'Открыть двери':'Закрыть двери',!link[3].ratio)+'</div><div class="wiring">'+devices.map(([n,desc,r],i)=>{
      const o=link[i];
      return '<label><strong>'+n+' · '+r+' Вт<small>'+desc+'</small></strong><select data-load="'+i+'"><option value="">Не подключено</option>'+available.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===o.id?'selected':'')+'>'+esc(c.id)+' · '+fmt(c.value)+' Ом</option>').join('')+'</select><b class="'+(o.ratio?'ok':'')+'">'+fmt(o.watts,3)+' Вт</b></label>'
    }).join('')+'</div><p>Для задания «Автономная база» одновременно подключите зарядку и свет базы. Для «Электротранспорта» нужны зарядка и электромотор. Каждое задание приносит кейс и 20 монет.</p>'
  };
  const last=api.mounted;
  api.mounted=id=>{
    last(id);
    if(id===5)all('[data-load]').forEach(o=>o.onchange=()=>{
      const i=+o.dataset.load;
      s.links=s.links.map(v=>v===o.value?'':v);s.links[i]=o.value;
      calculate();if(link[i].ratio)api.quest('Первое подключение');api.open(5)
    })
  };
  const meter=document.createElement('div');meter.id='chargeDial';$('#trail').append(meter);
  api.hooks.push((dt,t,p)=>{
    if(source!==result||lastRun!==run)calculate();
    const l=i=>link[i].ratio;
    const lamps=Math.max(l(5)*(+ctx.valley.dark),l(0)*(+s.light));
    api.lit=ctx.driving&&(lamps>0||l(1)>0||(!s.links[0]&&!s.links[5]&&ctx.valley.dark));
    api.baseLight=l(9);shaft(l(9));
    s.charge=T.MathUtils.clamp(s.charge+dt*(l(2)*2-(ctx.driving?l(6)*1.24+l(7)*.4:0)),0,100);
    api.boost=1+(s.charge>0?l(6)*.25:0);
    if(l(4)&&fieldPrefs.outbreak&&t>alertAt&&api.foes.horde.some(a=>a.hp&&api.dist(a,p)<10)){
      say('Сигнализация · заражённый рядом');ctx.sound.sound('horn');alertAt=t+8
    }
    api.lamps=lamps;
    fan.visible=!!s.links[7]&&!ctx.cab;if(s.charge>0)fan.rotation.z+=dt*l(7)*11;
    reflector.emissiveIntensity=3*l(1);
    if(ctx.driving&&s.charge>0)s.energy=Math.min(100,s.energy+dt*9*l(7));
    meter.hidden=!ctx.driving||!l(8);
    if(!meter.hidden)meter.textContent='Заряд '+Math.ceil(s.charge)+'% · '+fmt(link.reduce((a,b)=>a+b.watts,0),3)+' Вт · Износ '+Math.floor(s.damage)+'%';
    pool.material.opacity=.58*l(9);lamp.intensity=435*l(9);lens.emissiveIntensity=2*l(9);
    rack.visible=!!l(1)&&ctx.driving&&!ctx.cab
  });
  api.electrical=()=>{
    const wired=s.links[0]||s.links[5],v=api.lamps||0;
    const light=ctx.driving?Math.max(wired?v:+ctx.valley.dark,link[1].ratio):0;
    for(const beam of beams)beam(ctx.camera,light*(ctx.valley.dark?1:.32));
    if(wired){van.lamp.emissiveIntensity=3*v;van.beam.opacity=.78*v}
    if(link[1].ratio&&ctx.driving){van.beam.opacity=Math.min(1,van.beam.opacity+.64*link[1].ratio);van.lamp.emissiveIntensity+=2*link[1].ratio}
  }
});
