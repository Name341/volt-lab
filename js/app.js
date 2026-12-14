'use strict';
const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)],
icon=k=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+iconPaths[k]+'</svg>';
all('[data-icon]').forEach(b=>b.outerHTML=b.tagName==='I'?icon(b.dataset.icon):b.outerHTML.replace('></button>','>'+icon(b.dataset.icon)+'</button>'));
all('button[title]').forEach(b=>b.setAttribute('aria-label',b.title));
const canvas=$('#canvas'),modal=$('#modal'),insp=$('#inspector'),storageKey='volt-lab:'+location.pathname;
let model=examples()[0],picked=null,mode='3d',tool='select',labels=true,fromPin=null,hover=null,editor,run=false,showFlow=false,result=null,toastTimer,drag,previous=[],next=[],stepIndex=0,diagramScale=1;
const selected=()=>model.parts.find(c=>c.id===picked)||model.wires.find(w=>w.id===picked);
const snapshot=()=>JSON.stringify(model);
function notify(message,ms=3000){
  clearTimeout(toastTimer);$('#toast').hidden=!message;$('#toast').textContent=message;
  if(message)toastTimer=setTimeout(()=>$('#toast').hidden=true,ms)
}
function showDialog(title,html){
  $('#modalBody').innerHTML='<div class="dialogTop"><h2>'+esc(title)+'</h2><button id="close" aria-label="Закрыть">'+icon('X')+'</button></div>'+html;
  $('#close').onclick=()=>modal.close();editor?.movement.clear();
  if(!modal.open){modal.showModal();if(editor?.walking)mouseView.release()}
}
modal.onclick=e=>{if(e.target===modal)modal.close()};
function download(content,ext,type){
  let link=document.createElement('a');let url=URL.createObjectURL(new Blob([content],{type}));
  link.download=model.title.replace(/[^а-яА-ЯёЁa-zA-Z0-9 _-]/g,'').trim().slice(0,55)+(ext==='svg'?(mode==='reduced'?' — упрощение':' — схема'):'')+'.'+ext;
  link.href=url;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),4000)
}
function save(){try{localStorage.setItem(storageKey,snapshot())}catch{}}
function remember(state=snapshot()){previous.push(state);if(previous.length>80)previous.shift();next=[]}
function restore(stack,opposite){
  if(!stack.length)return;
  opposite.push(snapshot());model=JSON.parse(stack.pop());picked=fromPin=rewire=hover=null;notify('');refresh(true)
}
function validProject(text){
  let obj=JSON.parse(text),ids=new Set(),pins=new Set();
  function require(ok){if(!ok)throw Error('Файл повреждён или имеет другой формат.')}
  require(typeof obj.title==='string'&&obj.title.length<=100&&Array.isArray(obj.parts)&&obj.parts.length<=350&&Array.isArray(obj.wires)&&obj.wires.length<=1300);
  for(let c of obj.parts){
    let t=kinds[c.type];require(Object.hasOwn(kinds,c.type)&&c.type!=='wire'&&typeof c.id==='string'&&new RegExp('^'+t.letter+'[0-9]{1,6}$').test(c.id)&&!ids.has(c.id));
    require([c.x,c.z].every(v=>isFinite(v)&&typeof v==='number'&&Math.abs(v)<10000)&&[0,1,2,3].includes(c.rot));
    if(c.type==='cap'&&c.u0!==undefined)require(Number.isFinite(c.u0)&&Math.abs(c.u0)<=1e6);
    if(t.field)require(Number.isFinite(c.value)&&c.value>=.001&&c.value<=1e6);
    require(Number.isFinite(c.r)&&c.r>=0&&c.r<=1e6&&typeof c.closed==='boolean');
    ids.add(c.id);pins.add(c.id+':0');if(c.type!=='node')pins.add(c.id+':1')
  }
  for(let w of obj.wires){
    require(typeof w.id==='string'&&/^W\d{1,6}$/.test(w.id)&&!ids.has(w.id)&&pins.has(w.a)&&pins.has(w.b)&&w.a!==w.b&&Object.hasOwn(colors,w.color));
    if(w.via)require(Array.isArray(w.via)&&w.via.length<=64&&w.via.every(p=>Array.isArray(p)&&p.length===3&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<10000)));
    ids.add(w.id);delete w.type
  }
  return obj
}
function frame({project,parts,wires,spots,zoom,yaw,pitch,width,height,scale}){
  let out='',overlay='',mobile=width<=740;
  function marker(x,y,txt,cls=''){
    out+='<div class="mark '+cls+'" style="left:'+x+'px;top:'+y+'px">'+txt+'</div>'
  }
  for(let c of model.parts){
    if(!parts[c.id])continue;
    const active=c.id===picked,ht=({source:1.75,bulb:3.72,key:c.closed?1.67:2.41,cap:2.31,coil:2.12,rheo:1.83})[c.type]||1.23;
    let s=kinds[c.type],w=s.span+.47,d=s.depth/2+.11;
    const at=(x,y,z)=>project(parts[c.id].localToWorld(vec(x,y,z)));
    let corners=[[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,z])=>at(x,.06,z));
    if(active)overlay+='<polygon points="'+corners.map(p=>p.x+','+p.y).join(' ')+'" fill="#326aff0e" stroke="#2868ff" stroke-width="2" stroke-linejoin="round" stroke-dasharray="6 3"/>';
    if(!labels&&!active)continue;
    const p=at(0,ht,0);if(!p.visible)continue;
    let a=at(0,0,0),x=a.x,y=Math.min(...corners.map(v=>v.y),p.y)-(mobile?15:23);
    if(c.type==='bulb')y-=scale*.52;
    if(c.type==='key'||c.type==='res'&&c.z>2)y=Math.max(...corners.map(v=>v.y))+(mobile?14:22);
    if(c.type==='key'&&!mobile&&zoom<=1.05)y=Math.min(y,height-101);
    if(c.type==='source'&&c.rot%2===1){
      x=a.x-(mobile?0:Math.min(145,scale*1.55+34));y=mobile?Math.max(...corners.map(v=>v.y))+18:a.y
    }
    const reading=result?.data[c.id],meter=['amp','volt'].includes(c.type);
    let value=meter&&reading?fmt(Math.abs(c.type==='amp'?reading.i:reading.u))+(c.type==='amp'?' А':' В'):val(c);
    if(c.type==='coil'||c.type==='source'&&c.r)value+=' · '+fmt(c.r)+' Ом';
    if(c.type==='cap'&&c.u0&&hasLC()&&!run)value+=' · '+fmt(c.u0)+' В';
    if(c.type==='diode'&&reading)value=Number.isFinite(reading.i)?(reading.i>0?'проводит':'нет тока'):'—';
    if(c.type==='key')value=c.closed?'замкнут':'разомкнут';
    if(mobile&&c.type==='key')value='';
    if(x>=0&&x<=width&&y>0&&y<height)marker(Math.max(42,Math.min(width-42,x)),y,tag(c.id)+(value?'<span'+(meter?' data-gauge="'+c.id+'"':'')+'>'+value+'</span>':''),active?'selected':meter&&run?'powered':'')
  }
  const trace=rewire?.wire.id||picked;
  if(wires[trace]){
    const path=wires[trace].userData.curve.getPoints(55).map(v=>{const p=project(v);return p.x+','+p.y}).join(' ');
    overlay+='<polyline points="'+path+'" stroke="#fff" fill="none" stroke-width="2.7" stroke-dasharray="5 6"/>';
  }
  for(let [pin,p] of Object.entries(spots)){
    if(!p.visible||!(tool==='wire'||fromPin||pin===hover||pin.startsWith(picked+':')))continue;
    const moving=rewire&&pin===rewire.wire[rewire.key];
    out+='<div data-terminal="'+pin+'" class="pin '+(moving?'moving':hover===pin||fromPin===pin?'hot':'')+'" style="left:'+p.x+'px;top:'+p.y+'px">'+pinLabel(pin)+'</div>'
  }
  if(fromPin&&spots[fromPin]&&drag?.cursor){
    let p=spots[fromPin],q=drag.cursor;
    overlay+='<line x1="'+p.x+'" y1="'+p.y+'" x2="'+q.x+'" y2="'+q.y+'" stroke="#2364ff" stroke-width="3" stroke-dasharray="6 4"/>'
  }
  $('#guide').innerHTML=overlay;$('#markers').innerHTML=out;
  const X=Math.cos(yaw),Z=Math.sin(yaw),S=Math.sin(pitch),C=Math.cos(pitch);
  $('#axis svg').innerHTML=[[X,Z*S,'X','#e95059'],[0,-C,'Y','#15a678'],[-Z,X*S,'Z','#3676f4']].map(([x,y,t,c])=>
    '<g transform="translate('+x*32+' '+y*32+')"><path d="M0 0L'+(-x*32)+' '+(-y*32)+'" stroke="'+c+'" stroke-width="2.4"/><circle r="9" fill="'+c+'"/><text y="4" fill="white" text-anchor="middle" font-weight="800" font-size="11">'+t+'</text></g>').join('')+'<circle r="4" fill="#8492a8"/>';
  $('#zoomIn').disabled=zoom>=6;$('#zoomOut').disabled=zoom<=.23
}
function tools(){
  let c=selected();
  $('#undo').disabled=!previous.length;$('#redo').disabled=!next.length;
  $('#rotate').disabled=$('#duplicate').disabled=!c?.type;$('#remove').disabled=!c;
  all('[data-tool]').forEach(b=>b.classList.toggle('active',b.dataset.tool===tool));
  $('[data-kind="wire"]')?.classList.toggle('active',tool==='wire');
  $('#empty').hidden=!!model.parts.length;
  $('#title span').textContent=model.title;
  $('#run').innerHTML=icon(run?'Square':'Play')+(run?'Остановить':'Запустить');
  $('#run').classList.toggle('stop',run);
  $('#run').setAttribute('aria-pressed',run);
  if(!run)showFlow=false;
  $('#flow').classList.toggle('active',showFlow);
  $('#flow').setAttribute('aria-pressed',showFlow);
  $('#flow span').textContent=showFlow?'Скрыть ток':'Показать ток';
  $('#flow').title=showFlow?'Скрыть направление тока':'Показать направление тока';
  $('#flow').setAttribute('aria-label',$('#flow span').textContent);
  $('#clear').disabled=!model.parts.length;
  canvas.style.cursor=tool==='wire'?'crosshair':tool==='pan'?'move':'grab';
  drawReadings()
}
function drawReadings(){
  let b=$('#readings');b.hidden=!run||mode!=='3d';
  b.classList.toggle('waveReadings',!!experiment);
  if(!run)return;
  if(experiment){
    b.classList.remove('warn');b.title='Открыть график колебаний';b.innerHTML=shortScope();return
  }
  b.title='Результаты измерений';b.classList.toggle('warn',!!result.error);
  b.innerHTML=result.error?icon('Info')+'Ошибка цепи':(Number.isFinite(result.current)?
  [['I',result.current,'А'],['U',result.u,'В'],['R',result.resistance,'Ом']].map(([l,v,u])=>'<span><strong>'+l+'</strong>'+(v===Infinity?'∞':fmt(v))+' '+u+'</span>').join(''):'Результаты')+icon('TableProperties')
}
let issues=[],rewire=null;
function pinLabel(pin,full=false){
  const [id,index]=pin.split(':'),k=+index;
  const name=/^E\d/.test(id)?['+','−'][k]:/^D\d/.test(id)?['А','К'][k]:/^X\d/.test(id)?'':String(k+1);
  return full?tag(id)+(name?' ('+name+')':''):name
}
function cableOptions(c){
  let rows='';
  const issue=issues.find(o=>o.id===c.id);
  function option(w,key,from){
    const fixed=w[key==='a'?'b':'a'],to=w[key];
    rows+='<button data-move-end="'+w.id+'" data-end="'+key+'" title="Перенести конец '+tag(w.id)+' с клеммы '+pinLabel(to,true)+'">'+
      '<i style="background:'+colors[w.color]+'"></i><span>'+(from?pinLabel(fixed)+' → ':'')+pinLabel(to,true)+'</span><b>Перенести</b></button>'
  }
  if(!c.type){option(c,'a',false);option(c,'b',false)}
  else for(let i=0;i<(c.type==='node'?1:2);i++){
    const pin=c.id+':'+i,connections=model.wires.filter(w=>w.a===pin||w.b===pin);
    for(const w of connections)option(w,w.a===pin?'b':'a',c.type!=='node');
    if(!connections.length&&c.type!=='node')rows+='<button data-connect="'+pin+'"><span>Вывод '+pinLabel(pin)+'</span><b>Подключить</b></button>'
  }
  return (issue?'<p class="pinIssue">'+issue.message+'</p>':'')+(rows?'<details class="cables"'+(issue||!c.type?' open':'')+'><summary>'+(c.type?'Подключения':'Концы провода')+'</summary>'+rows+'</details>':'')
}
function cableActions(){
  all('[data-connect]').forEach(b=>b.onclick=()=>connect(b.dataset.connect));
  all('[data-move-end]').forEach(b=>b.onclick=()=>{
    const wire=model.wires.find(w=>w.id===b.dataset.moveEnd),key=b.dataset.end;
    tool='select';pick(null);rewire={wire,key};
    fromPin=wire[key==='a'?'b':'a'];
    notify('Выберите новую клемму вместо '+pinLabel(wire[key],true)+'. Чтобы отменить, нажмите на фон.',7500);
    editor.render()
  })
}
function inspect(){
  let c=selected();insp.hidden=!c;if(!c)return;
  let t=kinds[c.type||'wire'],reading=result?.data[c.id];
  let h='<div class="row"><h3>'+t.name+' <span class="name">'+tag(c.id)+'</span></h3><button id="unpick" aria-label="Закрыть свойства">'+icon('X')+'</button></div>';
  function field(name,key,value,unit){
    return '<label class="field">'+name+'<span><input inputmode="decimal" data-key="'+key+'" value="'+String(value).replace('.',',')+'"> '+unit+'</span></label>'
  }
  if(t.field)h+=field(t.field,'value',c.value,t.unit);
  if(c.type==='diode'){
    h+='<p>Ток идёт от анода A к катоду K. Серебристая полоса отмечает катод.</p><button class="active" style="width:100%;margin-top:12px" id="flipDiode">'+icon('ArrowLeftRight')+'Сменить полярность</button>';
    if(reading)h+='<p><b>'+(!Number.isFinite(reading.i)?'Ток не определён однозначно':reading.i>0?'Диод проводит ток':reading.u<0?'Диод заперт':'Ток через диод равен нулю')+'</b><br>U<sub>АК</sub> = '+fmt(reading.u)+' В</p>'
  }
  if(!c.type&&run&&result.wireI){
    const i=result.wireI[c.id],names=[c.a,c.b].map(n=>tag(n.split(':')[0]));
    h+='<p><b>I</b> = <span id="wireInstant">'+fmt(Math.abs(i))+' А</span>'+(experiment?'':(Number.isFinite(i)?(i?'<br>От '+names[+(i<0)]+' к '+names[+(i>0)]:''):'<br>В идеальном контуре направление не определено.'))+'</p>'
  }
  if(c.type==='source'||c.type==='coil'){
    const source=c.type==='source';
    const name=source?'Внутреннее сопротивление r':'Сопротивление обмотки r';
    h+=field(name,'r',c.r,'Ом')+'<input type="range" id="rSlider" aria-label="'+name+'" min="0" max="'+Math.max(source?10:100,c.r)+'" step="0.1" value="'+c.r+'">';
    h+='<p>'+(source?'При r = 0 источник идеальный. Красная клемма — плюс.':'При r = 0 обмотка идеальная. Ток в начале опыта равен нулю.')+'</p>'
  }
  if(c.type==='cap'){
    h+=field('Начальное напряжение U₀','u0',c.u0??0,'В');
    h+='<p>U₀ задаёт заряд в начале опыта с катушкой. Знак «+» на основании отмечает первый вывод.</p>'
  }
  if(c.type==='rheo')h+='<input id="slide" aria-label="Реостат" type="range" min="0.1" max="'+Math.max(100,c.value)+'" step="0.1" value="'+c.value+'">';
  if(c.type==='key')h+='<button style="margin-top:10px;width:100%" class="active" id="switch">'+icon(c.closed?'ToggleRight':'ToggleLeft')+(c.closed?'Разомкнуть':'Замкнуть')+'</button>';
  if(c.type==='node')h+='<p>К узлу можно подключить несколько проводов.</p>';
  if(!c.type)h+='<p>'+tag(c.a.split(':')[0])+' · '+tag(c.b.split(':')[0])+'</p><div class="swatches">'+Object.keys(colors).map((col,i)=>'<button data-color="'+col+'" aria-label="'+['Красный','Синий','Чёрный','Зелёный','Оранжевый','Фиолетовый'][i]+'" style="background:'+colors[col]+'" class="'+(c.color===col?'active':'')+'"></button>').join('')+'</div>';
  if(c.type==='amp'||c.type==='volt')h+='<p>'+(c.type==='amp'?'Включается последовательно. Предел шкалы 4 А.':'Включается параллельно. Предел шкалы 20 В.')+'</p>';
  if(!c.type&&c.via)h+='<button id="wireReset" style="margin-top:12px" class="active">Сбросить изгиб</button>';
  if(c.type==='node')h+='<button id="nodeConnect" class="active" style="margin-top:10px">Подключить провод</button>';
  if(reading){
    h+='<p id="instant">'+snapshotText(c,reading)+'</p>'
  }
  insp.innerHTML=h+cableOptions(c);cableActions();$('#unpick').onclick=()=>pick(null);
  all('#inspector [data-key]').forEach(input=>{
    input.onkeydown=e=>{if(e.key==='Enter')input.blur()};
    input.onchange=()=>{
      let v=Number(input.value.trim().replace(',','.')),k=input.dataset.key,min=k==='r'?0:k==='u0'?-1e6:.001;
      if(!input.value.trim()||!Number.isFinite(v)||v<min||v>1e6){notify('Введите значение от '+fmt(min)+' до 1 000 000');input.value=c[k];return}
      remember();c[k]=v;refresh()
    }
  });
  if($('#rSlider')){
    $('#rSlider').oninput=e=>insp.querySelector('[data-key="r"]').value=e.target.value.replace('.',',');
    $('#rSlider').onchange=e=>{remember();c.r=+e.target.value;refresh()}
  }
  if($('#flipDiode'))$('#flipDiode').onclick=()=>{
    remember();c.rot=(c.rot+2)%4;
    for(const w of model.wires)for(const k of ['a','b'])if(w[k].startsWith(c.id+':')){
      w[k]=c.id+(w[k].endsWith(':0')?':1':':0')
    }
    refresh()
  };
  if($('#wireReset'))$('#wireReset').onclick=()=>{remember();delete c.via;refresh()};
  if($('#nodeConnect'))$('#nodeConnect').onclick=()=>connect(c.id+':0');
  if($('#slide')){
    $('#slide').oninput=e=>insp.querySelector('input').value=e.target.value;
    $('#slide').onchange=e=>{remember();c.value=+e.target.value;refresh()}
  }
  if($('#switch'))$('#switch').onclick=()=>{remember();c.closed=!c.closed;refresh()};
  all('[data-color]').forEach(b=>b.onclick=()=>{remember();c.color=b.dataset.color;refresh()})
}
function pick(id){if(id!==picked)editor.reveal(null);picked=id;fromPin=rewire=null;tools();inspect();editor.render()}
function refresh(fit=false){
  if(!model.parts.length)run=false;
  issues=connectionIssues(model);
  result=startCalculation();
  if(!run)showFlow=false;
  editor.build(model,result);editor.setFlow(showFlow);if(experiment)editor.showInstant(result,experiment.ref,experiment.paused);if(fit)editor.fit();
  tools();inspect();if(mode!=='3d')showPaper();
  save()
}
function newMode(m){
  if(editor.walking)walking(false);
  mode=m;fromPin=rewire=picked=hover=null;notify('');
  document.body.classList.toggle('paperMode',m!=='3d');
  $('#viewport').hidden=m!=='3d';$('#paper').hidden=m==='3d';
  all('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===m));
  tools();inspect();if(m==='3d'){editor.resize()}else showPaper()
}
function showPaper(keep=false){
  const reduced=mode==='reduced',solution=reduced?simplify(model):null;
  const heading=reduced?'Упрощённая схема':'Исходная схема';
  const warning=result?.error||(oscillator(model)?.stateAt?'':solve(model).error);
  const checks=reduced?'':issues.map(o=>'<button data-issue="'+o.id+'">'+icon('Info')+'<span><b>'+tag(o.id)+'</b> · '+o.message+'</span><strong>В 3D</strong></button>').join('');
  $('#paper').innerHTML='<section class="sheet"><div class="row"><h2>'+heading+'</h2><div><button id="smaller" title="Уменьшить">'+icon('Minus')+'</button><button id="bigger" title="Увеличить">'+icon('Plus')+'</button><button id="svg">'+icon('Download')+'SVG</button></div></div><div class="drawing"></div>'+(checks?'<div class="checks">'+checks+'</div>':'')+'<p>'+(warning?esc(warning):'Точка — соединение. Пустой кружок — свободный вывод. Пересечение без точки — без контакта.')+'</p></section>'+
  (reduced?'<section class="steps"><h2>Ход решения</h2>'+solution.steps.map((s,i)=>'<button data-step="'+i+'">'+(i+1)+'. '+esc(s.title)+'<span>'+esc(s.text)+'</span></button>').join('')+'</section>':'');
  function scale(r){
    diagramScale=Math.max(.4,Math.min(6,diagramScale*r));
    const box=$('.drawing'),svg=box.querySelector('svg'),v=svg.viewBox.baseVal;
    let factor=Math.min(box.clientWidth/v.width,box.clientHeight/v.height,1.48);
    factor=Math.max(factor,.32)*diagramScale;
    svg.style.width=v.width*factor+'px';svg.style.height=v.height*factor+'px';svg.style.minWidth='0'
  }
  function draw(i,retain=false){
    stepIndex=i;if(!retain)diagramScale=1;
    const box=$('.drawing');
    let text=diagram(reduced?solution.steps[i].edges:nets(model),heading,box.clientHeight>box.clientWidth*1.16);
    $('.drawing').innerHTML=text;scale(1);
    all('[data-step]').forEach(b=>b.classList.toggle('active',Number(b.dataset.step)===i));
    $('#svg').onclick=()=>download(text,'svg','image/svg+xml')
  }
  draw(reduced?(keep?Math.min(stepIndex,solution.steps.length-1):solution.steps.length-1):0,keep);
  all('[data-issue]').forEach(b=>b.onclick=()=>{
    tool='select';newMode('3d');pick(b.dataset.issue);
    insp.scrollTop=0;editor.reveal(picked,insp.offsetLeft,insp.offsetTop)
  });
  $('#bigger').onclick=()=>scale(1.24);$('#smaller').onclick=()=>scale(1/1.24);
  all('[data-step]').forEach(b=>b.onclick=()=>draw(+b.dataset.step));
  if(reduced){
    const steps=$('.steps'),item=steps.querySelector('.active');
    steps.scrollTop=item.offsetTop-steps.offsetTop-steps.clientHeight/2+item.clientHeight/2
  }
}
function readings(table=false){
  if(!result)return;
  if(experiment&&!table){scopeDialog();return}
  if(result.error){showDialog('Ошибка цепи','<p>'+esc(result.error)+'</p>');return}
  let h=result.note?'<p class="note">'+result.note+'</p>':'';
  if(experiment)h+='<button id="toScope" class="active">'+icon('Activity')+'График · '+timeText(result.state.t)+'</button>';
  h+='<table><thead><tr><th>Элемент</th><th>I, А</th><th>U, В</th><th>P, Вт</th></tr></thead><tbody>';
  for(let [id,v] of Object.entries(result.data))h+='<tr><td>'+tag(id)+'</td><td>'+fmt(Math.abs(v.i))+'</td><td>'+fmt(Math.abs(v.u))+'</td><td>'+fmt(v.p)+'</td></tr>';
  h+='</tbody></table><p class="note">'+(experiment?'Тепловые потери':'Мощность нагрузки')+' <b>'+fmt(result.power)+' Вт</b></p><p>Ток и напряжение даны по модулю. Отрицательная мощность означает отдачу энергии. Прочерк означает, что величина не определена.</p>';
  showDialog('Результаты измерений',h);
  if($('#toScope'))$('#toScope').onclick=scopeDialog
}
function setTool(t){
  tool=t;hover=null;pick(null);notify(t==='wire'?'Выберите первую клемму':t==='pan'?'Перетащите поле для сдвига':'')
}
function getId(type){
  let i=1,p=kinds[type].letter;
  while([...model.parts,...model.wires].some(c=>c.id===p+i))i++;return p+i
}
function place(c,x,z){
  const dims=o=>{let k=kinds[o.type],s=[k.span+.51,k.depth/2];return o.rot%2?s.reverse():s};
  let [w,d]=dims(c);
  function vacant(){
    return !model.parts.some(o=>{let [a,b]=dims(o);return Math.abs(o.x-c.x)<w+a+.23&&Math.abs(o.z-c.z)<d+b+.4})
  }
  for(let i=0;i<80;i++)for(let j=0;j<=i*6;j++){
    c.x=x+i*.7*Math.cos(j/(i*6||1)*2*pi);c.z=z+i*.7*Math.sin(j/(i*6||1)*2*pi);
    if(vacant())return
  }
}
function add(type,point,copy){
  if(type==='wire'){setTool('wire');return}
  remember();tool='select';fromPin=rewire=hover=null;notify('');
  let c=copy?{...copy,id:getId(type)}:makePart(type,getId(type),0,0);
  if(type==='cap'&&!copy)c.u0=hasSource()?0:6;
  place(c,point?.x??editor.target.x,point?.z??editor.target.z);
  model.parts.push(c);picked=c.id;refresh(!point)
}
function connect(pin){
  if(!fromPin){pick(null);fromPin=pin;notify('Выберите вторую клемму');editor.render();return}
  const a=fromPin,edit=rewire;fromPin=rewire=null;notify('');
  if(a===pin||edit?.wire[edit.key]===pin){editor.render();return}
  if(model.wires.some(w=>w!==edit?.wire&&same(w,{a,b:pin}))){notify('Клеммы уже соединены');editor.render();return}
  let col=[a,pin].some(p=>/^E\d+:0$/.test(p))?'red':[a,pin].some(p=>/^E\d+:1$/.test(p))?'black':'blue';
  const before=issues;
  remember();
  if(edit){edit.wire[edit.key]=pin;delete edit.wire.via}
  else model.wires.push({id:getId('wire'),a,b:pin,color:col});
  refresh();
  const issue=issues.find(o=>o.kind!=='open'&&!before.some(p=>o.id===p.id&&o.kind===p.kind));
  if(issue)notify(tag(issue.id)+'. '+issue.message,4600);
  else if(edit)notify('Провод подключён к '+pinLabel(pin,true),2000)
}
function rotate(){
  const c=selected();if(!c?.type)return;
  remember();c.rot=(c.rot+1)%4;for(let w of model.wires)if(w.a.startsWith(picked+':')||w.b.startsWith(picked+':'))delete w.via;
  refresh()
}
function remove(){
  if(!picked)return;
  editor.reveal(null);
  remember();model.parts=model.parts.filter(c=>c.id!==picked);
  model.wires=model.wires.filter(w=>w.id!==picked&&!w.a.startsWith(picked+':')&&!w.b.startsWith(picked+':'));
  picked=fromPin=rewire=hover=null;refresh()
}
function applyProject(m){
  remember();model=m;run=false;tool='select';modal.close();newMode('3d');refresh(true)
}
function blank(){applyProject({title:'Новая цепь',parts:[],wires:[]})}
function clearField(){
  if(!model.parts.length){blank();return}
  showDialog('Очистить поле?','<p>Все детали и провода будут убраны. Действие можно отменить.</p><div class="actions"><button id="cancel">Отмена</button><button class="primary" id="confirm">Очистить</button></div>');
  $('#cancel').onclick=()=>modal.close();$('#confirm').onclick=blank
}
function rename(){
  showDialog('Название проекта','<form id="rename"><input maxlength="60" aria-label="Название" required value="'+esc(model.title)+'"><div class="actions"><button class="primary">Сохранить</button></div></form>');
  $('#rename input').select();
  $('#rename').onsubmit=e=>{e.preventDefault();remember();model.title=$('#rename input').value.trim()||'Новая цепь';modal.close();tools();save()}
}
$('#title').onclick=rename;
$('#file').onclick=()=>{
  showDialog('Проект','<div class="list"><button id="new">'+icon('FilePlus2')+'Новая цепь</button><button id="open">'+icon('Upload')+'Открыть файл JSON</button><button id="save">'+icon('Download')+'Скачать проект JSON</button><button id="editTitle">'+icon('Pencil')+'Переименовать</button></div>');
  $('#new').onclick=clearField;$('#editTitle').onclick=rename;
  $('#save').onclick=()=>{download(snapshot(),'json','application/json');modal.close()};
  $('#open').onclick=()=>$('#upload').click()
};
$('#upload').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{if(file.size>2e6)throw Error();applyProject(validProject(await file.text()))}
  catch{showDialog('Не удалось открыть проект','<p>Выберите корректный файл JSON, сохранённый в ВольтЛаб.</p>')}
  e.target.value=''
};
$('#examples').onclick=()=>{
  let library=examples();
  showDialog('Примеры цепей','<div class="list">'+library.map((m,i)=>'<button data-example="'+i+'">'+icon(['Layers','Cable','Lightbulb','Workflow','Activity','Zap','ArrowLeftRight','Activity'][i])+'<span>'+m.title+'<small>'+m.description+'</small></span></button>').join('')+'</div>');
  all('[data-example]').forEach(b=>b.onclick=()=>applyProject(library[b.dataset.example]))
};
$('#help').onclick=()=>showDialog('Как собрать цепь',
 '<p><b>Монтаж.</b> Начните с примера или создайте новую цепь через значок папки. Нажмите на компонент в библиотеке, затем перетащите деталь за корпус. На компьютере её также можно перетащить из библиотеки.</p>'+
 '<p><b>Провод.</b> Нажмите на клемму одной детали, затем на другую. Для подсветки всех клемм выберите инструмент «Провод». К одной клемме можно подвести несколько проводов. Пересечение проводов само по себе контакта не создаёт. Чтобы заменить соединение, в свойствах детали откройте «Подключения», нажмите «Перенести» и выберите другую клемму. Нажатие на фон отменяет перенос.</p>'+
 '<p><b>Свойства.</b> Выберите корпус детали, чтобы поменять номинал или состояние ключа. Для удаления выберите деталь или провод и нажмите на корзину. Чтобы переключить ключ, также можно дважды нажать на него.</p>'+
 '<p><b>Прогулка.</b> Нажмите «Прогулка» или используйте WASD. Для обзора пешком и за рулём просто двигайте мышью. Esc переключает обзор и свободный курсор для кнопок. Клавиша E открывает охотничий лагерь, F отвечает за вход и выход из УАЗа, M открывает карту. Tab открывает рюкзак. Пробел отвечает за прыжок или ручной тормоз. Клавиша R позволяет забрать трофей рядом с добычей. C меняет вид камеры в машине, H включает гудок, Q убирает или возвращает ружьё. На телефоне удерживайте кнопки движения, а другой рукой поворачивайте камеру. Для возврата нажмите «К сборке». Время суток и ветер доступны по значку шестерёнки.</p>'+
 '<p><b>Обзор при сборке.</b> Тяните за фон, чтобы повернуть камеру. Используйте колесо мыши или два пальца для масштаба. Сдвиг поля доступен правой кнопкой мыши или инструментом с ладонью. Чтобы изогнуть провод, потяните за его середину.</p>'+
 '<p><b>Диод.</b> В примере «Диод и направление тока» выберите диод и нажмите «Сменить полярность». Идеальный диод пропускает ток от анода к катоду без падения напряжения. Полоска на корпусе обозначает катод.</p>'+
 '<p><b>Направление тока.</b> Кнопка «Показать ток» запускает расчёт и показывает условное направление тока. Во внешней цепи он идёт от плюса к минусу. Чем больше ток в ветви, тем быстрее движутся маркеры. Их скорость условна. При нулевом или неопределённом токе маркеров нет.</p>'+
 '<p><b>Проверка.</b> Нажмите «Запустить». Таблица открывается нажатием на показания. Во вкладке «Упрощение» выберите шаг для просмотра его схемы. Буква S обозначает эквивалентный резистор.</p>'+
 '<p><b>Колебательный контур.</b> Соедините катушку и конденсатор в замкнутую цепь. Укажите индуктивность в мГн, сопротивление обмотки в Ом и начальное напряжение U₀. Нажмите «Запустить», затем «График». Изменение параметров перезапускает опыт.</p>'+
 '<p><b>Модель.</b> Для линейного контура с одной катушкой и одним конденсатором рассчитываются колебания. Для остальных цепей используется установившийся постоянный ток. Провода и приборы идеальные. Сопротивление лампы постоянно. Нажмите на источник, чтобы настроить ЭДС и внутреннее сопротивление.</p>'+
 '<p><b>Для ЕГЭ.</b> Закон Ома I = U/R. Мощность P = UI. Полная цепь I = ℰ/(R + r). Для конденсатора q = CU, W = CU²/2. При последовательном соединении складываются сопротивления, при параллельном — обратные им величины.</p>');
$('#flow').onclick=()=>{
  if(!hasSource()&&!hasLC()){notify('Добавьте источник или соберите LC-контур');return}
  showFlow=!showFlow;notify('');
  if(!run){run=true;refresh()}else{editor.setFlow(showFlow);tools()}
  if(!showFlow)return;
  if(result.error){readings();return}
  if(experiment){if(!experiment.excited)notify('Задайте начальное напряжение на конденсаторе');return}
  if(!editor.flowing){notify(result.note||'Нет тока для отображения. Проверьте соединения.',4000);return}
  notify('Стрелки показывают условное направление тока',2100)
};
$('#run').onclick=()=>{
  if(run){run=false;refresh();notify('');return}
  if(!hasSource()&&!hasLC()){notify('Добавьте источник или соберите LC-контур');return}
  run=true;if(hasLC()&&oscillator(model)?.stateAt)showFlow=true;
  refresh();if(result.error||mode!=='3d')readings();else if(result.note)notify(result.note,4600)
};
$('#readings').onclick=()=>readings();
$('#undo').onclick=()=>restore(previous,next);$('#redo').onclick=()=>restore(next,previous);
$('#rotate').onclick=rotate;$('#duplicate').onclick=()=>{let c=selected();if(c?.type)add(c.type,null,c)};
$('#remove').onclick=remove;$('#clear').onclick=clearField;
$('#collapse').onclick=$('#expand').onclick=()=>document.body.classList.toggle('collapsed');
$('#labels').onclick=()=>{labels=!labels;$('#labels').innerHTML=icon(labels?'Eye':'EyeOff');editor.render()};
$('#full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notify('Полноэкранный режим недоступен в этом браузере')}};
document.onfullscreenchange=()=>$('#full').innerHTML=icon(document.fullscreenElement?'Minimize':'Maximize');
$('#fit').onclick=$('#axis').onclick=()=>editor.fit();
$('#zoomIn').onclick=()=>editor.magnify(1.2);$('#zoomOut').onclick=()=>editor.magnify(1/1.2);
all('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
all('[data-mode]').forEach(b=>b.onclick=()=>{if(mode!==b.dataset.mode)newMode(b.dataset.mode)});
// The browser supplies unlimited relative mouse deltas when available. Without
// pointer lock, keep no-button look working over the canvas inside the window.
const mouseView=(()=>{
  const button=$('#mouseView'),fine=matchMedia('(any-pointer: fine)');
  const locked=()=>document.pointerLockElement===canvas;
  let enabled=false,last=null,hadLock=false,unlockedAt=-Infinity;
  function refresh(){
    last=null;
    document.body.classList.toggle('mouseLook',enabled);
    document.body.classList.toggle('mouseLocked',locked()&&enabled);
    button.querySelector('span').textContent=enabled?'К кнопкам':'К обзору';
    const hint=enabled?'Освободить курсор (Esc)':'Вернуть обзор мышью (Esc)';
    button.title=hint;button.setAttribute('aria-label',hint);
    button.classList.toggle('resume',!enabled)
  }
  function release(){
    last=null;hadLock=false;
    if(locked())document.exitPointerLock()
  }
  function capture(){
    last=null;
    if(!enabled||modal.open||locked()||!canvas.requestPointerLock)return;
    try{
      // Older browsers return void. A denied request just leaves hover active.
      canvas.requestPointerLock()?.then(()=>{
        if(locked()&&enabled&&!modal.open)hadLock=true
      }).catch(()=>{})
    }catch{}
  }
  function set(on){
    enabled=on;
    refresh();
    if(on)capture();else release()
  }
  function toggle(){if(editor.walking&&!modal.open){button.hidden=false;set(!enabled)}}
  button.onclick=toggle;
  document.addEventListener('pointerlockchange',()=>{
    if(locked()){
      if(!enabled||modal.open){release();return}
      hadLock=true
    }else{
      if(hadLock){
        // Native Escape unlocks before (or instead of) sending a key event.
        enabled=false;unlockedAt=performance.now()
      }
      hadLock=false
    }
    refresh()
  });
  // Listen across the viewport so overlays never interrupt an unlocked camera.
  document.addEventListener('mousemove',e=>{
    if(!editor?.walking||modal.open||e.sourceCapabilities?.firesTouchEvents)return;
    if(button.hidden){button.hidden=false;enabled=true;refresh()}
    if(!enabled)return;
    const relative=locked()||!last;
    const dx=relative?e.movementX:e.clientX-last.x;
    const dy=relative?e.movementY:e.clientY-last.y;
    last={x:e.clientX,y:e.clientY};
    if(dx||dy)editor.look(dx,dy)
  },true);
  canvas.addEventListener('mousedown',e=>{
    if(enabled&&locked()&&!modal.open&&e.button===0)
      editor.field.tap(canvas.clientWidth/2,canvas.clientHeight/2)
  });
  document.addEventListener('mouseleave',()=>{last=null});
  modal.addEventListener('close',capture);
  window.addEventListener('blur',()=>{last=null});
  return {locked,release,
    enter(mouse){button.hidden=!mouse;set(mouse)},
    exit(){set(false)},
    escape(){
      if(button.hidden){walking(false);return}
      if(performance.now()-unlockedAt>200)toggle()
    },
    get active(){return enabled},
    get desktop(){return fine.matches}
  }
})();
window.addEventListener('keydown',e=>{
  if(modal.open||e.target.tagName==='INPUT'||mode!=='3d')return;
  if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&['KeyW','KeyA','KeyS','KeyD'].includes(e.code)){
    if(!editor.walking)walking(true);
    editor.movement.add(e.code.slice(-1).toLowerCase());e.preventDefault();return
  }
  if(editor.walking){
    if(e.code==='Escape'){if(!e.repeat)mouseView.escape()}
    else if(e.code.startsWith('Arrow'))editor.movement.add(e.code.slice(5).toLowerCase());
    else if(!e.altKey&&!e.ctrlKey&&!e.metaKey)editor.field.key(e);
    e.preventDefault();return
  }
  let key=e.code,cmd=e.ctrlKey||e.metaKey;
  if(cmd&&['KeyZ','KeyY','KeyD','KeyS'].includes(key)){
    e.preventDefault();if(key==='KeyS')download(snapshot(),'json','application/json');
    else if(key==='KeyD')$('#duplicate').click();
    else if(key==='KeyY'||e.shiftKey)$('#redo').click();else $('#undo').click()
  }else if(!cmd){
    if(key==='Escape'||key==='KeyV')setTool('select');
    if(key==='KeyH')setTool('pan');if(key==='KeyC')setTool('wire');
    if(key==='KeyR')rotate();if(key==='Delete'||key==='Backspace')remove()
  }
});
function pointer(e){const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
const fingers=new Map();
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onwheel=e=>{e.preventDefault();if(editor.walking)return;editor.magnify(Math.exp(-Math.max(-180,Math.min(180,e.deltaY))*.00145))};
canvas.onpointerdown=e=>{
  if(e.pointerType==='mouse'&&mouseView.locked())return;
  canvas.setPointerCapture(e.pointerId);
  const a=pointer(e);fingers.set(e.pointerId,a);
  if(editor.walking){drag={action:'look',last:a,start:a,handle:e.pointerId,btn:e.button};return}
  if(fingers.size>1){drag=null;return}
  const hand=e.button!==0||tool==='pan'||e.shiftKey;
  const h=hand?{}:editor.hit(a.x,a.y,e.pointerType!=='mouse',e.altKey);
  let c=model.parts.find(o=>o.id===h.id);
  if(c?.type==='node'&&tool!=='wire'&&!fromPin)h.pin=null;
  const action=hand?'pan':h.pin?'wire':h.id&&tool==='select'&&!fromPin?(c?'move':'bend'):'orbit';
  drag={start:a,last:a,h,action,c,snap:snapshot(),was:fromPin,initial:c&&{x:c.x,z:c.z},ground:editor.groundAt(a.x,a.y)};
};
canvas.onpointermove=e=>{
  if(editor.walking){
    if(drag?.action==='look'&&drag.handle===e.pointerId){
      const q=pointer(e);
      if(distance(drag.start,q)>5)drag.moved=true;
      if(e.pointerType!=='mouse')editor.look(q.x-drag.last.x,q.y-drag.last.y);
      drag.last=q
    }
    return
  }
  const q=pointer(e);
  if(fingers.size>1){
    const old=[...fingers.values()];fingers.set(e.pointerId,q);
    let nn=[...fingers.values()];
    editor.magnify(distance(...nn)/Math.max(1,distance(...old)));
    editor.pan((nn[0].x+nn[1].x-old[0].x-old[1].x)/2,(nn[0].y+nn[1].y-old[0].y-old[1].y)/2);return
  }
  if(fingers.has(e.pointerId))fingers.set(e.pointerId,q);
  if(!drag||drag.action==='wire'){
    let pin=editor.hit(q.x,q.y,e.pointerType!=='mouse').pin;
    if(pin!==hover){hover=pin;editor.render()}
    canvas.style.cursor=hover||tool==='wire'?'crosshair':tool==='pan'?'move':'grab';
  }
  if(!drag)return;
  if(!drag.moved&&distance(drag.start,q)<5)return;
  const d=drag,dx=q.x-d.last.x,dy=q.y-d.last.y;d.last=q;
  if(d.action==='bend'){
    const w=model.wires.find(w=>w.id===d.h.id);
    picked=w.id;insp.hidden=true;editor.curveWire(w,editor.groundAt(q.x,q.y))
  }
  else if(d.action==='pan')editor.pan(dx,dy);
  else if(d.action==='orbit')editor.orbit(dx,dy);
  else if(d.action==='move'){
    let p=editor.groundAt(q.x,q.y);d.c.x=d.initial.x+p.x-d.ground.x;d.c.z=d.initial.z+p.z-d.ground.z;
    if(!d.moved){picked=d.c.id;insp.hidden=true}
    editor.move(model,d.c)
  }else if(d.action==='wire'){
    fromPin=d.was||d.h.pin;d.cursor=q;editor.render()
  }
  d.moved=true
};
canvas.onpointerup=e=>{
  fingers.delete(e.pointerId);
  if(editor.walking){
    if(drag?.handle===e.pointerId){
      const q=pointer(e);
      if(!drag.moved&&drag.btn===0&&distance(q,drag.start)<7)editor.field.tap(q.x,q.y);
      drag=null
    }
    return
  }
  if(!drag)return;
  let d=drag;drag=null;
  if(d.moved){
    if(['move','bend'].includes(d.action)){remember(d.snap);save();tools();inspect()}
    else if(d.action==='wire'){
      let q=pointer(e),h=editor.hit(q.x,q.y,e.pointerType!=='mouse');
      if(h.pin)connect(h.pin);else {fromPin=rewire=null;notify('');editor.render()}
    }
  }else if(d.action==='wire')connect(d.h.pin);
  else if(tool!=='pan'){
    if(fromPin){fromPin=rewire=null;notify('');editor.render()}
    else if(tool==='wire'&&d.h.id)notify('Нажмите на подсвеченную клемму');
    else pick(d.h.id||null)
  }
  if(e.pointerType!=='mouse'){hover=null;editor.render()}
};
canvas.onpointerleave=()=>{hover=null;editor.render()};
canvas.onpointercancel=e=>{fingers.delete(e.pointerId);if(drag?.moved&&drag.action==='move'){remember(drag.snap);save();tools();inspect()}drag=null;fromPin=rewire=null;notify('');editor.render()};
canvas.ondblclick=e=>{
  if(editor.walking)return;
  const q=pointer(e),c=model.parts.find(p=>p.id===editor.hit(q.x,q.y).id);
  if(c?.type==='key'){remember();c.closed=!c.closed;refresh()}
};
function walking(on,mouse=mouseView.desktop){
  if(!on)mouseView.exit();
  picked=fromPin=rewire=hover=drag=null;fingers.clear();notify('');insp.hidden=true;
  document.body.classList.toggle('walking',on);$('#walkUI').hidden=!on;
  editor.walk(on);tools();editor.resize();
  if(on)mouseView.enter(mouse);
  all('[data-dir]').forEach(b=>b.classList.remove('active'))
}
$('#walk').onclick=e=>walking(true,e.pointerType?e.pointerType==='mouse':mouseView.desktop);
$('#backTable').onclick=()=>walking(false);
$('#viewTable').onclick=()=>editor.walk(true);
window.addEventListener('keyup',e=>{
  if(!editor)return;
  editor.field?.release(e);
  editor.movement.delete(e.code.replace(/^(Key|Arrow)/,'').toLowerCase())
});
window.addEventListener('blur',()=>editor?.movement.clear());
all('[data-dir]').forEach(b=>{
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);editor.movement.add(b.dataset.dir);b.classList.add('active')};
  b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>{editor.movement.delete(b.dataset.dir);b.classList.remove('active')};
  b.oncontextmenu=e=>e.preventDefault()
});
let hourSetting=10.5,windSetting=true;
function timeSettings(){
  try{localStorage.setItem(storageKey+'.environment',JSON.stringify([hourSetting,windSetting]))}catch{}
  editor.setHour(hourSetting);editor.setWind(windSetting);
}
$('#settings').onclick=()=>{
  showDialog('Настройки поля','<div class="row"><h3>Время суток</h3><b id="clock"></b></div><input type="range" min="0" max="23.75" step=".25" aria-label="Время суток" id="hour" value="'+hourSetting+'"><div class="times">'+
    [[6.5,'Sunrise','Утро'],[12,'Sun','День'],[17.75,'Sunset','Вечер'],[23,'Moon','Ночь']].map(([n,k,s])=>'<button data-hour="'+n+'">'+icon(k)+s+'</button>').join('')+
    '</div><div class="row weather"><h3>Ветер в траве</h3><button id="wind"></button></div><div id="fieldOptions"></div><p>Для прогулки нажмите «Прогулка» или WASD. Двигайте мышью для обзора. Esc освобождает курсор.</p><div class="actions"><button id="done" class="primary">Готово</button></div>');
  const repaint=()=>{
    $('#clock').textContent=String(Math.floor(hourSetting)).padStart(2,'0')+':'+String(Math.round(hourSetting%1*60)).padStart(2,'0');
    $('#wind').innerHTML=icon(windSetting?'ToggleRight':'ToggleLeft')+(windSetting?'Вкл.':'Выкл.');
    all('[data-hour]').forEach(b=>b.classList.toggle('active',+b.dataset.hour===hourSetting))
  };
  $('#fieldOptions').innerHTML=[['outbreak','Зомби-апокалипсис'],['cycle','Смена дня и ночи'],['weather','Погода',fieldWeather],['quality','Графика',['Низкая','Средняя','Высокая','Ультра']]].map(([k,n,options])=>'<label>'+n+(options?'<select data-pref="'+k+'">'+options.map((v,i)=>'<option value="'+i+'" '+(fieldPrefs[k]===i?'selected':'')+'>'+v+'</option>').join('')+'</select>':'<input data-pref="'+k+'" type="checkbox" '+(fieldPrefs[k]?'checked':'')+'>')+'</label>').join('');
  all('[data-pref]').forEach(o=>o.onchange=()=>{fieldPrefs[o.dataset.pref]=o.type==='checkbox'?o.checked:+o.value;cachePrefs();editor.resize();editor.field?.ex.save?.()});
  $('#hour').oninput=e=>{hourSetting=+e.target.value;timeSettings();repaint()};
  all('[data-hour]').forEach(b=>b.onclick=()=>{$('#hour').value=b.dataset.hour;hourSetting=+b.dataset.hour;timeSettings();repaint()});
  $('#wind').onclick=()=>{windSetting=!windSetting;timeSettings();repaint()};$('#done').onclick=()=>modal.close();repaint()
};
function start(){
  try{let saved=localStorage.getItem(storageKey);if(saved)model=validProject(saved)}catch{}
  try{editor=makeScene(canvas,frame)}catch(e){
    $('#empty').hidden=false;$('#empty').innerHTML='<h2>WebGL недоступен</h2>Включите аппаратное ускорение в браузере или откройте приложение на устройстве с WebGL.';console.error(e);return
  }
  const icons=editor.thumbnails();
  try{let a=JSON.parse(localStorage.getItem(storageKey+'.environment'));if(a&&Number.isFinite(a[0])&&a[0]>=0&&a[0]<24){hourSetting=a[0];windSetting=!!a[1]}}catch{}
  timeSettings();driveStick();
  $('#catalog').innerHTML=Object.entries(kinds).map(([k,t])=>'<button class="part" draggable="'+(k!=='wire')+'" data-kind="'+k+'" title="'+t.name+'"><img draggable="false" alt="" src="'+icons[k]+'">'+t.name+'</button>').join('');
  all('.part').forEach(b=>{
    b.onclick=()=>add(b.dataset.kind);
    b.ondragstart=e=>{e.dataTransfer.setData('text/plain',b.dataset.kind);e.dataTransfer.effectAllowed='copy'}
  });
  canvas.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'};
  canvas.ondrop=e=>{e.preventDefault();const p=pointer(e),kind=e.dataTransfer.getData('text/plain');if(Object.hasOwn(kinds,kind))add(kind,editor.groundAt(p.x,p.y))};
  refresh();editor.resize();
  new ResizeObserver(()=>{if(mode==='3d'){
    editor.resize();
    if(!insp.hidden&&issues.some(o=>o.id===picked))editor.reveal(picked,insp.offsetLeft,insp.offsetTop)
  }else showPaper(true)}).observe($('#lab'))
}
start();
