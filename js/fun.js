'use strict';
fieldModules.push(api=>{
  const {root,ctx,button,handlers,pages,hooks,wild,say}=api;
  const modes=[
    ['Тестостерон','Лунный прыжок','Прыжки втрое выше обычных.'],
    ['Нандролон','Звери-пружинки','Звери растягиваются и сжимаются в такт.'],
    ['Станозолол','Карнавал','Вокруг тебя кружится вихрь конфетти.'],
    ['Креатин','Смотритель','Туманный дух следует за тобой. Подойдёшь ближе — он исчезнет.'],
    ['Оксесетанол · вымышленный','Пузырьки','Радужные пузыри всплывают вокруг тебя.'],
    ['Метан · метандиенон','Метеоритный дождь','Золотые метеоры падают с неба.'],
    ['Тренболон','Торнадо','Красный вихрь поднимается от земли.'],
    ['Тестостерон пропионат','Электроёж','Вокруг тебя вспыхивают голубые иглы.'],
    ['Тестостерон энантат','Сатурн','Вокруг тебя вращаются два наклонных кольца из кристаллов.'],
    ['Тестостерон ципионат','Снежный шар','За тобой следует персональная метель.'],
    ['Гормон роста · соматропин','Гиганты','Все звери вырастают вдвое.']
  ];
  let remaining=0,party,ghost,next=0;
  api.funMode=-1;
  pages[7]=()=>'<h3>Эффекты · 60 секунд</h3><p>Все эффекты вымышлены. В жизни эти вещества так не действуют.</p>'+
    (remaining?'<div class="stock"><strong>'+modes[api.funMode][1]+' · '+Math.ceil(remaining)+' с</strong>'+button('funOff','Отключить')+'</div>':'')+
    [0,7,8,9,1,2,5,6,10,3,4].map(i=>{
      const [name,title,help]=modes[i];
      const heading={0:'Тестостерон',1:'Другие стероиды',10:'Другие режимы'}[i];
      return (heading?'<h3>'+heading+'</h3>':'')+
      '<div class="stock"><strong>'+name+'</strong>'+button('fun-'+i,title,i===api.funMode)+'</div><p>'+help+'</p>'}).join('');
  let swarm;
  function particles(){
    const shapes=[new T.SphereGeometry(.16,12,8),new T.ConeGeometry(.09,.95,6),new T.OctahedronGeometry(.12)];
    const ink=new T.MeshBasicMaterial({transparent:true,opacity:.85,depthWrite:false});
    const cloud=new T.InstancedMesh(shapes[0],ink,96);
    cloud.frustumCulled=false;root.add(cloud);
    const spot=new T.Object3D(),color=new T.Color();
    return {cloud,draw(mode,t,p){
      cloud.visible=true;cloud.position.set(p.x,0,p.z);
      cloud.geometry=shapes[mode===4?0:mode===5||mode===7?1:2];
      ink.wireframe=mode===4;
      for(let i=0;i<96;i++){
        const a=i*2.4,r=2+i%13*.44,f=(i*.618+t*.44)%1;
        let angle=a,radius=r,y=f*5,size=1,hue=i/96;
        spot.rotation.set(0,0,0);
        switch(mode){
          case 4: angle+=.13*Math.sin(t+a);size=.45+f;break;
          case 5: y=10*(1-f);radius+=y*.35;hue=.09;spot.rotation.set(0,a,-.34,'YXZ');break;
          case 6: angle+=t*3;radius=2+f*3;hue=.025*f;spot.rotation.z=t+a;break;
          case 7: y=.4+2*Math.sin(a)*Math.sin(a);size=Math.pow(f,4);hue=.53;spot.rotation.set(0,a,1.57,'YXZ');break;
          case 8: angle=i*pi/24+t*(i<48?1:-1);radius=i<48?3:4;
            y=1.6+1.35*Math.sin(angle)*(i<48?1:-1);hue=i<48?.76:.12;spot.rotation.y=t;break;
          case 9: angle+=t*.5;y=5*(1-f);size=.45;hue=.57;break
        }
        spot.position.set(radius*Math.cos(angle),y,radius*Math.sin(angle));
        spot.scale.setScalar(size);spot.updateMatrix();
        cloud.setMatrixAt(i,spot.matrix);cloud.setColorAt(i,color.setHSL(hue,.95,mode===9?.91:.62))
      }
      cloud.instanceMatrix.needsUpdate=cloud.instanceColor.needsUpdate=true
    }}
  }
  function reset(){
    if(swarm)swarm.cloud.visible=false;
    if(party)party.visible=false;
    if(ghost)ghost.visible=false;
    if(api.funMode===1||api.funMode===10)for(const a of wild.all)a.g.scale.setScalar(1);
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
    if(api.funMode===10){
      const size=1+Math.min(1,elapsed,remaining);
      for(const a of wild.all)a.g.scale.setScalar(a.life==='roaming'?size:1)
    }else if(api.funMode>=4){
      swarm??=particles();swarm.draw(api.funMode,elapsed,p)
    }else if(api.funMode===1){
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
