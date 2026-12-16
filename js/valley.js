'use strict';
const fieldPrefs={weather:0,cycle:false,outbreak:true,quality:matchMedia('(pointer:coarse)').matches?1:2};
const fieldWeather=['Ясно','Дождь','Туман','Гроза','Смена погоды'];
const fieldPlaces=[[-51,-36,'Деревня'],[37,19,'АЗС'],[39,-54,'Гараж'],[85,-35,'Завод'],[-74,-67,'Озеро'],[-48,55,'Лес'],[25,92,'Мост'],[0,0,'Лагерь'],[-113,36,'Берёзки'],[64,119,'Северная'],[88,64,'Причал'],[-104,-15,'Депо'],[109,-78,'Карьер']];
function makeValley(root,scene,nature){
  const rand=fieldSeed(28317),buildings=[],obstacles=[],trees=[],wood=material(0x654534,.01,.89),
    cream=material(0xe4d6ae),tile=material(0x874732,.24),metal=material(0x465259,.5),glass=material(0x385361,.52,.2),
    sand=material(0xbcab8b),road=material(0x484742,.08,.92),yellow=material(0xf6c662),red=material(0xaf4226);
  const district=group(root),terrain=group(district),b=(...a)=>fBox(terrain,...a);
  b(road,25,.007,0,7,.035,344);b(road,0,.005,-43,337,.03,7);
  for(let i=-159;i<164;i+=6){
    b(cream,25,.03,i,.105,.012,3);b(cream,i,.032,-43,3,.012,.105)
  }
  for(const s of [-1,1]){
    b(sand,25+s*3.4,.21,92,.3,.44,13);
    b(cream,25+s*3.1,.03,0,.09,.01,342);
    b(cream,0,.029,-43+s*3.1,337,.01,.09)
  }
  fieldBatch(terrain);
  const water=new T.ShaderMaterial({uniforms:{t:{value:0},sun:nature.day,sky:{value:nature.sky}},
    vertexShader:'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader:`uniform float t,sun;uniform sampler2D sky;varying vec3 p;
    void main(){vec2 q=p.xz*.6;float w=.038*sin(q.x+q.y*2.+t*1.6)+.02*cos(q.x*4.-q.y+t);
      vec3 r=reflect(normalize(p-cameraPosition),normalize(vec3(w,1.,w*.7)));
      vec3 col=texture2D(sky,vec2(atan(r.z,r.x)/6.283+.405,asin(clamp(r.y,0.,1.))/3.14159+.5)).rgb;
      gl_FragColor=vec4((vec3(.055,.18,.19)+.58*col+max(w,0.)*1.2)*(.19+.81*sun),1.);}`});
  const lakes=[[-74,-67,46,32],[85,49,38,25],[115,-81,32,23]];
  for(const [x,z,w,h] of [[0,92,336,11],...lakes]){
    const river=z===92;
    const o=mesh(district,river?new T.PlaneGeometry(w,h):new T.CircleGeometry(1,72),water,x,.014,z);
    if(!river)o.scale.set(w/2,h/2,1);o.rotation.x=-half;o.castShadow=false
  }
  const opening=type=>type?1.9:.95;
  function house(x,z,type){
    const w=type===3?15:8;
    buildings.push({x,z,type,w,g:null});obstacles.push({x,z,r:w*.55})
  }
  function loadHouse({x,z,type}){
    const g=group(district,x,0,z),block=(...a)=>fBox(g,...a),factory=type===3,w=factory?15:8,h=factory?7:3.6;
    const stripe=material(0x675444,.14,.89);
    const wall=type?metal:cream,gap=opening(type),panel=w/2-gap,top=type?2.75:2.45;
    block(sand,0,.025,0,w,.05,6);
    block(wall,0,h/2,-2.9,w,h,.2);
    block(wall,0,(h+top)/2,2.9,2*gap,h-top,.2);
    for(const side of [-1,1]){
      block(wall,side*(w/2-.1),h/2,0,.2,h,6);
      block(wall,side*(gap+panel/2),h/2,2.9,panel,h,.2);
      block(wood,side*(gap+.06),top/2,3.04,.12,top,.12);
      block(stripe,side*(w/2-.16),.24,0,.14,.4,5.6)
    }
    block(wood,0,top+.06,3.04,2*gap+.24,.12,.12);
    block(cream,0,h-.08,0,w,.14,6);
    const lamp=material(0xffedb2,0,.5,{emissive:0xffda83,emissiveIntensity:1});
    block(lamp,0,top+.23,3.12,.62,.13,.12);
    block(lamp,0,h-.18,0,1.35,.08,.42);
    for(let i=0;i<3;i++)block(wood,0,.64+i*.48,-2.72,2.6,.06,.2);
    for(let i=-1;i<=1;i++)block(i?metal:red,i*.77,.87,-2.68,.54,.39,.2);
    for(let j=1;j<12;j++)block(stripe,0,.052,j*.5-3,w-.4,.006,.014);
    if(!type){
      for(const s of [-1,1])block(tile,0,h+.76,s*1.75,w+.82,.23,4).rotation.x=.45*s;
      block(red,-2,4.35,-1,.6,2,.56)
    }else{
      block(cream,0,h,0,w+.4,.25,6.4);

      print(g,0,h-.43,3.08,w*.59,.54,fieldPlaces[type][2].toUpperCase(),'#ffedc8',0)
    }
    for(const s of [-1,1]){
      block(wood,s*w*.35,1.69,3.045,1.48,1.53,.1);
      block(glass,s*w*.35,1.69,3.11,1.31,1.37,.05);
      block(cream,s*w*.35,1.69,3.16,.06,1.4,.04);
      if(factory)for(let j=0;j<7;j++)cyl(g,j%2?cream:red,s*4,7+j*1.4,-1,.72,1.41);
      if(type===1){block(metal,s*3,1.8,7,.16,3.6,.16);block(red,s*3,.74,7,.8,1.49,.6);block(cream,s*3,1.06,7.32,.56,.45,.04)}
    }
    if(type===1)block(red,0,3.53,7,10,.39,5);
    if(!type){
      // Weathered boards on the windows and rafters under the two open gables.
      for(let k of [-1,1]){
        for(let j=0;j<6;j++)block(wood,k*(4.025+j*.001),h+.12+j*.22,0,.12,.21,6-j*.95);
        for(let j=0;j<3;j++)block(stripe,k*w*.35,1.35+j*.37,3.22,1.92,.17,.086).rotation.z=Math.sin(x*k+j)*.31;
        if(k<0)for(let j=0;j<13;j++)block(sand,0,.6+j*.236,k*3.012,w,.016,.026)
      }
      for(let i=0;i<6;i++)block(wood,-3.6+i*.48,.6,4.42,.24,1.18,.08).rotation.z=.15*Math.cos(i+x);
      block(wood,-2.36,.74,4.42,3.25,.13,.11);
      block(sand,0,.112,3.6,1.9,.224,1.1)
    }else{
      for(let side of [-1,1])for(let n=0;n<16;n++)block(steel,side*(w*.5+.03),h*.5,n*.373-2.8,.047,h-.1,.038);
      block(yellow,0,.06,3.12,3.8,.02,.22)
    }
    fieldShadow(g,w*2,12);fieldBatch(g);return g
  }
  for(let i=0;i<4;i++)house(fieldPlaces[i][0],fieldPlaces[i][1],i);
  for(let j=-2;j<3;j++)obstacles.push({x:-74+j*6,z:-67,r:14-Math.abs(j)*1.5});
  house(-64,-36,0);house(-38,-36,0);house(-41,-52,0);house(-55,-52,0);
  for(const [x,z,k] of [[-113,36,0],[-100,36,0],[-111,22,0],[-104,-15,2],[64,119,1],[49,121,2],[74,68,0],[90,69,0],[110,-60,3],[67,-33,3]])house(x,z,k);
  function wet(x,z){return Math.abs(z-92)<5.6&&Math.abs(x-25)>3.3||lakes.some(([cx,cz,w,h])=>((x-cx)*2/w)**2+((z-cz)*2/h)**2<1)}
  function touchesTree(x,z,sn,cs,width,length){
    return trees.some(tree=>{
      const dx=tree.x-x,dz=tree.z-z;
      if(Math.abs(dx)>5||Math.abs(dz)>5)return false;
      const side=Math.max(0,Math.abs(dx*cs-dz*sn)-width);
      const end=Math.max(0,Math.abs(dx*sn+dz*cs)-length);
      return side*side+end*end<.21*.21
    })
  }
  function blocked(x,z,r,skipTrees=false){
    return wet(x,z)||buildings.some(o=>{
      const dx=Math.abs(o.x-x),dz=z-o.z;
      if(dx>=o.w/2+r||Math.abs(dz)>=3+r)return false;
      if(r>=1||dx>o.w/2-.2-r||dz< -2.8+r)return true;
      return dz>2.8-r&&dx>opening(o.type)-r
    })||
      !skipTrees&&trees.some(o=>(o.x-x)**2+(o.z-z)**2<(.21+r)**2)
  }
  for(let i=0;i<620;i++){
    const a=rand()*2*pi,d=26+rand()*141;
    const x=i<85?-48+rand()*38-19:d*Math.cos(a),z=i<85?55+rand()*38-19:d*Math.sin(a);
    if(Math.abs(x-25)<6||Math.abs(z+43)<7||Math.abs(z-92)<8||blocked(x,z,2.4)||Math.abs(x-37)<8&&Math.abs(z-26)<6)continue;
    trees.push({x,z,h:4+rand()*8})
  }
  const needles=sheet(384,640,(c,W,H)=>{
    const rng=fieldSeed(970);c.lineCap='round';
    function branch(x,y,l,a,n){
      const X=x+Math.cos(a)*l,Y=y+Math.sin(a)*l;
      c.strokeStyle=['#86a669','#728952','#5d743d','#465933','#353f26'][n];c.lineWidth=n?2+n*1.35:1.55;
      c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
      if(n)for(let i=0;i<6;i++){
        const f=.17+i*.15;
        branch(x+(X-x)*f,y+(Y-y)*f,l*(.48-.32*f)*(.65+.5*rng()),a+(i%2?1:-1)*(.46+rng()*.65),n-1)
      }
    }
    for(let i=0;i<188;i++){
      const y=20+535*i/188,s=i%2?1:-1;
      branch(192,y,(19+y*.269)*(.26+rng()*.8)*(.8+.24*Math.cos(y*.11)),s>0?.16+rng()*.32:pi-.16-rng()*.32,3)
    }
  });
  const dummy=new T.Object3D(),foliage=new T.MeshStandardMaterial({map:needles,side:T.DoubleSide,alphaTest:.39,roughness:1});
  foliage.onBeforeCompile=s=>{
    s.uniforms.breeze=water.uniforms.t;
    s.vertexShader='uniform float breeze;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x+=.028*(position.y+.54)*sin(breeze*1.6+instanceMatrix[3].x);')
  };
  const layers=[];
  function instances(geom,mat,layer){
    const obj=new T.InstancedMesh(geom,mat,trees.length);
    trees.forEach(({x,z,h},i)=>{
      const r=h*.56;
      // Keep the low edge of foliage above passing vehicles.
      const bottom=Math.min(2.85,h*.58);
      dummy.position.set(x,layer<0?(bottom+h*.34)/2:(bottom+h)/2,z);
      dummy.scale.set(layer<0?.17:r,layer<0?bottom+h*.34:h-bottom,layer<0?.17:r);
      dummy.rotation.y=x*3+layer*pi/3;dummy.updateMatrix();obj.setMatrixAt(i,dummy.matrix);
      if(layer>=0)obj.setColorAt(i,new T.Color().setHSL(.28+rand()*.09,.24,.49+rand()*.33))
    });district.add(obj);obj.frustumCulled=false;
    layers.push({obj,layer,matrices:obj.instanceMatrix.array.slice(),colors:obj.instanceColor?.array.slice()})
  }
  instances(new T.CylinderGeometry(.62,1,1,7),wood,-1);
  for(let l=0;l<3;l++)instances(new T.PlaneGeometry(1,1,1,2),foliage,l);
  const shadows=new T.InstancedMesh(new T.PlaneGeometry(1,1),materialFieldShadow,trees.length);
  trees.forEach(({x,z,h},i)=>{
    dummy.position.set(x+h*.11,.05,z+h*.13);dummy.rotation.set(-half,0,-.52);
    dummy.scale.set(h*.85,h*1.12,1);dummy.updateMatrix();shadows.setMatrixAt(i,dummy.matrix)
  });
  district.add(shadows);
  function stream(p,quality){
    // Compact the instance buffers around the observer. Far trees use a single crown.
    for(const o of buildings){
      const d=Math.hypot(o.x-p.x,o.z-p.z),limit=[60,84,108,155][quality];
      if(!o.g&&d<limit)o.g=loadHouse(o);
      if(o.g&&d>limit+24){
        o.g.traverse(m=>{
          if(m.geometry&&m.geometry!==planeGeometry&&!m.geometry.userData.keep)m.geometry.dispose();
        });o.g.removeFromParent();o.g=null
      }
    }
    for(const {obj,layer,matrices,colors} of layers){
      const limit=[76,104,144,192][quality]*(layer===2?.41:layer===1?.71:1);
      let count=0;
      trees.forEach(({x,z},i)=>{
        if((x-p.x)**2+(z-p.z)**2>limit*limit)return;
        obj.instanceMatrix.array.set(matrices.subarray(i*16,i*16+16),count*16);
        if(colors)obj.instanceColor.array.set(colors.subarray(i*3,i*3+3),count*3);
        count++
      });
      obj.count=count;obj.instanceMatrix.needsUpdate=true;
      if(colors)obj.instanceColor.needsUpdate=true
    }
  }
  const mist=new T.FogExp2(0x95acb2,.0014),dust=new Float32Array(1500*3);
  for(let i=0;i<dust.length;i++)dust[i]=rand()*28-14;
  const rainGeo=new T.BufferGeometry();rainGeo.setAttribute('position',new T.BufferAttribute(dust,3));
  const rain=new T.Points(rainGeo,new T.PointsMaterial({color:0xc2e4ff,size:.053,transparent:true,opacity:.73,depthWrite:false}));
  district.add(rain);
  const storm=new T.PointLight(0xcfe8ff,0,640);district.add(storm);
  let dark=false,weather=0,clock=0,next=0;
  function update(dt,t,p){
    if(fieldPrefs.cycle){
      hourSetting=(hourSetting+dt*.055)%24;clock+=dt;
      if(clock>.16){nature.timeOfDay(hourSetting);clock=0}
    }
    dark=hourSetting<6.45||hourSetting>17.8;
    weather=fieldPrefs.weather===4?Math.floor(t/65)%4:fieldPrefs.weather;
    const gear=fieldPrefs.quality;
    const fog=weather===2?.0034:weather===3?.002:weather===1?.00145:[.0017,.0012,.00094,.00072][gear];
    mist.density+=(fog-mist.density)*Math.min(1,dt*1.5);
    mist.color.setHex(dark?0x1e2c42:weather?0x8c9ca1:0x607e71);scene.fog=mist;
    water.uniforms.t.value=windSetting?t:0;
    nature.atmosphere.value=T.MathUtils.lerp(nature.atmosphere.value,[0,.48,.84,.72][weather],Math.min(1,dt*1.9));
    if(t>=next){next=t+.48;
      const sun=nature.sunDir.value;
      trees.forEach(({x,z,h},i)=>{
        const len=h*Math.min(1.6,.48/Math.max(.15,sun.y));
        dummy.position.set(x-sun.x*len*.48,.049,z-sun.z*len*.48);
        dummy.rotation.set(-half,Math.atan2(sun.x,sun.z),0,'YXZ');
        dummy.scale.set(h*.61,h*.62+len,1);dummy.updateMatrix();shadows.setMatrixAt(i,dummy.matrix)
      });shadows.instanceMatrix.needsUpdate=true;
      stream(p,gear)}
    rain.visible=weather===1||weather===3;storm.intensity=0;
    if(rain.visible){
      rain.position.set(p.x,6,p.z);rainGeo.setDrawRange(0,480+gear*330);
      for(let i=1;i<dust.length;i+=3){dust[i]-=dt*17;if(dust[i]<-10)dust[i]+=25}
      rainGeo.attributes.position.needsUpdate=true;
      if(weather===3&&t%11.2<.17){storm.position.set(p.x+3,9,p.z);storm.intensity=58000}
    }
  }
  function map(c,sx,sz,k,big){
    c.fillStyle='#387d8e';c.fillRect(sx(-168),sz(86.5),336*k,11*k);for(const [x,z,w,h] of lakes){c.beginPath();c.ellipse(sx(x),sz(z),w*.5*k,h*.5*k,0,0,pi*2);c.fill()}
    c.fillStyle='#9e9078';c.fillRect(sx(21.5),sz(-168),7*k,336*k);c.fillRect(sx(-168),sz(-46.5),336*k,7*k);
    if(big)for(const [x,z,n] of fieldPlaces){c.fillStyle='#d5fff3';c.font='bold 17px Arial';c.textAlign='center';c.fillText(n,sx(x),sz(z)-17)}
  }
  function surface(x,z){return Math.abs(x-25)<3.5||Math.abs(z+43)<3.5?1:Math.abs(Math.hypot(x,z-33)-36)<2?2:0}
  return {update,blocked,touchesTree,clear(a,b,wall){const n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)*4);for(let i=1;i<n;i++){const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n;if(blocked(x,z,.02)||wall?.(x,z,.02))return false}return true},buildings,obstacles,map,surface,wet,leave(){nature.atmosphere.value=0;scene.fog=null;nature.timeOfDay(hourSetting)},get dark(){return dark},get rainy(){return rain.visible}}
}
