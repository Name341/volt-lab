'use strict';
const fieldModules=[];
function expedition(ctx){
  const {root,player,say,valley,car,movement}=ctx;
  const s={hp:100,energy:100,food:90,virus:0,med:2,meal:3,cure:1,scrap:6,coins:40,cases:1,found:[],base:[],quests:[],fuel:100,damage:0};
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const el=$('#walkUI'),pages={},hooks=[],handlers={},items=[],keys={},maps=[],actions=[];
  const pane=document.createElement('div');pane.id='trail';el.append(pane);
  pane.innerHTML='<button id="bag">Рюкзак <kbd>Tab</kbd></button><div id="vitals"></div><button id="useNear" hidden></button><div id="touchTools"><button id="leap">Прыжок</button><button id="inspectGear" hidden>Осмотр</button></div><div id="effects"></div>';
  const labels=['Рюкзак','База','Снаряжение','Коллекция','Гараж','Электрика','Радиостанции','Препараты'];
  let page=0,stamp=0,near=null,jump=0,vy=0,dead=false;
  const button=(id,label,disabled=false)=>'<button data-do="'+id+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
  function open(id=0){
    if(dead)return;
    page=id;
    showDialog('Экспедиция','<div class="pack"><nav>'+labels.map((n,i)=>pages[i]?'<button data-page="'+i+'" class="'+(id===i?'on':'')+'">'+n+'</button>':'').join('')+'</nav><section>'+pages[id]()+'</section><div id="packMsg" role="status"></div></div>');
    const pack=$('.pack');
    pack.onclick=e=>{
      const b=e.target.closest('button');if(!b||b.disabled)return;
      if(b.dataset.page!==undefined){open(+b.dataset.page);return}
      if(!b.dataset.do)return;
      const [key,param]=b.dataset.do.split('-'),message=handlers[key]?.(+param);
      if(!modal.open||message===false)return;
      open(page);
      if(message)$('#packMsg').textContent=message
    };
    api.mounted?.(id)
  }
  function quest(tag){
    if(s.quests.includes(tag))return;
    s.quests.push(tag);s.cases++;s.coins+=20;say(tag+' · +1 кейс и 20 монет')
  }
  function hurt(n){s.hp=Math.max(0,s.hp-n);$('#effects').classList.add('hit');setTimeout(()=>$('#effects').classList.remove('hit'),230)}
  function leap(){if(!ctx.driving&&jump===0&&s.energy>=9){s.energy-=9;vy=api.funMode===0?8.5:4.8}}
  const api={...ctx,s,dist,ctx,pages,handlers,hooks,items,maps,keys,button,open,quest,hurt,actions,leap,
    get jump(){return jump},get near(){return near},get body(){return ctx.driving?car:player}};
  const goods=[['med','Аптечка','hp',40],['meal','Паёк','food',35],['cure','Антидот','virus',-65]];
  const supplies=['Лечиться','Поесть','Снять заражение'];
  handlers.consume=i=>{
    const [key,title,stat,delta]=goods[i];
    if(!s[key]||(delta>0?s[stat]>=100:s[stat]<=0))return 'Сейчас не требуется';
    s[key]--;s[stat]=T.MathUtils.clamp(s[stat]+delta,0,100);return title+' · использовано'
  };
  handlers.craft=i=>{
    const cost=[3,2,4][i];if(s.scrap<cost)return 'Соберите больше деталей';
    s.scrap-=cost;s[goods[i][0]]++;return 'Готово'
  };
  pages[0]=()=>'<div class="wallet">Детали <b>'+s.scrap+'</b>　Монеты <b>'+s.coins+'</b>　Кейсы <b>'+s.cases+'</b></div>'+
    goods.map(([key,title,stat],i)=>'<div class="stock"><strong>'+title+' × '+s[key]+'</strong>'+button('consume-'+i,supplies[i],!s[key])+button('craft-'+i,'Создать · '+[3,2,4][i])+'</div>').join('')+
    '<p>Зелёные ящики отмечены на карте. Подойдите пешком и нажмите E. Каждые три находки дают кейс. Победа над заражённым и первый построенный объект тоже приносят награду.</p>'+
    '<h3>Задания</h3><div class="tasklog">'+['Первая постройка','Первый заражённый','Первое подключение','Снабжение × 3','Автономная база','Электротранспорт'].map(n=>'<span class="'+(s.quests.includes(n)?'earned':'')+'">'+(s.quests.includes(n)?'✓ ':'○ ')+n+'</span>').join('')+'</div><h3>Находки　'+s.found.length+' / '+items.length+'</h3><p>Здоровье '+Math.ceil(s.hp)+'　Сытость '+Math.ceil(s.food)+'　Энергия '+Math.ceil(s.energy)+'　Заражение '+Math.ceil(s.virus)+'</p>'+
    '<p>Пробел — прыжок. Tab — рюкзак. Esc — курсор. На карте M видны ориентиры. Режим заражения включается в настройках поля.</p>';
  const colors=[0x476d59,0x354337,0xe3b956].map(x=>material(x));
  for(let i=0;i<39;i++){
    const [x,z]=i===0?[5,4]:fieldPlaces[i<=23?(i-1)%8:8+(i-24)%5];
    const a=pi*.37*i,g=group(root,x+(i?Math.cos(a)*10:0),0,z+(i?Math.sin(a)*10:0));
    for(let j=0;j<90&&valley.blocked(g.position.x,g.position.z,.5);j++)g.position.z+=z>92?1:-1;
    const item={x:g.position.x,z:g.position.z,g,i};items.push(item);
    fBox(g,colors[0],0,.27,0,.91,.52,.62,.045);fBox(g,colors[1],0,.53,0,.96,.115,.66,.025);
    for(const k of [-1,1])fBox(g,colors[2],.32*k,.303,0,.064,.58,.673);
    fieldShadow(g,1.9,1.1);fieldBatch(g)
  }
  const construction=['Ограда','Навес','Верстак'],costs=[2,4,5];
  const placed=[];
  function build({x,z,id}){
    const g=group(root,x,0,z);placed.push(g);
    for(let i of [-1,1])for(let j of [-1,1])fBox(g,colors[1],i*1.15,id===1?1.18:.45,j*(id===1?.96:.32),.11,id===1?2.36:.9,.11);
    if(id===0)for(let i=0;i<4;i++)fBox(g,colors[0],0,.18+i*.26,0,2.52,.23,.18);
    else fBox(g,id===1?colors[0]:ctx.nature.topMat,0,id===1?2.4:.94,0,2.75,.12,id===1?2.45:.95);
    fieldShadow(g,4,2);fieldBatch(g)
  }
  api.rebuild=()=>{s.base.forEach(build);items.forEach(o=>o.g.visible=!s.found.includes(o.i))};
  api.wall=(x,z,r)=>s.base.some(o=>o.id===1&&r<.6?
    Math.abs(Math.abs(o.x-x)-1.15)<r+.06&&Math.abs(Math.abs(o.z-z)-.96)<r+.06:
    Math.abs(o.x-x)<1.3+r&&Math.abs(o.z-z)<(o.id===1?1:.4)+r);
  handlers.removeBase=i=>{
    const o=s.base[i];if(!o||dist(player,o)>5||ctx.driving)return 'Подойдите к постройке на пять метров';
    const g=placed.splice(i,1)[0];g.removeFromParent();
    g.traverse(o=>{if(o.geometry&&!o.geometry.userData.keep)o.geometry.dispose()});
    s.base.splice(i,1);s.scrap+=Math.floor(costs[o.id]/2);near=null;
    return 'Постройка разобрана. Часть деталей возвращена.'
  };
  handlers.build=id=>{
    const x=player.x-3*Math.sin(ctx.angle),z=player.z-3*Math.cos(ctx.angle);
    if(ctx.driving||Math.hypot(x,z)>22)return 'Стройте пешком в радиусе 22 м от лаборатории';
    if(actions.some(a=>a.reserveSpace&&dist(a,{x,z})<1.6)||valley.blocked(x,z,1.5)||dist({x,z},ctx.garagePoint)<3.9||items.some(o=>o.g.visible&&dist(o,{x,z})<1.8)||dist({x,z},ctx.home)<2||api.wall(x,z,1.5)||Math.hypot(x,z)<3||dist({x,z},car)<4||dist({x,z},ctx.bench.position)<2.7)return 'Здесь мало места. Повернитесь в другую сторону';
    if(s.scrap<costs[id])return 'Недостаточно деталей';
    const obj={x,z,id};s.base.push(obj);s.scrap-=costs[id];build(obj);quest('Первая постройка');modal.close()
  };
  pages[1]=()=>'<h3>База · '+s.scrap+' деталей</h3><p>Выберите постройку. Она появится в трёх метрах перед вами в пределах лагеря.</p><div class="cards">'+construction.map((n,i)=>button('build-'+i,n+' · '+costs[i])).join('')+'</div><p>Верстак позволяет восстановить запасы у базы. Навес ускоряет восстановление сил поблизости.</p>'+s.base.map((o,i)=>'<div class="stock">'+construction[o.id]+' · '+Math.ceil(dist(o,player))+' м'+button('removeBase-'+i,'Разобрать',dist(o,player)>5)+'</div>').join('');
  function use(){
    if(!near||ctx.driving||dist(near,player)>2.7)return false;
    if(near.use){near.use();near=null;return true}
    if(near.id===2){if(s.coins<5)say('Нужно 5 монет');else{s.coins-=5;s.scrap+=2;say('Верстак · +2 детали за 5 монет')}return true}
    s.found.push(near.i);near.g.visible=false;s.scrap+=4;s.coins+=10;s.meal++;s.med+=near.i%2;
    say('Найдено · 4 детали, паёк и 10 монет');near=null;
    if(s.found.length%3===0)quest('Снабжение × '+s.found.length);
    return true
  }
  $('#useNear').onclick=use;$('#leap').onclick=leap;$('#bag').onclick=()=>open();keys.Tab=()=>open();
  let ambientAt=1;
  function tick(dt,t){
    if(dead)return;
    const p=api.body;
    if(!ctx.driving){
      if(s.energy<=1)api.exhausted=true;
      if(s.energy>19)api.exhausted=false;
      vy-=dt*12;jump=Math.max(0,jump+vy*dt);if(!jump)vy=0;
      s.energy=T.MathUtils.clamp(s.energy+dt*(!api.ride&&player.speed>3?-14:s.base.some(o=>o.id===1&&dist(o,p)<4)?24:10),0,100)
    }
    if(fieldPrefs.outbreak){
      s.food=Math.max(0,s.food-dt*(!api.ride&&player.speed>3?.19:.075));
      if(!s.food||s.virus>=100)s.hp=Math.max(0,s.hp-dt*3)
    }
    for(const f of hooks)f(dt,t,p);
    if(t>ambientAt){
      const closest=fieldPrefs.outbreak&&api.foes.horde.filter(a=>a.hp&&dist(p,a)<22).sort((a,b)=>dist(a,p)-dist(b,p))[0];
      const a=closest||{x:13*Math.sin(t*.74)+p.x,z:9*Math.cos(t*.74)+p.z},d=dist(a,p);
      const yaw=ctx.driving?ctx.heading+pi:ctx.angle;
      if(closest||!valley.dark)ctx.sound.spatial(((a.x-p.x)*Math.cos(yaw)-(a.z-p.z)*Math.sin(yaw))/Math.max(.1,d),d,!!closest);
      ambientAt=t+(closest?2.9:9.1)
    }
    if(!s.hp){
      dead=true;showDialog('Возвращение в лагерь','<p>Запасы и коллекция сохранены. Здоровье восстановится в лагере.</p><button id="respawn" class="primary">Вернуться</button>');
      const restore=()=>{dead=false;s.hp=100;s.virus=0;s.food=70;ctx.respawn()};
      modal.addEventListener('close',restore,{once:true});$('#respawn').onclick=()=>modal.close()
    }
    if(t<stamp)return;stamp=t+.14;
    for(const o of items)o.g.visible=!s.found.includes(o.i)&&dist(o,p)<[50,72,100,150][fieldPrefs.quality];
    near=ctx.driving?null:api.ride||actions.filter(a=>a.g.visible&&dist(player,a)<1.65).sort((a,b)=>dist(player,a)-dist(player,b))[0]||items.find(o=>o.g.visible&&dist(player,o)<2.55)||s.base.find(o=>o.id===2&&dist(player,o)<2.7);
    $('#useNear').hidden=!near;
    if(near)$('#useNear').textContent=near.use?'E · '+near.label:near.id===2?'E · Верстак −5 монет':'E · Взять припасы';
    $('#vitals').innerHTML=(fieldPrefs.outbreak?['hp','energy','food','virus']:['hp','energy']).map(k=>'<div class="'+k+'"><span>'+({hp:'Жизнь',energy:'Силы',food:'Еда',virus:'Вирус'})[k]+'</span><meter min="0" max="100" value="'+s[k]+'"></meter></div>').join('');
    $('#leap').hidden=ctx.driving;
    $('#inspectGear').hidden=ctx.driving||ctx.equipped<0;
    $('#inspectGear').onclick=keys.KeyG
  }
  maps.push((c,X,Z,k,big)=>{c.fillStyle='#73f7a4';for(let o of items)if(!s.found.includes(o.i))c.fillRect(X(o.x)-3,Z(o.z)-3,7,7)});
  Object.assign(api,{tick,use});
  for(const install of fieldModules)install(api);
  return api
}

fieldModules.push(api=>{
  const {pages,handlers,button}=api;
  const stream='https://chanson.hostingradio.ru:8041/chanson128.mp3';
  let radio=null,status='Прямой эфир · 128 кбит/с';
  function update(message){
    status=message;
    const label=$('#radioStatus');
    if(label){
      label.textContent=status;
      $('.pack [data-do="radio"]').textContent=radio?'Выключить':'Слушать'
    }
  }
  function stop(message='Эфир выключен'){
    const current=radio;
    radio=null;
    if(current){
      current.pause();
      current.removeAttribute('src');
      current.load()
    }
    update(message)
  }
  pages[6]=()=>'<div class="stock"><strong>Радио Шансон</strong>'+button('radio',radio?'Выключить':'Слушать')+'</div><p id="radioStatus" role="status">'+status+'</p><p>Эфир продолжится после закрытия рюкзака.</p><a href="https://radioshanson.ru/" target="_blank" rel="noopener noreferrer">Сайт станции</a>';
  handlers.radio=()=>{
    if(radio){stop();return false}
    const audio=radio=new Audio();
    update('Подключение…');
    const fail=()=>{if(radio===audio)stop('Эфир недоступен. Попробуйте ещё раз или откройте сайт станции.')};
    audio.onerror=fail;
    audio.onplaying=()=>{if(radio===audio)update('В эфире · Радио Шансон')};
    audio.onwaiting=()=>{if(radio===audio)update('Загрузка эфира…')};
    audio.onended=fail;
    audio.src=stream;
    audio.play().catch(fail);
    return false
  };
  api.hide=()=>{if(radio)stop()}
});
