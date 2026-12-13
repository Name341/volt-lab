'use strict';
let experiment=null;
const hasSource=()=>model.parts.some(c=>c.type==='source');
const hasLC=()=>model.parts.some(c=>c.type==='coil')&&model.parts.some(c=>c.type==='cap');
const waveNumber=(n,s=4)=>Math.abs(n)<1e-10?'0':fmt(n,s);
function timeText(seconds){
  return Math.abs(seconds)>=1?fmt(seconds,4)+' с':Math.abs(seconds)<.001&&seconds!==0?fmt(seconds*1e6,4)+' мкс':fmt(seconds*1000,4)+' мс'
}
function startCalculation(){
  experiment=null;
  if(!run)return null;
  const lc=oscillator(model);
  if(lc?.stateAt){
    const sc=experiment={...lc,t:0,paused:false,page:0,last:0,rate:1,ref:1e-10};
    sc.uMax=0;sc.iMax=0;
    for(let k=0;k<=240;k++){
      const s=lc.stateAt(lc.span*k/240);
      sc.uMax=Math.max(sc.uMax,Math.abs(s.u));sc.iMax=Math.max(sc.iMax,Math.abs(s.i))
    }
    sc.ref=Math.max(sc.ref,sc.iMax);
    const initial=lc.sample(0);
    if(!lc.excited)initial.note='Нет начального возбуждения. Измените U₀ конденсатора.';
    return initial
  }
  if(!hasSource())return {error:lc?.reason||'Подключите источник или соберите замкнутый LC-контур.',data:{}};
  const dc=solve(model);
  if(lc?.reason&&!dc.error)dc.note=lc.reason+' Показан установившийся режим.';
  return dc
}
function snapshotText(c,v){
  if(!v)return '';
  let h='<b>I</b> = '+fmt(Math.abs(v.i))+' А · <b>U</b> = '+fmt(Math.abs(v.u))+' В<br><b>P</b> = '+fmt(v.p)+' Вт';
  if(c.type==='cap')h+='<br>q = '+fmt(c.value*Math.abs(v.u))+' мкКл<br>W<sub>C</sub> = '+fmt(c.value*v.u**2/2)+' мкДж';
  if(c.type==='coil')h+='<br>W<sub>L</sub> = '+fmt(c.value*v.i*v.i/2)+' мДж';
  if(c.type==='coil'||c.type==='source')h+='<br>Потери на r = '+fmt(c.r*v.i*v.i)+' Вт';
  return h
}
function shortScope(){
  const s=result.state;
  return '<span class="iu">I<sub>L</sub> '+waveNumber(s.i,3)+' А</span><span class="uv">U<sub>C</sub> '+waveNumber(s.u,3)+' В</span><span class="seeGraph">'+icon('Activity')+' График</span>'
}
function scopeRefresh(){
  const sc=experiment;if(!sc)return;
  result=sc.sample(sc.t);editor.showInstant(result,sc.ref,sc.paused);
  if(mode==='3d'){
    const b=$('#readings');
    if(!b.hidden&&b.querySelector('.iu')){
      b.querySelector('.iu').lastChild.textContent=' '+waveNumber(result.state.i,3)+' А';
      b.querySelector('.uv').lastChild.textContent=' '+waveNumber(result.state.u,3)+' В'
    }
    const pickedPart=selected();
    if(pickedPart&&$('#instant'))$('#instant').innerHTML=snapshotText(pickedPart,result.data[pickedPart.id]);
    if(pickedPart&&$('#wireInstant'))$('#wireInstant').textContent=fmt(Math.abs(result.wireI[pickedPart.id]))+' А';
    for(let m of all('[data-gauge]')){
      let p=model.parts.find(o=>o.id===m.dataset.gauge);
      if(p)m.textContent=fmt(Math.abs(result.data[p.id][p.type==='amp'?'i':'u']))+(p.type==='amp'?' А':' В')
    }
  }
  if(modal.open&&$('#oscilloscope'))updateChart();
}
function advanceExperiment(t){
  requestAnimationFrame(advanceExperiment);
  const sc=experiment;
  if(!sc||!run||!editor)return;
  if(document.hidden||sc.paused||(modal.open?!$('#oscilloscope'):mode!=='3d')){sc.last=0;return}
  if(!sc.last){sc.last=t;return}
  if(t-sc.last<32)return;
  const dt=Math.min(.12,(t-sc.last)/1000);sc.last=t;
  sc.t+=dt*sc.span/14*sc.rate;
  scopeRefresh()
}
requestAnimationFrame(advanceExperiment);
function scopeDialog(){
  const sc=experiment;if(!sc)return;
  const subtitle=sc.excited?sc.type:'Равновесие. Задайте другое U₀.';
  showDialog('Колебательный контур',
   '<section id="oscilloscope">'+
   '<div class="scopeInfo"><b>'+subtitle+'</b><span>'+(sc.period?'T = '+timeText(sc.period)+' · f = '+fmt(sc.frequency,5)+' Гц':'Периода нет')+'</span></div>'+
   '<div class="legend"><span class="uv">U<sub>C</sub> <strong id="uc"></strong></span><span class="iu">I<sub>L</sub> <strong id="il"></strong></span><span id="timeLive"></span></div>'+
   '<canvas id="chart" aria-label="График напряжения на конденсаторе и тока катушки во времени"></canvas>'+
   '<input type="range" id="scrub" min="0" max="2000" step="1" value="0" aria-label="Момент времени">'+
   '<div class="transport"><button id="restart" title="С начала">'+icon('ListRestart')+'</button><button id="pause" class="active"></button><button id="rate" title="Темп воспроизведения">1×</button></div>'+
   '<div class="scopeEnergy"><span>Конденсатор<b id="wc"></b></span><span>Катушка<b id="wl"></b></span><span>Сумма<b id="wt"></b></span></div>'+
   '<p class="scopeNote">Слева шкала напряжения в вольтах, справа — тока в амперах. Положительный ток идёт от вывода 1 к выводу 2 катушки. Время на графике физическое. Для наглядности один экран воспроизводится за 14 с при 1×.</p>'+
   '<button class="scopeTable" id="instantTable">'+icon('TableProperties')+'Показания в этот момент</button></section>');
  function controls(){
    $('#pause').innerHTML=sc.paused?icon('Play')+'Продолжить':'Ⅱ &nbsp; Пауза';
    $('#rate').textContent=fmt(sc.rate)+'×'
  }
  $('#pause').onclick=()=>{sc.paused=!sc.paused;sc.last=0;controls();scopeRefresh()};
  $('#restart').onclick=()=>{sc.t=0;sc.page=0;sc.last=0;sc.paused=false;controls();scopeRefresh()};
  $('#rate').onclick=()=>{sc.rate=sc.rate===1?2:sc.rate===2?.25:sc.rate===.25?.5:1;controls()};
  $('#scrub').oninput=e=>{
    sc.paused=true;sc.t=(sc.page+Number(e.target.value)/2000)*sc.span;
    controls();scopeRefresh()
  };
  $('#instantTable').onclick=()=>readings(true);
  controls();updateChart()
}
function updateChart(){
  const sc=experiment,s=result.state,canvas=$('#chart');
  if(!canvas||!sc)return;
  if(!sc.paused)sc.page=Math.floor(sc.t/sc.span);
  const shown=Math.min(1,Math.max(0,sc.t/sc.span-sc.page));
  $('#uc').textContent=waveNumber(s.u)+' В';$('#il').textContent=waveNumber(s.i)+' А';
  $('#timeLive').textContent=timeText(s.t);
  for(const [id,v] of [['wc',s.wc],['wl',s.wl],['wt',s.wc+s.wl]])$('#'+id).textContent=waveNumber(v*1000)+' мДж';
  $('#scrub').value=String(Math.round(shown*2000));
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  const dpr=Math.min(window.devicePixelRatio||1,2);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
  }
  const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const x0=w>420?52:42,x1=w-x0,y0=20,y1=h-30,mid=(y0+y1)/2;
  const x=k=>x0+(x1-x0)*k,y=(val,max)=>mid-val/(max||1)*(mid-y0);
  function stroke(xa,ya,xb,yb,color,width=1){
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(xa,ya);ctx.lineTo(xb,yb);ctx.stroke()
  }
  const blue='#205df4',orange='#c35b09';
  ctx.textBaseline='middle';ctx.font='600 '+(w>450?12:10)+'px Manrope,Arial';ctx.textAlign='center';
  for(let k=0;k<=8;k++){
    const X=x(k/8);stroke(X,y0,X,y1,'#e1e9f4');
    if(k%2===0){ctx.fillStyle='#5e7086';ctx.fillText(timeText((sc.page+k/8)*sc.span),X,y1+17,(x1-x0)/4-3)}
  }
  for(let k=-2;k<=2;k++){
    const Y=y(k,2);stroke(x0,Y,x1,Y,k===0?'#99abc5':'#e1e9f4');
    if(k%2===0){
      ctx.textAlign='right';ctx.fillStyle=blue;ctx.fillText(fmt(k*(sc.uMax||1)/2,3),x0-6,Y,x0-7);
      ctx.textAlign='left';ctx.fillStyle=orange;ctx.fillText(fmt(k*(sc.iMax||1)/2,3),x1+6,Y,w-x1-7)
    }
  }
  const X=x(shown);stroke(X,y0-7,X,y1+4,'#40526b',1.25);
  for(const [key,max,color] of [['u',sc.uMax,blue],['i',sc.iMax,orange]]){
    ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=2.15;
    for(let k=0;k<=600;k++){
      const p=sc.stateAt((sc.page+k/600)*sc.span);
      ctx.lineTo(x(k/600),y(p[key],max))
    }
    ctx.stroke();ctx.beginPath();ctx.arc(X,y(s[key],max),4.6,0,2*Math.PI);
    ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=1.5;ctx.stroke()
  }
}
