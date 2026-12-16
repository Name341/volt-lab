'use strict';
function bearMatch(){
  const cells=Array.from({length:64},(_,i)=>(i+(i>>3))%2?(i<24?-1:i>=40?1:0):0);
  let turn=1,chain=-1,taken=[],quiet=0,result=null;
  function moves(){
    if(result)return [];
    const jumps=[],steps=[];
    cells.forEach((piece,from)=>{
      if(piece*turn<=0||chain!==-1&&from!==chain)return;
      const king=Math.abs(piece)===2;
      for(const dx of [-1,1])for(const dy of [-1,1]){
        let over=-1;
        for(let x=from%8+dx,y=(from>>3)+dy;x>=0&&x<8&&y>=0&&y<8;x+=dx,y+=dy){
          const to=y*8+x;
          if(cells[to]){
            if(over!==-1||cells[to]*turn>0||taken.includes(to))break;
            over=to;continue
          }
          if(over!==-1)jumps.push({from,to,over});
          else if(king||dy===-turn)steps.push({from,to,over});
          if(!king)break
        }
      }
    });
    return jumps.length||chain!==-1?jumps:steps
  }
  function play({from,to,over}){
    const piece=cells[from];
    cells[from]=0;
    cells[to]=(turn===1?to<8:to>=56)?turn*2:piece;
    if(over!==-1){
      taken.push(over);chain=to;
      if(moves().length)return;
      for(const i of taken)cells[i]=0;
      taken=[];chain=-1
    }
    quiet=over===-1&&Math.abs(piece)===2?quiet+1:0;
    turn=-turn;
    if(!moves().length)result=turn===1?'loss':'win';
    else if(quiet>=30)result='draw'
  }
  function reply(){
    const choices=moves().map(m=>({m,score:Math.random()+(m.to>=56&&cells[m.from]===-1?2:0)+(m.over>=0?Math.abs(cells[m.over]):0)}));
    return choices.sort((a,b)=>b.score-a.score)[0].m
  }
  return {cells,moves,play,reply,get turn(){return turn},get chain(){return chain},get result(){return result}}
}

// Paint each disc at a fixed resolution, independent of button grid sizing.
function drawChecker(cell,piece){
  const disc=document.createElement('canvas');
  disc.width=disc.height=128;
  disc.style.cssText='position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none';
  const c=disc.getContext('2d'),white=piece>0;
  function circle(y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(64,y,r,0,Math.PI*2);c.fill()
  }
  if(!piece)circle(64,22,'#7effc6');
  else{
    circle(68,52,'#421e13');
    circle(62,52,cell.disabled?'#462015':'#78ffd2');
    circle(62,47,white?'#c89c6d':'#821920');
    circle(59,46,white?'#fff9e6':'#ff7961');
    const fill=c.createLinearGradient(0,20,0,100);
    fill.addColorStop(0,white?'#fffef9':'#ff543c');
    fill.addColorStop(1,white?'#ecd1a3':'#ad1423');
    circle(61,40,fill);
    c.strokeStyle=white?'#d4ad77':'#982d20';c.lineWidth=3;c.stroke();
    if(Math.abs(piece)===2){
      c.font='bold 62px sans-serif';c.textAlign='center';
      c.fillStyle=white?'#773a17':'#ffe7a3';c.fillText('★',64,82)
    }
  }
  cell.style.position='relative';cell.append(disc)
}

fieldModules.push(api=>{
  const {root,actions,maps,hooks,s,handlers,button,say}=api;
  const x=-9,z=10,g=group(root,x,0,z),wood=material(0x824529),tan=material(0xe4b67b),
    fur=material(0x623721),dark=material(0x20161a),ivory=material(0xfff1cc),red=material(0xab3726);
  fBox(g,wood,0,.8,0,1.58,.12,1.32,.04);
  for(const a of [-1,1])for(const b of [-1,1])fBox(g,wood,a*.65,.39,b*.52,.12,.78,.12);
  for(let i=0;i<64;i++){
    const u=(i%8-3.5)*.136,v=((i>>3)-3.5)*.136,black=(i+(i>>3))%2;
    fBox(g,black?dark:tan,u,.872,v,.136,.024,.136);
    if(black&&(i<24||i>=40))cyl(g,i<24?red:ivory,u,.903,v,.052,.038,0,.052,16)
  }
  cyl(g,wood,0,.28,-1.08,.44,.56);
  const bear=group(g,0,0,-1.08);
  function oval(m,x,y,z,w,h,d){
    const o=mesh(bear,geo('bearSeat',()=>new T.SphereGeometry(1,20,14)),m,x,y,z);
    o.scale.set(w,h,d);return o
  }
  oval(fur,0,1,0,.53,.62,.41);oval(tan,0,1,.19,.39,.45,.27);
  oval(fur,0,1.72,.09,.46,.42,.41);
  oval(tan,0,1.61,.425,.24,.17,.18);oval(dark,0,1.68,.584,.105,.068,.064);
  for(const k of [-1,1]){
    oval(fur,k*.34,2,.08,.15,.15,.1);oval(tan,k*.34,2,.144,.09,.09,.055);
    oval(dark,k*.162,1.8,.465,.047,.055,.034);oval(ivory,k*.16,1.815,.49,.014,.014,.014);
    oval(fur,k*.46,1.16,.27,.15,.16,.41).rotation.x=.45;
    oval(fur,k*.44,.97,.62,.16,.105,.16);
    oval(fur,k*.34,.57,.32,.2,.24,.34)
  }
  fieldBatch(g);fieldShadow(g,2.8,3.8,0,-.32);
  const wall=api.wall;
  api.wall=(u,v,r)=>Math.abs(u-x)<.8+r&&v>z-1.55-r&&v<z+.66+r||wall(u,v,r);
  maps.push((c,X,Z,k,big)=>{
    c.save();c.translate(X(x),Z(z));c.fillStyle='#ffce70';c.fillRect(-7,-7,14,14);
    c.fillStyle='#432820';c.fillRect(-6,-6,6,6);c.fillRect(0,0,6,6);
    if(big){c.font='bold 16px Arial';c.textAlign='right';c.fillStyle='#ffdc92';c.fillText('Шашки',-10,15)}
    c.restore()
  });
  let game,selected=-1,timer;
  function open(){
    if(!game||game.result){game=bearMatch();selected=-1}
    showDialog('Шашки с медведем','<section id="bearGame"><div id="bearStatus" aria-live="polite"></div><div id="bearBoard"></div><small>Вы играете белыми. Выберите шашку и подсвеченное поле. Взятие обязательно. ★ — дамка.</small><button id="bearAgain" hidden>Новая партия</button></section>');
    const board=$('#bearBoard'),again=$('#bearAgain');
    again.onclick=()=>{game=bearMatch();selected=-1;draw()};
    modal.addEventListener('close',()=>clearTimeout(timer),{once:true});
    function move(m){
      game.play(m);selected=game.chain;
      if(game.result==='win'){s.vodka++;api.save?.()}
      draw()
    }
    function draw(){
      clearTimeout(timer);
      const moves=game.moves(),mine=game.turn===1;
      again.hidden=!game.result;
      $('#bearStatus').textContent=({win:'Победа! В рюкзаке +1 водка',loss:'Медведь выиграл',draw:'Ничья'})[game.result]||
        (!mine?'Медведь думает…':game.chain>=0?'Продолжайте взятие':moves[0].over>=0?'Ваш ход · нужно взять':'Ваш ход · белые');
      const count=side=>game.cells.filter(p=>p*side>0).length;
      $('#bearStatus').textContent+=' · '+count(1)+' : '+count(-1);
      board.replaceChildren();
      game.cells.forEach((piece,i)=>{
        const cell=document.createElement('button'),dest=moves.find(m=>m.from===selected&&m.to===i);
        cell.className=((i+(i>>3))%2?'brown ':'')+(selected===i?'picked':dest?'target':'');
        cell.disabled=!mine||!dest&&!moves.some(m=>m.from===i);
        cell.setAttribute('aria-label','abcdefgh'[i%8]+(8-(i>>3))+(piece>0?' белая':piece<0?' красная':''));
        if(piece||dest)drawChecker(cell,piece);
        cell.onclick=()=>{if(dest)move(dest);else{selected=i;draw()}};
        board.append(cell)
      });
      if(!mine&&!game.result)timer=setTimeout(()=>{if(modal.open&&board.isConnected)move(game.reply())},520)
    }
    draw()
  }
  actions.push({g,x,z,label:'Шашки с медведем',use:open});
  s.vodka=0;s.swayTime=0;
  const bag=api.pages[0];
  api.pages[0]=()=>'<div class="stock"><strong>Водка × '+s.vodka+'</strong>'+button('drink',s.swayTime>0?'Осталось '+Math.ceil(s.swayTime)+' с':'Выпить · 60 с',!s.vodka||s.swayTime>0)+'</div><small>Выиграйте у медведя к юго-западу от лагеря. После глотка камеру будет качать минуту.</small>'+bag();
  handlers.drink=()=>{
    if(!s.vodka||s.swayTime>0)return;
    s.vodka--;s.swayTime=60;api.save?.();modal.close();say('Водка · покачивание на 60 секунд')
  };
  hooks.push(dt=>{s.swayTime=Math.max(0,s.swayTime-dt)});
  api.swayCamera=camera=>{
    if(!s.swayTime)return;
    const t=60-s.swayTime,k=Math.min(1,t/1.5,s.swayTime/2);
    camera.rotation.z+=k*(.075*Math.sin(t*1.7)+.018*Math.sin(t*4.3));
    camera.rotation.x+=k*.028*Math.sin(t*2.15);
    camera.rotation.y+=k*.038*Math.sin(t*1.31);
    camera.fov+=k*2.6*Math.sin(t*1.9)
  }
});
