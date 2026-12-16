'use strict';
fieldModules.push(api=>{
  const {root,ctx,button,handlers,pages,hooks,wild,say}=api;
  const modes=[
    ['Тестостерон','Лунный прыжок','Прыжки втрое выше обычных.'],
    ['Нандролон','Звери-пружинки','Звери растягиваются и сжимаются в такт.'],
    ['Станозолол','Карнавал','Вокруг тебя кружится вихрь конфетти.'],
    ['Креатин','Смотритель','Туманный дух следует за тобой. Подойдёшь ближе — он исчезнет.']
  ];
  let remaining=0,party,ghost,next=0;
  api.funMode=-1;
  pages[7]=()=>'<h3>Эффекты · 60 секунд</h3><p>Все эффекты вымышлены. Названия настоящие, в жизни эти вещества так не действуют.</p>'+
    (remaining?'<div class="stock"><strong>'+modes[api.funMode][1]+' · '+Math.ceil(remaining)+' с</strong>'+button('funOff','Отключить')+'</div>':'')+
    '<h3>Стероиды</h3>'+modes.map(([name,title,help],i)=>
      (i===3?'<h3>Креатин · отдельный режим</h3>':'')+
      '<div class="stock"><strong>'+name+'</strong>'+button('fun-'+i,title,i===api.funMode)+'</div><p>'+help+'</p>').join('');
  function reset(){
    if(party)party.visible=false;
    if(ghost)ghost.visible=false;
    if(api.funMode===1)for(const a of wild.all)a.g.scale.setScalar(1);
    api.funMode=-1;remaining=0
  }
  handlers.funOff=()=>{reset();return 'Эффекты отключены'};
  handlers.fun=i=>{
    if(!modes[i])return;
    reset();api.funMode=i;remaining=60;next=0;
    modal.close();say(modes[i][1]+' · 60 с')
  };
  const hide=api.hide;
  api.hide=()=>{reset();hide?.()};
  function confetti(){
    const g=group(root),shape=new T.BoxGeometry(.09,.17,.018);
    const colors=[0xff3769,0x63ffe1,0xffdc27,0xaf66ff,0x38afff].map(color=>new T.MeshBasicMaterial({color}));
    for(let i=0;i<55;i++){
      const m=mesh(g,shape,colors[i%5],0,0,0);
      m.castShadow=m.receiveShadow=false
    }
    return g
  }
  function spirit(){
    const g=group(root),veil=new T.MeshBasicMaterial({color:0x32265c,transparent:true,opacity:.82,depthWrite:false,side:T.DoubleSide});
    const glow=new T.MeshBasicMaterial({color:0x78fff3});
    mesh(g,new T.ConeGeometry(.68,2,9),veil,0,1.1,0);
    mesh(g,new T.OctahedronGeometry(.42),veil,0,2.13,0);
    mesh(g,new T.TorusGeometry(.43,.025,6,36),glow,0,2.75,0).rotation.x=1.28;
    mesh(g,new T.OctahedronGeometry(.13),glow,0,2.14,.36);
    for(let k of [-1,1])for(let i=0;i<3;i++)
      mesh(g,new T.OctahedronGeometry(.09),glow,k*(.65+i*.17),1.25+i*.27,0);
    g.traverse(o=>{o.castShadow=o.receiveShadow=false});
    return g
  }
  hooks.push((dt,t,p)=>{
    if(!remaining)return;
    remaining-=dt;
    if(remaining<=0){reset();say('Эффект закончился');return}
    const elapsed=60-remaining;
    if(api.funMode===1){
      for(const a of wild.all){
        const h=a.life==='roaming'?1+.42*Math.sin(t*5+a.seed):1;
        a.g.scale.set(1/Math.sqrt(h),h,1/Math.sqrt(h))
      }
    }else if(api.funMode===2){
      party??=confetti();party.visible=true;party.position.set(p.x,0,p.z);
      party.children.forEach((m,i)=>{
        const angle=i*2.4+t*.72,r=2+i%7*.47;
        m.position.set(Math.sin(angle)*r,(i*.69+t*1.25)%4.8,Math.cos(angle)*r);
        m.rotation.set(t*3+i,angle,t*4+i)
      })
    }else if(api.funMode===3){
      ghost??=spirit();
      if(elapsed>=next){
        const angle=(ctx.driving?ctx.heading+pi:ctx.angle)+.35*Math.sin(elapsed*3);
        ghost.position.set(p.x-8*Math.sin(angle),0,p.z-8*Math.cos(angle));
        ghost.visible=true;next=elapsed+6
      }
      if(ghost.visible&&api.dist(ghost.position,p)<3){
        ghost.visible=false;next=elapsed+1.5;say('Смотритель растворился…')
      }
      ghost.position.y=.35+.26*Math.sin(t*2.6);
      ghost.rotation.y=Math.atan2(p.x-ghost.position.x,p.z-ghost.position.z);
      ghost.rotation.z=.12*Math.cos(t*1.7)
    }
  })
});
