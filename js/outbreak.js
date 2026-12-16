'use strict';
fieldModules.push(api=>{
  const {root,ctx,s,dist,valley,player,car,wild,say,quest,hurt}=api;
  const rand=fieldSeed(9901),infected=group(root),horde=[],skin=material(0x899969,.03,.87),
    boots=material(0x232520),eyes=material(0xff9f3b,0,.4,{emissive:0xff6a00,emissiveIntensity:2}),
    coats=[0x3c504c,0x964325,0x36475b].map(x=>material(x));
  const types=['Бродяга','Бегун','Громила'];
  function spawn(i){
    const type=i%3,g=group(infected),body=group(g,0,.91,0),limbs=[];
    const m=coats[type];
    fBox(body,m,0,.28,0,.49,.68,.32,.09);
    fBox(body,boots,0,.025,0,.52,.085,.36,.025);
    fBox(body,skin,.035,.751,.086,.306,.354,.322,.07).rotation.z=.22;
    fBox(body,boots,.018,.905,.053,.31,.095,.34,.04);
    for(let k of [-1,1]){
      fBox(body,eyes,k*.069,.77,.247,.062,.032,.019);
      const arm=group(g,k*.296,1.42,0),leg=group(g,k*.128,.91,0);
      fBox(arm,m,0,-.214,0,.163,.42,.183,.043);
      fBox(arm,skin,0,-.528,.061,.137,.35,.146,.041).rotation.x=-.3;
      fBox(leg,boots,0,-.42,0,.211,.88,.213,.043);
      fBox(leg,boots,0,-.825,.065,.222,.153,.34,.035);
      fieldBatch(leg);limbs.push({arm,leg,k})
    }
    fieldBatch(body);fieldShadow(g,1.6,1);
    const scale=[1,.94,1.24][type];g.scale.set(scale*(type===2?1.32:1),scale,scale);
    const a=2.38*i+.4,r=i?22+rand()*74:15;
    const zed={g,body,limbs,x:r*Math.sin(a),z:-r*Math.cos(a),type,scale,hp:[2,1,4][type],phase:i*3,alert:0,turn:a,cool:0,fall:0};
    if(i>=15){
      const room=valley.buildings[i-15];
      zed.x=room.x;zed.z=room.z-1;zed.turn=0
    }
    while(valley.blocked(zed.x,zed.z,.35))zed.x+=1;
    return zed
  }
  infected.visible=false;
  const halo=new T.MeshBasicMaterial({color:0xb8ff59,transparent:true,opacity:.75});
  const markers=wild.all.map(a=>{const o=mesh(a.g,new T.TorusGeometry(.24,.027,6,25),halo,0,a.k*1.71,0);o.rotation.x=half;o.visible=false;o.castShadow=false;return o});
  let bite=0,active=false;
  function noise(x,z,reach){
    for(const a of horde)if(dist(a,{x,z})<reach){a.alert=6;a.tx=x;a.tz=z}
  }
  function strike(a,power){
    if(!a||!a.hp)return;
    a.stun=.26;a.windup=0;a.hp=Math.max(0,a.hp-power);a.alert=6;a.tx=player.x;a.tz=player.z;
    if(!a.hp){a.spin=1.3;a.pitch=0;
      const back={x:a.x-1.6*Math.sin(a.turn),z:a.z-1.6*Math.cos(a.turn)};
      a.side=valley.clear(a,back,api.wall)?-1:1;s.coins+=6;s.scrap++;quest('Первый заражённый');say(types[a.type]+' · +6 монет и деталь')}
    else say(types[a.type]+' · '+a.hp+' ♥',.65)
  }
  function pick(dir,range,from=player){
    let best=null;
    for(const a of horde){
      if(!active||a.hp<=0)continue;
      const v=vec(a.x-from.x,1.19*a.scale-(ctx.driving?from.y:1.54+api.jump),a.z-from.z),d=v.dot(dir);
      if(d<0||d>range||v.addScaledVector(dir,-d).length()>.78*a.scale+d*.015)continue;
      const clear=valley.clear(from,a,api.wall);
      if(clear){best=a;range=d}
    }
    return best
  }
  api.foes={horde,noise,strike,pick};
  api.maps.push((c,X,Z,k,big)=>{if(active)for(const a of horde)if(a.hp){c.fillStyle='#ff634e';c.beginPath();c.arc(X(a.x),Z(a.z),big?6:4,0,2*pi);c.fill()}});
  api.hooks.push((dt,t,p)=>{
    if(active!==fieldPrefs.outbreak){
      active=infected.visible=fieldPrefs.outbreak;
      if(active&&!horde.length)for(let i=0;i<19;i++)horde.push(Object.assign(spawn(i),api.savedHorde?.[i]));
      if(active&&api.savedHorde)api.savedHorde=null;
      wild.all.forEach((a,i)=>{a.infected=active&&(a.infected||[3,8,11,12,16].includes(i));markers[i].visible=!!a.infected});
      say(active?'Заражение · Красные метки на карте':'Спокойная прогулка')
    }
    for(const a of wild.all){
      if(a.kind!==3)continue;
      const d=dist(player,a);
      a.chasing=a.life==='roaming'&&!ctx.driving&&d<(a.chasing?17:10)&&valley.clear(a,player,api.wall);
      a.cooldown=Math.max(0,(a.cooldown||0)-dt);
      if(!a.chasing||d>2.15||a.cooldown){
        a.windup=0;continue
      }
      if(!a.windup)say('Медведь атакует!',.65);
      a.windup+=dt;
      if(a.windup>=.55){
        a.cooldown=2;a.windup=0;
        if(api.guard)s.energy=Math.max(0,s.energy-10);
        else if(api.jump<.48)hurt(20)
      }
    }
    if(!active)return;
    bite-=dt;
    function contact(dmg){
      if(bite>0||api.jump>.48)return;
      bite=1.6;
      if(ctx.driving){s.damage=Math.min(100,s.damage+2);return}
      if(api.guard){s.energy=Math.max(0,s.energy-7);return}
      hurt(dmg);s.virus=Math.min(100,s.virus+8);say('Контакт · Заражение '+s.virus+'%',1)
    }
    for(const a of horde){
      const d=dist(a,p);
      if(!a.hp){
        a.fall+=dt;
        a.spin=(a.spin??1.3)+dt*8.6;
        a.pitch=(a.pitch||0)+dt*a.spin;
        if(a.pitch>half){a.pitch=half;a.spin=a.spin>.9?-a.spin*.17:0}
        a.g.rotation.x=(a.side||-1)*a.pitch;a.g.position.y=.23*a.scale*Math.sin(a.pitch);
        a.g.position.x=a.x;a.g.position.z=a.z;a.g.rotation.y=a.turn;
        if(a.fall>5)a.g.visible=false;
        if(a.fall>60&&d>18){a.hp=[2,1,4][a.type];a.fall=0;a.g.rotation.x=0;a.g.position.y=0;a.windup=0}
        continue
      }
      a.g.visible=d<[52,72,110,156][fieldPrefs.quality];
      const detect=(valley.dark?19:12)+(ctx.driving?10:player.speed*1.22)+(api.lit?13:0);
      const seen=d<detect&&valley.clear(a,p,api.wall);
      if(seen){
        if(!a.type&&!(a.rally>t)){noise(p.x,p.z,d+10);a.rally=t+7}
        a.alert=3;a.tx=p.x;a.tz=p.z
      }else if(valley.dark&&api.baseLight&&Math.hypot(a.x,a.z)<22){a.tx=0;a.tz=0;a.alert=1}
      a.alert-=dt;
      a.stun=Math.max(0,(a.stun||0)-dt);
      const runner=a.type===1&&a.alert>0,heavy=a.type===2;
      if(a.alert>0)a.turn=Math.atan2(a.tx-a.x,a.tz-a.z)+(runner&&d>4?.55*Math.sin(a.phase*.19):0);
      else a.turn+=Math.sin(t*.8+a.phase)*dt*.48;
      const spd=a.stun?0:(a.alert>0?[1.24,runner&&d<4?4.6:2.3,.87][a.type]:.39)*(valley.dark?1.47:1);
      const v=spd*dt,dx=Math.sin(a.turn),dz=Math.cos(a.turn);
      if(d>(heavy?1.58:1.17)||!seen){
        a.windup=0;
        for(const [x,z] of [[a.x+dx*v,a.z+dz*v],[a.x+dz*v,a.z-dx*v],[a.x-dz*v,a.z+dx*v]]){
          if(Math.hypot(x,z)>159||valley.blocked(x,z,.29)||api.wall(x,z,.27)||Math.hypot(x,z)<1.9)continue;
          a.x=x;a.z=z;break
        }
      }else if(!a.stun){
        a.windup=(a.windup||0)+dt;
        if(a.windup>[.22,.09,.75][a.type]){contact([8,5,16][a.type]);a.windup=0}
      }
      if(d<2.35&&ctx.driving&&Math.abs(ctx.speed)>4)strike(a,4);
      a.phase+=v*4.6;
      a.g.position.set(a.x,0,a.z);a.g.rotation.y=a.turn;
      a.body.rotation.z=Math.sin(a.phase)*.092;a.body.rotation.x=.1+spd*.066-(a.windup||0)*.62-a.stun*2;
      for(const {arm,leg,k} of a.limbs){leg.rotation.x=k*.54*Math.cos(a.phase);arm.rotation.x=-(a.alert>0?1.3:.37)+k*.29*Math.cos(a.phase)}
    }
    wild.all.forEach((a,i)=>{
      if(a.life!=='roaming'){markers[i].visible=false;return}
      if(!a.infected&&(horde.some(z=>z.hp&&dist(z,a)<1.6)||wild.all.some(b=>b.infected&&b.life==="roaming"&&dist(a,b)<1.4)))a.infected=true;
      markers[i].visible=!!a.infected;
      if(!a.infected)return;
      markers[i].position.y=a.k*1.76+Math.sin(t*3)*.07;
      if(a.kind!==3&&dist(p,a)<1.7&&valley.clear(a,p,api.wall))contact(6);
      if(a.kind!==3&&dist(p,a)<12&&a.flight<=0){a.goal=Math.atan2(p.z-a.z,p.x-a.x);a.rest=0}
    })
  })
});
